// An exclusive, short-lived locator, not a second registry. Only callers that
// already own a running child or resolved a local session may look it up.
import { createHash } from "node:crypto";
import {
  lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmdirSync,
  unlinkSync, writeFileSync, type Stats,
} from "node:fs";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { isQuestionId as isUuid } from "./question-protocol.ts";
import { getSessionId } from "./session-header.ts";

export const CONTROL_RUNTIME_ENV = "PI_SUBAGENT_CONTROL_RUNTIME";
export interface PiBinding {
  session: string;
  run: string;
  sessionId: string | null;
  runtime: string;
}

function key(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 20);
}

export function canonicalSession(file: string): string {
  const path = resolve(file);
  return lstatSync(path, { throwIfNoEntry: false })
    ? realpathSync(path) : join(realpathSync(dirname(path)), basename(path));
}

function privateEntry(stat: Stats, mode: number): void {
  if (stat.uid !== process.getuid!() || (stat.mode & 0o777) !== mode) {
    throw new Error("Unsafe Pi control ownership or permissions");
  }
}

function checkDir(dir: string, create = false): boolean {
  if (create) {
    try { mkdirSync(dir, { mode: 0o700 }); } catch (error: any) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  const stat = lstatSync(dir, { throwIfNoEntry: false });
  if (!stat) return false;
  privateEntry(stat, 0o700);
  if (!stat.isDirectory()) throw new Error("Invalid Pi control directory");
  return true;
}

// Keep below Darwin's 104-byte sun_path, including the terminating NUL.
export function runtimeRoot(xdg: string, create: boolean): string {
  const suffix = "dgjalic/pi-interactive-subagents";
  const useXdg = isAbsolute(xdg) && Buffer.byteLength(join(xdg, suffix)) + 42 <= 103;
  const base = useXdg ? resolve(xdg) : `/tmp/pi-sa-${process.getuid!()}`;
  const root = join(base, suffix);
  if (checkDir(base, create && !useXdg) && checkDir(dirname(root), create)) checkDir(root, create);
  else if (create) throw new Error("Missing private Pi runtime directory");
  return root;
}

function paths(binding: PiBinding) {
  const { session, run, runtime } = binding;
  if (!isUuid(run)) throw new Error("Invalid Pi control run");
  const locator = `${session}.control`;
  const dir = join(runtimeRoot(runtime, false), key(session));
  return {
    locator, marker: join(locator, run), dir,
    owner: join(dir, run), socket: join(dir, key(run)),
  };
}

function readPrivate(path: string) {
  const stat = lstatSync(path);
  privateEntry(stat, 0o600);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 16384) throw new Error("Invalid Pi control record");
  return JSON.parse(readFileSync(path, "utf8"));
}

// Keep the claim next to the canonical session so different parent environments
// (including a changed runtime root or tmux server) cannot both acquire it.
export function reservePiBinding(file: string, run: string): PiBinding {
  const session = canonicalSession(file);
  const runtime = process.env.XDG_RUNTIME_DIR ?? "";
  const binding = { session, run, runtime, sessionId: getSessionId(session) };
  runtimeRoot(runtime, true);
  const { locator, marker, dir } = paths(binding);
  mkdirSync(locator, { mode: 0o700 });
  try {
    mkdirSync(dir, { mode: 0o700 });
    try {
      writeFileSync(marker, JSON.stringify(binding), { flag: "wx", mode: 0o600 });
    } catch (error) {
      rmdirSync(dir);
      throw error;
    }
  } catch (error) {
    rmdirSync(locator);
    throw error;
  }
  return binding;
}

