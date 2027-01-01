import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { basename, dirname, join, posix, resolve } from "node:path";
import { enabledGlobalSkills, type AgentDefinition } from "./agents.ts";
import { isAlias, type Destination } from "./destinations.ts";

const appendName = "APPEND_SYSTEM.md";

export class PortablePromptError extends Error {
  constructor(global: boolean) {
    super(global ? "Unsafe portable append prompt: check the global APPEND_SYSTEM.md file, link and permissions"
      : "Unsafe portable append prompt: project .pi/APPEND_SYSTEM.md must be a regular file, not a link");
  }
}

// A Stow link is an operator selection only when neither its parent nor the
// target's ancestors allow other users to replace entries along the path.
function protectedParents(path: string, uid: number) {
  for (let dir = dirname(path); dir !== "/"; dir = dirname(dir)) {
    const s = lstatSync(dir);
    if (!s.isDirectory() || (s.uid !== uid && s.uid !== 0) ||
        ((s.mode & 0o022) && !(s.uid === 0 && s.mode & 0o1000))) return false;
  }
  return true;
}

export function portableAppend(cwd: string, agentDir: string, trusted: boolean) {
  for (const global of trusted ? [false, true] : [true]) {
    const source = join(global ? agentDir : join(cwd, ".pi"), appendName);
    const unsafe = new PortablePromptError(global);
    try {
      const entry = lstatSync(source, { throwIfNoEntry: false });
      if (!entry) continue;
      const base = global ? realpathSync(agentDir) : join(realpathSync(cwd), ".pi");
      let file = join(base, appendName);
      let expected = entry;
      if (entry.isSymbolicLink()) {
        const uid = process.getuid?.();
        if (!global || uid === undefined || entry.uid !== uid || !protectedParents(file, uid)) throw unsafe;
        file = resolve(base, readlinkSync(source));
        if (basename(file) !== appendName || !protectedParents(file, uid)) throw unsafe;
        expected = lstatSync(file);
        if (expected.uid !== uid || (expected.mode & 0o022)) throw unsafe;
      }
      if (!expected.isFile() || expected.nlink !== 1 || realpathSync(source) !== file) throw unsafe;
      const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const opened = fstatSync(fd);
        if (opened.dev !== expected.dev || opened.ino !== expected.ino || !opened.isFile() ||
            opened.nlink !== 1 || opened.uid !== expected.uid || opened.mode !== expected.mode ||
            realpathSync(source) !== file) throw unsafe;
        return readFileSync(fd, "utf8");
      } finally { closeSync(fd); }
    } catch { throw unsafe; } // Never include local paths or file contents in diagnostics.
  }
  return null;
}

export interface Asset {
  path: string;
  executable: boolean;
  sha256: string;
}

// A manifest, not an archive. Only named skill roots and their operator-approved
// siblings can contribute files. Never follow links encountered during the walk.
function inventory(root: string, prefix: string, support: boolean, content?: Map<string, Buffer>): Asset[] {
  if (realpathSync(root) !== root || !lstatSync(root).isDirectory()) throw new Error("Unsafe skill root");
  const files: Asset[] = [];
  function visit(path: string, relative: string) {
    const name = basename(path);
    if (/^[.]|[\\\x00-\x1f\x7f]|^(?:node_modules|credentials?|secrets?|auth|id_rsa|id_ed25519)(?:\.|$)|\.(?:pem|key|p12)$/i.test(name)) {
      throw new Error("Unsafe skill or support file");
    }
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      for (const child of readdirSync(path).sort()) visit(join(path, child), `${relative}/${child}`);
      return;
    }
    if (!stat.isFile() || stat.nlink !== 1 || (name === "SKILL.md" && (support || dirname(path) !== root))) {
      throw new Error("Unsafe skill dependency or link");
    }
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const opened = fstatSync(fd);
      if (opened.dev !== stat.dev || opened.ino !== stat.ino || opened.nlink !== 1 || realpathSync(path) !== path) {
        throw new Error("Changed skill dependency");
      }
      // Never reopen a source path in response to a remote cache miss.
      const bytes = readFileSync(fd);
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      content?.set(sha256, bytes);
      files.push({ path: relative, executable: !!(opened.mode & 0o111), sha256 });
    } finally { closeSync(fd); }
  }
  visit(root, prefix);
  if (!files.length) throw new Error("Empty skill dependency");
  return files;
}

