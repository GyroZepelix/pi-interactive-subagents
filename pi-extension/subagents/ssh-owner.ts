// Linux only. The tmux pane owns this supervisor, not the SSH process.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, fstatSync, lstatSync, openSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { uptime } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { reservePiBinding, releasePiBinding, verifiedPiOwner } from "./pi-control-binding.ts";
import { sendPiControl } from "./pi-control.ts";

export const DEFAULT_GRACE_SECONDS = 30 * 60;

// One monotonic target clock, including across replacement SSH helpers. A
// reconnect can refresh a live lease but can never revive an expired one.
export function deadline(grace: number, previous?: number, now = uptime()) {
  if (!Number.isSafeInteger(grace) || grace < 5 || grace > 86400 ||
      (previous !== undefined && (!Number.isFinite(previous) || previous <= now))) return null;
  return now + grace;
}

export function lock(path: string, shared = false) {
  const fd = openSync(path, "r");
  const flags = shared ? ["-s"] : ["-x"];
  const result = spawnSync("flock", [...flags, "-n", "3"], { stdio: ["ignore", "ignore", "ignore", fd] });
  const stat = lstatSync(path);
  if (result.status !== 0 || !stat.isDirectory() || stat.ino !== fstatSync(fd).ino) {
    closeSync(fd);
    throw new Error("Unavailable lock");
  }
  return fd;
}

export function publish(path: string, value: unknown) {
  const temp = path + "." + randomUUID();
  writeFileSync(temp, JSON.stringify(value), { mode: 0o600, flag: "wx" });
  renameSync(temp, path);
}

export function load(path: string) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.uid !== process.getuid!() || stat.nlink !== 1 || (stat.mode & 0o077)) throw new Error();
  return JSON.parse(readFileSync(path, "utf8"));
}

export function sessionIdentity(path: string) {
  const s = lstatSync(path, { bigint: true });
  if (!s.isFile() || s.uid !== BigInt(process.getuid!()) || s.nlink !== 1n) throw new Error();
  return `${s.dev}:${s.ino}:${s.birthtimeNs}`;
}

export function lease(dir: string, run: string) {
  const value = load(join(dir, "link"));
  if (value.run !== run || !Number.isFinite(value.until)) throw new Error();
  return value.until as number;
}

// Every managed launch script enrolls its own foreground job before it
// checks admission. The run-specific directory outlives intermediate Pi
// processes. Never signal a reused PID, another pane's group, or the server.
export function closeTree(tree: string) {
  publish(join(tree, "closed"), true);
  let interrupted = false;
  for (const name of readdirSync(tree)) {
    const match = /^(\d+)-(\d+)-(%\d+)$/.exec(name);
    if (!match) continue;
    const [, pid, start, pane] = match;
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
      if (fields[2] !== pid || fields[19] !== start || fields[0] === "Z") continue;
      process.kill(-Number(pid), "SIGKILL");
      interrupted = true;
      // The integer pane ID is unique within this run's private tmux server.
      spawnSync("tmux", ["kill-pane", "-t", pane], { timeout: 1000, stdio: "ignore" });
    } catch (error) {
      if (!["ESRCH", "ENOENT"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
    }
  }
  return interrupted;
}

export async function own(dir: string, run: string) {
  process.umask(0o077);
  const session = join(dir, "session.jsonl");
  const state = load(join(dir, "loadout"));
  if (state.run !== run || state.file !== sessionIdentity(session)) throw new Error();
  // Inherit the lifetime locks into Pi too. Losing this wrapper must not
  // permit cache reclamation or another writer while Pi is still running.
  const locks = [lock(join(dir, "writer")), lock(state.runtime, true), lock(state.skills, true)];
  const binding = reservePiBinding(session, run);
  if (binding.sessionId !== state.sessionId) throw new Error();
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("PI_SUBAGENT_")));
  const tree = state.selected?.spawning ? join(dir, run) : undefined;
  const child = spawn("pi", state.args, {
    stdio: ["inherit", "inherit", "inherit", ...locks], cwd: state.cwd,
    env: { ...env, PI_SUBAGENT_CONTROL_RUNTIME: binding.runtime, PI_SUBAGENT_SESSION: session,
      PI_SUBAGENT_CAPABILITY_VERSION: "2",
      PI_SUBAGENT_REQUIRED_MCP: (state.selected?.required ?? []).join(","),
      PI_SUBAGENT_MCP_REFERENCES: JSON.stringify(state.selected?.references ?? []),
      PI_SUBAGENT_MCP_SUPPORT_TOOLS: (state.selected?.support ?? []).join(","),
      PI_SUBAGENT_ENTRIES: String(state.selected?.extensions.length ?? 0),
      PI_SUBAGENT_ID: run, PI_SUBAGENT_NAME: state.name, PI_SUBAGENT_AGENT: state.agent,
      PI_SUBAGENT_ACTIVITY_FILE: join(dir, "activity"), PI_SUBAGENT_AUTO_EXIT: state.autoExit ? "1" : "0",
      PI_SUBAGENT_BUILTIN_TOOLS: state.tools, PI_SUBAGENT_ALLOWED: (state.selected?.spawnable ?? []).join(","),
      PI_SUBAGENT_TREE: tree, PI_SUBAGENT_SPAWNING_PATH: state.selected?.spawning, PI_SUBAGENT_DIRECT: state.model ?? "" },
  });
  let finished = false;
  let expired = false;
  let started = false;
  const closed = new Promise<number>(resolve => {
    child.once("error", () => resolve(1));
    child.once("close", code => resolve(code ?? 1));
  });
  const guard = setInterval(() => {
    try { if (uptime() < lease(dir, run)) return; } catch { /* fail closed */ }
    expired = true;
    clearInterval(guard);
    if (tree) closeTree(tree);
    child.kill("SIGTERM");
    setTimeout(() => { if (!finished) child.kill("SIGKILL"); }, 3000).unref();
  }, 250);
  const result = closed.then(code => {
    finished = true;
    clearInterval(guard);
    return code;
  });
  // Do not pass a prompt to an unverified CLI. Explicit model and auth
  // checks in runtime-control precede socket publication. Submit once only.
  const timeout = uptime() + 45;
  while (!finished && !expired && uptime() < timeout) {
    try { verifiedPiOwner(binding); } catch { await delay(50); continue; }
    const status = await sendPiControl(binding, { type: "steer", text: load(join(dir, "task")) });
    started = status === "submitted" || status === "unconfirmed";
    break;
  }
  if (!started && !finished && !expired) child.kill("SIGTERM");
  const code = await result;
  const interrupted = tree && !expired && closeTree(tree);
  releasePiBinding(binding, "completed");
  publish(join(dir, "exit"), { run, expired, code: expired || interrupted || !started ? 1 : code });
}