export function lookupPiBinding(file: string, runtime = process.env.XDG_RUNTIME_DIR ?? ""): PiBinding | null {
  const session = canonicalSession(file);
  const locator = `${session}.control`;
  const root = runtimeRoot(runtime, false);
  const hasDir = checkDir(join(root, key(session)));
  if (!checkDir(locator) && !hasDir) return null;
  const runs = readdirSync(locator);
  if (!hasDir || runs.length !== 1 || !isUuid(runs[0])) throw new Error("Incomplete Pi control binding");
  const run = runs[0];
  const marker = readPrivate(join(locator, run));
  if (marker.run !== run || marker.session !== session || marker.runtime !== runtime ||
      (marker.sessionId !== null && (typeof marker.sessionId !== "string" || marker.sessionId !== getSessionId(session)))) {
    throw new Error("Pi control binding changed");
  }
  return { session, run, runtime, sessionId: marker.sessionId };
}

function current(binding: PiBinding) {
  const found = lookupPiBinding(binding.session, binding.runtime);
  if (found?.run !== binding.run || found.sessionId !== binding.sessionId) throw new Error("Stale Pi control run");
  return paths(binding);
}

export function listenPath(binding: PiBinding): string {
  const { socket, owner } = current(binding);
  if (lstatSync(owner, { throwIfNoEntry: false }) || lstatSync(socket, { throwIfNoEntry: false })) {
    throw new Error("Pi control endpoint already exists");
  }
  return socket;
}

function endpointIdentity(path: string): string {
  const stat = lstatSync(path, { bigint: true });
  if (!stat.isSocket() || stat.uid !== BigInt(process.getuid!()) || (stat.mode & 0o777n) !== 0o600n) {
    throw new Error("Unsafe Pi control endpoint");
  }
  return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`;
}

export function publishPiOwner(binding: PiBinding, sessionId: string): void {
  const { owner, socket } = current(binding);
  if (!sessionId || (binding.sessionId && binding.sessionId !== sessionId)) throw new Error("Wrong Pi session");
  writeFileSync(owner, JSON.stringify({ run: binding.run, pid: process.pid, sessionId, endpoint: endpointIdentity(socket) }),
    { mode: 0o600, flag: "wx" });
}

function readOwner(binding: PiBinding, path: string) {
  const record = readPrivate(path);
  const id = getSessionId(binding.session);
  if (record.run !== binding.run || !Number.isSafeInteger(record.pid) || record.pid <= 0 || record.pid > 2147483647 ||
      typeof record.sessionId !== "string" || !record.sessionId ||
      (lstatSync(binding.session, { throwIfNoEntry: false }) && record.sessionId !== id) ||
      typeof record.endpoint !== "string") throw new Error("Invalid Pi control owner");
  return record;
}

export function verifiedPiOwner(binding: PiBinding): { socket: string; sessionId: string } {
  const { owner, socket } = current(binding);
  const record = readOwner(binding, owner);
  if (record.endpoint !== endpointIdentity(socket)) throw new Error("Replaced Pi control socket");
  process.kill(record.pid, 0);
  return { socket, sessionId: record.sessionId };
}

export function verifiedEndpoint(binding: PiBinding): string {
  return verifiedPiOwner(binding).socket;
}

// Only the child, a proven dead PID or a completed launch which never bound
// can release a claim. Never recursively delete a path, or unlink by name
// alone: only the winner removing this run's unique marker may drop the lock.
export function releasePiBinding(binding: PiBinding, proof: "child" | "completed" | "probe"): boolean {
  try {
    const { owner, socket, dir, marker, locator } = current(binding);
    if (lstatSync(owner, { throwIfNoEntry: false })) {
      const record = readOwner(binding, owner);
      if (proof === "child") {
        if (record.pid !== process.pid) return false;
      } else {
        try { process.kill(record.pid, 0); return false; } catch (error: any) {
          if (error.code !== "ESRCH") return false;
        }
      }
      if (lstatSync(socket, { throwIfNoEntry: false })) {
        if (endpointIdentity(socket) !== record.endpoint) return false;
        unlinkSync(socket);
      }
      unlinkSync(owner);
    } else if (proof === "probe") return false;
    unlinkSync(marker);
    rmdirSync(dir);
    rmdirSync(locator);
    return true;
  } catch {
    return false;
  }
}