export async function portableSkills(role: AgentDefinition, target: Destination, agentDir: string, content?: Map<string, Buffer>) {
  const selected = new Map<string, string>();
  if (role.skills.length !== role.skillPaths.length) throw new Error("Ambiguous explicit skills");
  role.skills.forEach((name, i) => selected.set(name, role.skillPaths[i]));
  const inheritance = target.inheritSkills ?? "none";
  if (role.inheritSkills !== false && inheritance !== "none") {
    const global = await enabledGlobalSkills(agentDir);
    if (global.error) throw new Error("Cannot resolve enabled global skills");
    for (const name of inheritance === "all" ? global.skills.keys() : inheritance) {
      const path = global.skills.get(name);
      if (!path || global.collisions?.has(name) || (selected.has(name) && selected.get(name) !== path)) {
        throw new Error(`Missing or ambiguous inherited skill: ${name}`);
      }
      selected.set(name, path);
    }
  }
  const roots = new Map<string, string>();
  const files: Asset[] = [];
  for (const [name, path] of selected) {
    const root = dirname(path);
    if (!isAlias(name) || basename(path) !== "SKILL.md" || basename(root) !== name || root === agentDir) {
      throw new Error("Portable skills require an unambiguous named SKILL.md directory");
    }
    const dependencies = target.support && Object.hasOwn(target.support, name) ? target.support[name] : [];
    for (const key of [name, ...dependencies]) {
      const dir = join(dirname(root), key);
      if (key !== name && selected.has(key)) throw new Error("Skill and support directory collision");
      if (roots.has(key)) {
        if (roots.get(key) !== dir) throw new Error("Ambiguous skill support directory");
        continue;
      }
      roots.set(key, dir);
      files.push(...inventory(dir, key, key !== name, content));
    }
  }
  return { names: [...selected.keys()], files };
}

function logicalPackage(source: string) {
  // Selectors may name a published package or a credential-free Git
  // source, never the launching account's local checkout or package file.
  if (/[\s\\?#\x00-\x1f\x7f]/.test(source)) return false;
  if (source.startsWith("npm:")) return /^npm:(?:@[\w.-]+\/)?[\w-][\w.-]*(?:@[\w.+~^<>=*-]+)?$/.test(source);
  const remote = source.replace(/^git:/, "");
  return /^(?:git:|https:\/\/)/.test(source) &&
    /^(?:(?:https:\/\/|ssh:\/\/(?:git@)?)?[\w-][\w.-]*(?::\d+)?\/|git@[\w.-]+:)[\w.@+-][\w./@+-]*$/.test(remote);
}

/** Validate logical selections only. No shell inputs, credentials, local
 * executable paths, resolved MCP configs or implicit host integrations. */
export function portablePolicy(role: AgentDefinition, target: Destination, cwd?: string) {
  if (role.modelChain || (role.cli ?? "pi") !== "pi" || role.sessionMode === "fork") {
    throw new Error("Only flat, non-fork Pi roles are portable");
  }
  if (target.type === "ssh" && role.extensions.some(selector => !logicalPackage(selector.package))) {
    throw new Error("SSH extensions require logical package sources without credentials");
  }
  if (target.type === "sandbox" && role.builtinTools.includes("powershell")) {
    throw new Error("Mandatory capability has no authorized destination mapping");
  }
  const directory = cwd ?? role.cwd;
  if (directory !== undefined && (!directory || directory.trim() !== directory || /[\x00-\x1f\x7f]/.test(directory) ||
      posix.normalize(directory) !== directory || directory.split("/").includes("..") ||
      (target.type === "sandbox" && posix.isAbsolute(directory)))) throw new Error("Invalid destination cwd");
  return {
    cwd: directory ?? null,
    diagnostics: [] as string[],
    ...(target.type === "ssh" && (role.extensions.length || role.mcpServers.length || role.subagentAgents.length) ? {
      selection: {
        ...(role.subagentAgents.length > 0 && { spawnable: role.subagentAgents }),
        extensions: role.extensions, mcpServers: role.mcpServers, requiredMcpServers: role.requiredMcpServers,
      },
    } : {}),
  };
}
