// Fixed OpenSSH command body. Only this small loader travels on cache hits.
// All application data uses stdin. Never echo remote paths, output or errors.
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline";

const input = createInterface({ input: process.stdin, crlfDelay: Infinity })[Symbol.asyncIterator]();
const read = async () => JSON.parse((await input.next()).value);
const send = message => process.stdout.write(JSON.stringify(message) + "\n");
const hash = data => createHash("sha256").update(data).digest("hex");
const digest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
function check(ok) { if (!ok) throw new Error(); }
function available(name, args, pattern) {
  const result = spawnSync(name, args, { timeout: 5000, encoding: "utf8", maxBuffer: 4096 });
  if (result.status !== 0 || !pattern.test(result.stdout.trim())) {
    send({ error: name });
    process.exit(1);
  }
  return result.stdout.trim();
}

// Refuse redirected or writable ancestors before creating anything below them.
function privateRoot(kind, fallback) {
  const home = process.env.HOME;
  const base = isAbsolute(kind || "") ? kind : join(home, fallback);
  check(isAbsolute(base) && !/[\x00-\x1f\x7f]/.test(base));
  const root = join(base, "dgjalic/pi-interactive-subagents/ssh-v1");
  let path = "/";
  for (const part of root.split("/").slice(1)) {
    path = join(path, part);
    try { mkdirSync(path, { mode: 0o700 }); } catch (e) { if (e.code !== "EEXIST") throw e; }
    const s = lstatSync(path);
    check(s.isDirectory() && (s.uid === 0 || s.uid === process.getuid()) &&
      (!(s.mode & 0o022) || (s.uid === 0 && (s.mode & 0o1000))));
    if (path === root) check(s.uid === process.getuid() && (s.mode & 0o7777) === 0o700);
  }
  return root;
}

try {
  process.umask(0o077);
  let request = await read();
  let data;
  if (request?.identify === 1) {
    data = privateRoot(process.env.XDG_DATA_HOME, ".local/share");
    const idFile = join(data, "endpoint");
    if (request.create) {
      try { writeFileSync(idFile, randomUUID(), { flag: "wx", mode: 0o600 }); }
      catch (e) { if (e.code !== "EEXIST") throw e; }
    }
    const s = lstatSync(idFile);
    check(s.isFile() && s.nlink === 1 && s.uid === process.getuid() && (s.mode & 0o777) === 0o600 && s.size === 36);
    send({ endpoint: readFileSync(idFile, "utf8") });
    request = await read();
  }
  const { version, requires, runtime, skills } = request;
  const [major, minor] = process.versions.node.split(".").map(Number);
  check(version === 1 && process.platform === "linux" && (major > 22 || major === 22 && minor >= 19));
  const pi = available("pi", ["--version"], /^1\.\d+\.\d+$/);
  const tmux = available("tmux", ["-V"], /^tmux (?:3\.[3-9]\d*|[4-9]\.\d+)[a-z]?$/);
  available("flock", ["--version"], /^flock /);
  for (const name of requires) {
    check(["rg", "fd", "bash", "pwsh"].includes(name));
    available(name, ["--version"], /\S/);
  }
  const root = privateRoot(process.env.XDG_CACHE_HOME, ".cache");
  // Linux flock attaches to the open file description, not the short-lived
  // utility process. Serialize lookup, transfer, publication and pin handoff.
  const guard = openSync(root, "r");
  check(spawnSync("flock", ["-x", "-w", "30", "3"], { stdio: ["ignore", "ignore", "ignore", guard] }).status === 0);
  const id = hash(JSON.stringify(runtime));
  const file = runtime.find(f => f.path === "ssh-cache.mjs");
  check(digest(file.sha256));
  const dir = join(root, `runtime-${id}`);
  let bytes;
  if (lstatSync(dir, { throwIfNoEntry: false })) {
    const path = join(dir, file.path);
    check(lstatSync(dir).isDirectory() && lstatSync(path).isFile());
    bytes = readFileSync(path);
  } else {
    send({ helper: file.sha256 });
    bytes = Buffer.from(await read(), "base64");
  }
  check(hash(bytes) === file.sha256);
  // Execute the authenticated bytes, never a second read of a mutable path.
  const helper = await import(`data:text/javascript;base64,${bytes.toString("base64")}`);
  const result = await helper.prepare({ root, runtime, skills, bytes, read, send, hash, digest, check });
  closeSync(guard);
  send({ ready: 1, pi, tmux, ...result });
  // Keep the staging pins until the consumer owns its own shared locks or
  // the transaction is abandoned. No persistent service or release unlinks.
  let first = await read();
  if (first !== "release") {
    check(data);
    const { serve, resolveSelection } = await import(pathToFileURL(join(dir, "ssh-target.ts")).href);
    let selected;
    if (first?.op === "select") {
      selected = resolveSelection(dir, data, first.selection);
      const { omitted, extension, server, delegation } = selected;
      send({ omitted, extension, server, delegation });
      first = await read();
      check(omitted);
    }
    check(first?.op === "open");
    await serve({ data, runtime: dir, skills: join(root, result.versions[1]), first, read, send, selected });
  }
  process.exit(0);
} catch {
  send({ error: "bootstrap" });
  process.exit(1);
}
