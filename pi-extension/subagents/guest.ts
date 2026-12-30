import { fork } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentDefinition } from "./agents.ts";
import { verifyIntegration } from "./guest-trust.mjs";
import { verifyMcpServerReferences, type McpSupportTool, type McpServerReference } from "./mcp-config.ts";
import { isDeepStrictEqual } from "node:util";
import { isAlias, storageRoots, type HostIntegrations } from "./destinations.ts";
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
  integrations: HostIntegrations; token: string; delegation?: string;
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

export function guestRole(role: AgentDefinition, override?: string, kind = "Sandbox"): AgentDefinition {
  if (!role.modelChain) return role;
  const targets = role.modelChain.filter(t => t.cli === "pi" && t.sessionMode !== "fork");
  if (targets.length !== 1 || override !== undefined) {
    throw new Error(kind + " chain requires exactly one compatible Pi target and no model override");
  }
  return { ...role, ...targets[0], modelChain: undefined, autoExit: true, interactive: false };
}

export function guestIntegrations(role: AgentDefinition, trusted: HostIntegrations = {}, projects: string[], diagnostics: string[]) {
  const support = new Set<McpSupportTool>();
  const mcp: McpServerReference[] = [];
  const normalize = (p: string) => p.replace(/^\/(tmp|var)\//, "/private/$1/").normalize().toLowerCase();
  function outsideProjects(path: string) {
    if ([...projects, storageRoots().data].some(p => normalize(path).startsWith(normalize(p) + "/"))) {
      throw new Error("Host integrations must be separate from projects and workspace storage");
    }
  }
  if (role.builtinTools.includes("codemode") || role.extensionPaths.length || role.mcpServerReferences.length) {
    const path = realpathSync(join(storageRoots().config, "destinations.json"));
    outsideProjects(path);
    verifyIntegration(path);
  }
  if (role.builtinTools.includes("codemode")) {
    if (!trusted.support?.includes("codemode")) throw new Error("Missing host codemode approval");
    support.add("codemode");
  }
  const extensions = role.extensionPaths.map(path => {
    const entry = trusted.extensions?.find(item => item.path === path);
    if (!entry || dirname(path) === dirname(fileURLToPath(import.meta.url))) {
      throw new Error("Missing or reserved host extension approval");
    }
    outsideProjects(path);
    verifyIntegration(path, entry.sha256);
    return entry;
  });
  for (const name of role.mcpServers) {
    const ref = role.mcpServerReferences.find(r => r.name === name);
    const approved = trusted.mcp?.find(r => r.name === name);
    if (ref && approved) {
      if (!isDeepStrictEqual(ref, approved)) throw new Error("Host MCP identity changed: " + name);
      outsideProjects(ref.source);
      verifyIntegration(ref.source);
      const verified = verifyMcpServerReferences([ref]);
      if ("errors" in verified) throw new Error("Host MCP verification failed: " + name);
      if (verified.supportTools.every(tool => trusted.support?.includes(tool))) {
        mcp.push(ref);
        for (const tool of verified.supportTools) support.add(tool);
        continue;
      }
    }
    if (role.requiredMcpServers.includes(name)) throw new Error("Mandatory host MCP grant missing: " + name);
    diagnostics.push("Optional MCP unavailable at destination: " + name);
  }
  return { extensions, mcp, support: [...support] };
}

export function guestPolicy(role: { builtinTools: string[]; spawnable: string[]; cwd: string | null }) {
  if (role.builtinTools.some(tool => !supported.has(tool))) {
    throw new Error("Unsupported sandbox capability");
  }
  const cwd = posix.join("/workspace", role.cwd ?? ".");
  if (cwd !== "/workspace" && !cwd.startsWith("/workspace/")) throw new Error("Invalid guest cwd");
  return { tools: role.builtinTools, cwd };
}

export function guestSkillRoots(ceiling: Asset[], files: Asset[], tools: string[]) {
  const available = new Map(ceiling.map(asset => [asset.path, asset]));
  const roots = new Set(files.map(asset => asset.path.split("/")[0]));
  const visible = ceiling.filter(asset => roots.has(asset.path.split("/")[0]));
  if (files.length !== visible.length || files.some(asset => !isDeepStrictEqual(available.get(asset.path), asset)) ||
      (tools.includes("bash") && files.length !== ceiling.length)) {
    throw new Error("Incompatible guest skill or shell grant");
  }
  return ["/workspace", ...[...roots].map(root => "/skills/" + root)];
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
    grant(token: string, role: ReturnType<typeof guestPolicy>, roots?: string[]) {
      return exclusive(async () => {
        if (closing || !lease) throw new Error("Guest not available");
        await command("grant", { token, ...role, roots });
      });
    },
    revoke(token: string) {
      return exclusive(() => closing ? Promise.resolve("closing") : command("revoke", token));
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
