import { fork } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { isAlias, storageRoots } from "./destinations.ts";
import { CONTROL_RUNTIME_ENV, reservePiBinding, runtimeRoot } from "./pi-control-binding.ts";
import { completionSuffix, sendLongCommand, shellEscape } from "./tmux.ts";
import { tagChildSurface, prepareActivityFile, prepareSubagentDoneFile } from "./local-launch.ts";
import { getAgentDir, getPackageDir } from "@earendil-works/pi-coding-agent";
import type { Asset } from "./portable.ts";
import type { workspaceController } from "./workspace.ts";

export function launchGuestPi(sessionFile: string, surface: string, id: string, role: {
  agent: string; name: string; autoExit: boolean; sessionId: string; provider: string; model: string;
  api: string; task: string; socket: string; tools: string[]; cwd: string; skills: string[];
  prompt: object; thinking: string | null;
}) {
  if (process.env.PI_PACKAGE_DIR) throw new Error("Sandbox requires the host Pi SDK without package overrides");
  const dir = dirname(sessionFile);
  const config = join(dir, `${id}.json`);
  writeFileSync(config, JSON.stringify(role), { mode: 0o600, flag: "wx" });
  const activityFile = prepareActivityFile(dir, id);
  const doneFile = prepareSubagentDoneFile(dir, id + ".socket");
  const control = reservePiBinding(sessionFile, id);
  const env = {
    // Suppress Pi TUI's ambient update and missing fd/rg downloads. This
    // does not disable inference through the selected host provider.
    PI_OFFLINE: "1", PI_CODING_AGENT_DIR: getAgentDir(), PI_SUBAGENT_NAME: role.name, PI_SUBAGENT_AGENT: role.agent,
    PI_SUBAGENT_SESSION: sessionFile, PI_SUBAGENT_ID: id, PI_SUBAGENT_ACTIVITY_FILE: activityFile,
    PI_SUBAGENT_AUTO_EXIT: role.autoExit ? "1" : "0", PI_SUBAGENT_ALLOWED: "",
    [CONTROL_RUNTIME_ENV]: control.runtime,
  };
  const args = [process.execPath, fileURLToPath(new URL("./guest-pi.mjs", import.meta.url)),
    join(getPackageDir(), "dist/index.js"), config];
  const command = `cd ${shellEscape(dir)} && /usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u PI_PACKAGE_DIR ` +
    `-u PI_SUBAGENT_DIRECT -u PI_SUBAGENT_MODEL_CHAIN ` +
    [...Object.entries(env).map(([k, v]) => `${k}=${v}`), ...args].map(shellEscape).join(" ");
  tagChildSurface(surface, sessionFile, doneFile);
  sendLongCommand(surface, command + completionSuffix(doneFile), { scriptPath: join(dir, id + ".sh") });
  return { control, doneFile, activityFile };
}

type Lease = ReturnType<ReturnType<typeof workspaceController>["start"]>;
const supported = new Set(["read", "write", "edit", "grep", "find", "ls", "bash"]);

export function guestPolicy(role: { builtinTools: string[]; spawnable: string[]; cwd: string | null }) {
  if (role.spawnable.length || role.builtinTools.some(tool => !supported.has(tool))) {
    throw new Error("Unsupported sandbox capability or delegation");
  }
  const cwd = posix.join("/workspace", role.cwd ?? ".");
  if (cwd !== "/workspace" && !cwd.startsWith("/workspace/")) throw new Error("Invalid guest cwd");
  return { tools: role.builtinTools, cwd };
}

/** A clean, one-shot owner pins the native SDK and image before taking a
 * workspace lease. Its tool socket never accepts lifecycle or path grants. */
export function guestOwner() {
  const dir = mkdtempSync(join(runtimeRoot(process.env.XDG_RUNTIME_DIR ?? "", true), "g-"));
  const socket = join(dir, "tools");
  const skills = join(dir, "skills");
  mkdirSync(skills, { mode: 0o700 });
  const child = fork(fileURLToPath(new URL("./guest-owner.mjs", import.meta.url)), [], {
    execArgv: [], cwd: dir, env: { HOME: dir, TMPDIR: dir, PATH: "/usr/bin:/bin" }, stdio: "ignore",
  });
  let failed = false;
  child.on("error", () => { failed = true; });
  let lease: Lease | undefined;
  let end: (() => void) | undefined;
  let closing: Promise<ReturnType<Lease["stopped"]> | undefined> | undefined;
  let queue = Promise.resolve();
  function exclusive<T>(operation: () => Promise<T>) {
    const result = queue.then(operation);
    queue = result.then(() => {}, () => {});
    return result;
  }
  function command(op: string, input?: unknown) {
    const message = new Error(`Guest ${op} failed; check the pinned SDK, image, VM and tools`);
    return new Promise<string>((resolve, reject) => {
      if (failed || !child.connected) return reject(message);
      const finish = (value?: string) => {
        clearTimeout(timer);
        child.off("message", finish);
        child.off("disconnect", lost);
        if (value && value !== "failed") resolve(value);
        else reject(message);
      };
      const lost = () => { failed = true; finish(); };
      const timer = setTimeout(() => { lost(); if (child.connected) child.disconnect(); }, 60000);
      child.once("message", finish);
      child.once("disconnect", lost);
      child.send({ op, input });
    });
  }
  function window(action: () => unknown) {
    return exclusive(async () => {
      if (closing || await command("pause") !== "paused") throw new Error("Guest busy or stopping");
      try { return action(); }
      finally { await command("resume"); }
    });
  }
  return {
    socket,
    prepare(image: string, files: Asset[], content: Map<string, Buffer>, projects: string[]) {
      if (!isAlias(image)) throw new Error("Invalid guest image");
      const { config, data } = storageRoots();
      const root = join(config, "gondolin", image).replace(/^\/(tmp|var)\//, "/private/$1/");
      const canonical = (path: string) => path.replace(/^\/(tmp|var)\//, "/private/$1/").normalize().toLowerCase() + "/";
      if ([...projects, data].some(path => canonical(root).startsWith(canonical(path)) || canonical(path).startsWith(canonical(root)))) {
        throw new Error("Sandbox prerequisites must be separate from projects and private workspace storage");
      }
      for (const asset of files) {
        const path = join(skills, asset.path);
        if (!path.startsWith(skills + "/")) throw new Error("Invalid skill asset");
        mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
        writeFileSync(path, content.get(asset.sha256)!, { flag: "wx", mode: asset.executable ? 0o500 : 0o400 });
      }
      return exclusive(() => command("prepare", root));
    },
    boot(start: () => Lease, role: ReturnType<typeof guestPolicy>, allowedHosts?: string[]) {
      return exclusive(async () => {
        if (closing || lease) throw new Error("Guest not available");
        lease = start();
        end = lease.beginWrite(window);
        const { directory, identity } = lease;
        await command("boot", { directory, identity, ...role, allowedHosts, socket, skills });
      });
    },
    stop() {
      return closing ??= exclusive(async () => {
        if (await command("stop") !== "stopped") throw new Error("Unconfirmed guest stop");
        try {
          end?.();
          return lease?.stopped("");
        } finally { rmSync(dir, { recursive: true }); }
      });
    },
  };
}
