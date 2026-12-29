// Target-only helper. Each immutable tree is addressed by its entire ordered
// manifest. A skill tree includes sibling support roots, never ambient files.
import { spawnSync } from "node:child_process";
import {
  closeSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync,
  readdirSync, renameSync, rmSync, writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

function lock(dir, shared) {
  const fd = openSync(dir, "r");
  const flags = shared ? ["-s"] : ["-x", "-n", "-E", "73"];
  const result = spawnSync("flock", [...flags, "3"], { stdio: ["ignore", "ignore", "ignore", fd] });
  if (result.status === 0) return fd;
  closeSync(fd);
  if (!shared && result.status === 73) return null;
  throw new Error("Cannot establish cache lock");
}

export async function prepare({ root, runtime, skills, bytes, read, send, hash, digest, check }) {
  const current = new Map();
  const missing = new Set();
  const content = new Map([[hash(bytes), bytes]]);
  function paths(files) {
    const entries = new Map([[".manifest", 0o600]]);
    for (const { path, sha256, executable } of files) {
      check(typeof path === "string" && !/[\\\x00-\x1f\x7f]/.test(path) &&
        path.split("/").every(p => p && !p.startsWith(".")) && digest(sha256) && typeof executable === "boolean");
      check(!entries.has(path));
      entries.set(path, executable ? 0o700 : 0o600);
      for (let dir = dirname(path); dir !== "."; dir = dirname(dir)) {
        check(!entries.has(dir) || entries.get(dir) === null);
        entries.set(dir, null);
      }
    }
    return entries;
  }
  for (const [kind, files] of Object.entries({ runtime, skills })) {
    const name = kind + "-" + hash(JSON.stringify(files));
    current.set(name, { files, entries: paths(files) });
    for (const f of files) missing.add(f.sha256);
  }

  function stat(path, mode) {
    const s = lstatSync(path);
    check(s.uid === process.getuid() && (s.mode & 0o7777) === (mode ?? 0o700));
    check(mode === null ? s.isDirectory() : s.isFile() && s.nlink === 1);
  }
  // Also verify obsolete trees before reusing bytes or deleting them. Unexpected
  // entries, links, altered modes or bad digests are not evidence of ownership.
  function verify(dir, name) {
    stat(dir, null);
    const path = join(dir, ".manifest");
    stat(path, 0o600);
    const raw = readFileSync(path, "utf8");
    check(name.endsWith(hash(raw)));
    const files = JSON.parse(raw);
    const entries = paths(files);
    function walk(relative) {
      for (const child of readdirSync(join(dir, relative))) {
        const key = join(relative, child);
        check(entries.has(key));
        const mode = entries.get(key);
        entries.delete(key);
        stat(join(dir, key), mode);
        if (mode === null) walk(key);
      }
    }
    walk("");
    check(entries.size === 0);
    for (const file of files) {
      const data = readFileSync(join(dir, file.path));
      check(hash(data) === file.sha256);
      if (missing.has(file.sha256)) content.set(file.sha256, data);
    }
  }

  const obsolete = [];
  const existing = new Set();
  for (const name of readdirSync(root)) {
    if (!/^(runtime|skills)-[a-f0-9]{64}$/.test(name)) continue;
    const dir = join(root, name);
    verify(dir, name);
    existing.add(name);
    if (!current.has(name)) obsolete.push(dir);
  }
  const need = [...missing].filter(id => !content.has(id));
  send({ need });
  if (need.length) {
    const reply = await read();
    check(Array.isArray(reply) && reply.length === need.length);
    need.forEach((id, i) => {
      const data = Buffer.from(reply[i], "base64");
      check(hash(data) === id);
      content.set(id, data);
    });
  }
  for (const [name, { files, entries }] of current) {
    const dir = join(root, name);
    if (!existing.has(name)) {
      const temp = mkdtempSync(join(root, ".partial-"));
      try {
        for (const file of files) {
          const path = join(temp, file.path);
          mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
          writeFileSync(path, content.get(file.sha256), { flag: "wx", mode: entries.get(file.path) });
        }
        writeFileSync(join(temp, ".manifest"), JSON.stringify(files), { flag: "wx", mode: 0o600 });
        verify(temp, name);
        renameSync(temp, dir);
      } finally { rmSync(temp, { recursive: true, force: true }); }
    }
    lock(dir, true); // retained by this process until the target user takes over
  }
  for (const dir of obsolete) {
    const fd = lock(dir, false);
    if (fd === null) continue;
    try { rmSync(dir, { recursive: true }); } finally { closeSync(fd); }
  }
  return { root, versions: [...current.keys()] };
}
