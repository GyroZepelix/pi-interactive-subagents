import {
  appendFileSync,
  closeSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { validLineage, type Authority } from "./authority.ts";
import { randomBytes, randomUUID } from "node:crypto";
import { dirname, isAbsolute, join, resolve } from "node:path";
import {
  AMBIENT_MCP_CONFIG_SCOPES,
  areCanonicalMcpServerReferences,
  type McpServerReference,
  type McpSupportTool,
} from "./mcp-config.ts";

export interface SessionEntry {
  type: string;
  id: string;
  parentId?: string;
  [key: string]: unknown;
}

export interface MessageEntry extends SessionEntry {
  type: "message";
  message: {
    role: "user" | "assistant" | "toolResult";
    content: Array<{ type: string; text?: string; [key: string]: unknown }>;
  };
}

export type SeededSubagentSessionMode = "lineage-only" | "fork";

function getForkContentLines(parentSessionFile: string): string[] {
  const raw = readFileSync(parentSessionFile, "utf8");
  const lines = raw.split("\n").filter((line) => line.trim());

  let truncateAt = lines.length;
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const entry = JSON.parse(lines[i]);
      if (entry.type === "message" && entry.message?.role === "user") {
        truncateAt = i;
        break;
      }
    } catch {
      // ignore malformed lines
    }
  }

  return lines.slice(0, truncateAt).filter((line) => {
    try {
      return JSON.parse(line).type !== "session";
    } catch {
      return true;
    }
  });
}

export function seedSubagentSessionFile(params: {
  mode: SeededSubagentSessionMode;
  parentSessionFile: string;
  childSessionFile: string;
  childCwd: string;
}): void {
  const header = {
    type: "session",
    version: 3,
    id: randomUUID(),
    timestamp: new Date().toISOString(),
    cwd: params.childCwd,
    parentSession: params.parentSessionFile,
  };
  const contentLines =
    params.mode === "fork" ? getForkContentLines(params.parentSessionFile) : [];
  const lines = [JSON.stringify(header), ...contentLines];

  mkdirSync(dirname(params.childSessionFile), { recursive: true });
  writeFileSync(params.childSessionFile, lines.join("\n") + "\n", "utf8");
}

/**
 * A snapshot of everything needed to reconstruct a subagent's sandbox when its
 * session is later resumed via `subagent_message({ name })`.
 *
 * New snapshots explicitly identify the extension-grant capability mode.
 * Legacy snapshots keep their original strict `--tools` shape. Both modes
 * persist resolved paths instead of re-reading profiles or package settings,
 * so resume remains faithful if those definitions later change or disappear.
 */
interface SubagentLoadoutBase {
  /** Agent profile name (for PI_SUBAGENT_AGENT); null for agentless spawns. */
  agent: string | null;
  /** Exact ordered extension files captured when the child was launched. */
  extensionPaths: string[];
  /** Model id (without thinking suffix), or null to use the session default. */
  model: string | null;
  /** Thinking level appended to the model as `model:level`, or null. */
  thinking: string | null;
  /** How the identity text was applied: append/replace, or null. */
  systemPromptMode: "append" | "replace" | null;
  /** The system-prompt/identity text, only when it lived in the system prompt. */
  identity: string | null;
  /** Agents this subagent was allowed to spawn (for PI_SUBAGENT_ALLOWED). */
  spawnable: string[] | null;
  /** Whether the agent auto-exits (informational; resume forces autonomous). */
  autoExit: boolean;
  /** Absolute working directory the subagent ran in. */
  cwd: string;
  /** Absolute PI_CODING_AGENT_DIR used by the subagent. */
  agentDir: string;
}

/** Existing strict-tool sidecars. Their shape and command replay stay compatible. */
export interface LegacySubagentLoadout extends SubagentLoadoutBase {
  toolAllowlist: string;
}

/** Version 1 sidecars for profile built-ins plus trusted extension grants. */
export interface VersionedSubagentLoadoutV1 extends SubagentLoadoutBase {
  version: 1;
  capabilityMode: "extension-grants";
  builtinTools: string[];
  grantSpawning: boolean;
}

/** Version 2 sidecars add exact MCP identity and exposure support state. */
export interface VersionedSubagentLoadoutV2 extends SubagentLoadoutBase {
  version: 2;
  capabilityMode: "mcp-capabilities";
  defaultAppendSystem?: string;
  builtinTools: string[];
  grantSpawning: boolean;
  mcpServerReferences: McpServerReference[];
  mcpSupportTools: McpSupportTool[];
}

/**
 * Version 3 sidecars add subagent-only capability registry state: MCP
 * references may carry registry scopes, profile skills are pinned to exact
 * skill files passed with `--skill`, and `inheritSkills: false` replays
 * `--no-skills`. Written only when one of those differs from version 2.
 */
export interface VersionedSubagentLoadoutV3 extends SubagentLoadoutBase {
  version: 3;
  capabilityMode: "registry-capabilities";
  defaultAppendSystem?: string;
  builtinTools: string[];
  grantSpawning: boolean;
  mcpServerReferences: McpServerReference[];
  mcpSupportTools: McpSupportTool[];
  skillPaths: string[];
  inheritSkills: boolean;
}

/** Additional local proof for alternate catalogs and delegating Pi roles. */
export interface ScopedLoadout extends Omit<VersionedSubagentLoadoutV3, "version" | "capabilityMode"> {
  version: 4;
  capabilityMode: "scoped-catalog";
  lineage: Authority[];
}

export type VersionedSubagentLoadout =
  | VersionedSubagentLoadoutV1
  | VersionedSubagentLoadoutV2
  | VersionedSubagentLoadoutV3
  | ScopedLoadout;
export type SubagentLoadout = LegacySubagentLoadout | VersionedSubagentLoadout;

/** Path of the loadout sidecar written next to a subagent session file. */
export function loadoutSidecarPath(sessionFile: string): string {
  return `${sessionFile}.loadout.json`;
}

/** Persist a subagent's resolved sandbox loadout beside its session file. */
export function writeSubagentLoadout(sessionFile: string, loadout: SubagentLoadout): void {
  try {
    writeFileSync(loadoutSidecarPath(sessionFile), JSON.stringify(loadout), "utf8");
  } catch {
    // Best-effort: a missing snapshot only means resume will refuse, never that
    // it launches unrestricted.
  }
}

const SPAWNING_TOOL_NAMES = ["subagent", "subagent_message", "subagents_list"] as const;
const THINKING_LEVELS = new Set(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);
const PROFILE_BUILTIN_TOOLS = new Set([
  "read",
  "write",
  "edit",
  "bash",
  "powershell",
  "grep",
  "find",
  "ls",
  "codemode",
]);

const COMMON_LOADOUT_FIELDS = [
  "agent",
  "extensionPaths",
  "model",
  "thinking",
  "systemPromptMode",
  "identity",
  "spawnable",
  "autoExit",
  "cwd",
  "agentDir",
] as const;
const LEGACY_LOADOUT_FIELDS = new Set([...COMMON_LOADOUT_FIELDS, "toolAllowlist"]);
const VERSIONED_V1_LOADOUT_FIELDS = new Set([
  ...COMMON_LOADOUT_FIELDS,
  "version",
  "capabilityMode",
  "builtinTools",
  "grantSpawning",
]);
const VERSIONED_V2_LOADOUT_FIELDS = new Set([
  ...VERSIONED_V1_LOADOUT_FIELDS,
  "mcpServerReferences",
  "mcpSupportTools",
]);
const VERSIONED_V3_LOADOUT_FIELDS = new Set([
  ...VERSIONED_V2_LOADOUT_FIELDS,
  "skillPaths",
  "inheritSkills",
]);

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function hasExactFields(loadout: Record<string, unknown>, fields: ReadonlySet<string>): boolean {
  const keys = Object.keys(loadout);
  return keys.length === fields.size && keys.every((key) => fields.has(key));
}

function hasValidCommonLoadoutFields(loadout: Record<string, unknown>): boolean {
  if (!isNullableString(loadout.agent)) return false;
  if (
    typeof loadout.agent === "string" &&
    (!loadout.agent.trim() || /[\x00-\x1f\x7f,]/.test(loadout.agent))
  ) return false;
  if (
    !isStringArray(loadout.extensionPaths) ||
    loadout.extensionPaths.some((path) => !path || !isAbsolute(path))
  ) return false;
  if (!isNullableString(loadout.model)) return false;
  if (typeof loadout.model === "string" && !loadout.model.trim()) return false;
  if (!isNullableString(loadout.thinking)) return false;
  if (typeof loadout.thinking === "string" && !THINKING_LEVELS.has(loadout.thinking)) return false;
  if (
    loadout.systemPromptMode !== null &&
    loadout.systemPromptMode !== "append" &&
    loadout.systemPromptMode !== "replace"
  ) return false;
  if (!isNullableString(loadout.identity)) return false;
  if (typeof loadout.identity === "string" && !loadout.identity.trim()) return false;
  if ((loadout.systemPromptMode === null) !== (loadout.identity === null)) return false;
  if (loadout.spawnable !== null && !isStringArray(loadout.spawnable)) return false;
  const spawnable = loadout.spawnable ?? [];
  if (
    spawnable.some((name) =>
      !name.trim() ||
      name !== name.trim() ||
      /[\x00-\x1f\x7f,/\\]/.test(name) ||
      name === "." ||
      name === ".."
    )
  ) return false;
  if (new Set(spawnable).size !== spawnable.length) return false;
  if (typeof loadout.autoExit !== "boolean") return false;
  if (typeof loadout.cwd !== "string" || !loadout.cwd || !isAbsolute(loadout.cwd)) return false;
  if (
    typeof loadout.agentDir !== "string" ||
    !loadout.agentDir ||
    !isAbsolute(loadout.agentDir)
  ) return false;
  return true;
}

function isLegacySubagentLoadout(loadout: Record<string, unknown>): boolean {
  if (!hasExactFields(loadout, LEGACY_LOADOUT_FIELDS)) return false;
  if (!hasValidCommonLoadoutFields(loadout)) return false;
  if (typeof loadout.toolAllowlist !== "string" || !loadout.toolAllowlist.trim()) return false;
  const allowlistedTools = loadout.toolAllowlist.split(",");
  if (
    allowlistedTools.some((tool) =>
      !tool.trim() || tool !== tool.trim() || /[\x00-\x1f\x7f]/.test(tool)
    ) ||
    new Set(allowlistedTools).size !== allowlistedTools.length
  ) return false;
  const spawnable = (loadout.spawnable as string[] | null) ?? [];
  const toolNames = new Set(allowlistedTools);
  const hasAnySpawningTool = SPAWNING_TOOL_NAMES.some((name) => toolNames.has(name));
  const hasEverySpawningTool = SPAWNING_TOOL_NAMES.every((name) => toolNames.has(name));
  return spawnable.length > 0 ? hasEverySpawningTool : !hasAnySpawningTool;
}

function hasValidVersionedFields(loadout: Record<string, unknown>): boolean {
  if (!hasValidCommonLoadoutFields(loadout)) return false;
  if (!isStringArray(loadout.builtinTools)) return false;
  if (
    loadout.builtinTools.some((tool) => !PROFILE_BUILTIN_TOOLS.has(tool)) ||
    new Set(loadout.builtinTools).size !== loadout.builtinTools.length
  ) return false;
  const extensionPaths = loadout.extensionPaths as string[];
  if (
    extensionPaths.some((path) =>
      path !== path.trim() || /[\x00-\x1f\x7f]/.test(path) || resolve(path) !== path
    ) ||
    new Set(extensionPaths.map((path) => resolve(path))).size !== extensionPaths.length
  ) return false;
  if (typeof loadout.grantSpawning !== "boolean") return false;
  const spawnable = loadout.spawnable as string[] | null;
  return loadout.grantSpawning
    ? spawnable !== null && spawnable.length > 0
    : spawnable === null;
}

// Only v2+ append snapshots may add the exact default captured at launch.
function hasPromptSnapshotFields(loadout: Record<string, unknown>, fields: ReadonlySet<string>): boolean {
  if (!("defaultAppendSystem" in loadout)) return hasExactFields(loadout, fields);
  return loadout.systemPromptMode === "append" &&
    typeof loadout.defaultAppendSystem === "string" &&
    hasExactFields(loadout, new Set([...fields, "defaultAppendSystem"]));
}

function isVersionedSubagentLoadout(loadout: Record<string, unknown>): boolean {
  if (loadout.version === 1) {
    return (
      hasExactFields(loadout, VERSIONED_V1_LOADOUT_FIELDS) &&
      loadout.capabilityMode === "extension-grants" &&
      hasValidVersionedFields(loadout)
    );
  }
  if (loadout.version === 3 || loadout.version === 4) {
    const scoped = loadout.version === 4;
    return (
      hasPromptSnapshotFields(loadout, scoped ? new Set([...VERSIONED_V3_LOADOUT_FIELDS, "lineage"]) : VERSIONED_V3_LOADOUT_FIELDS) &&
      (scoped ? loadout.capabilityMode === "scoped-catalog" && validLineage(loadout.lineage) &&
        loadout.lineage.at(-1)?.agent === loadout.agent : loadout.capabilityMode === "registry-capabilities") &&
      hasValidVersionedFields(loadout) &&
      areCanonicalMcpServerReferences(loadout.mcpServerReferences) &&
      hasValidMcpSupportTools(loadout) &&
      hasValidSkillFields(loadout)
    );
  }
  if (loadout.version !== 2) return false;
  return (
    hasPromptSnapshotFields(loadout, VERSIONED_V2_LOADOUT_FIELDS) &&
    loadout.capabilityMode === "mcp-capabilities" &&
    hasValidVersionedFields(loadout) &&
    // Version 2 predates capability registries; registry scopes require version 3.
    areCanonicalMcpServerReferences(loadout.mcpServerReferences, AMBIENT_MCP_CONFIG_SCOPES) &&
    hasValidMcpSupportTools(loadout)
  );
}

function hasValidSkillFields(loadout: Record<string, unknown>): boolean {
  if (typeof loadout.inheritSkills !== "boolean") return false;
  if (!isStringArray(loadout.skillPaths)) return false;
  const skillPaths = loadout.skillPaths;
  return (
    !skillPaths.some((path) =>
      !path ||
      !isAbsolute(path) ||
      path !== path.trim() ||
      /[\x00-\x1f\x7f]/.test(path) ||
      resolve(path) !== path
    ) &&
    new Set(skillPaths).size === skillPaths.length
  );
}

function hasValidMcpSupportTools(loadout: Record<string, unknown>): boolean {
  if (!isStringArray(loadout.mcpSupportTools)) return false;
  const supportTools = loadout.mcpSupportTools as string[];
  if ((loadout.mcpServerReferences as McpServerReference[]).length === 0 && supportTools.length > 0) {
    return false;
  }
  if (supportTools.some((tool) => tool !== "codemode" && tool !== "tool-search")) return false;
  if (new Set(supportTools).size !== supportTools.length) return false;
  return supportTools.join(",") === ["codemode", "tool-search"]
    .filter((tool) => supportTools.includes(tool))
    .join(",");
}

export function isSubagentLoadout(value: unknown): value is SubagentLoadout {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const loadout = value as Record<string, unknown>;
  return isLegacySubagentLoadout(loadout) || isVersionedSubagentLoadout(loadout);
}

/** Read and structurally validate a subagent loadout snapshot. */
export function readSubagentLoadout(sessionFile: string): SubagentLoadout | null {
  try {
    const p = loadoutSidecarPath(sessionFile);
    if (!existsSync(p)) return null;
    const parsed = JSON.parse(readFileSync(p, "utf8"));
    return isSubagentLoadout(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

// ── Name registry ────────────────────────────────────────────────────────────
// Each spawner session (the top-level Pi session, or any agent that spawns its
// own children) gets a registry mapping a subagent's display name to the
// session file it ran in. Names are unique per spawner session and persist on
// disk, so `subagent_message({ name })` can steer a running subagent or resume
// a finished one by the same handle — even across a pi restart. The registry
// lives in the spawner's own artifact dir, which is directly addressable from
// the spawner's session id (no sessions-tree scan, so resume stays fast).

export interface PiNameRegistryEntry {
  /** Absolute path to the subagent's session .jsonl file. */
  sessionFile: string;
  /** Canonical session header id (kept for display/lineage). */
  sessionId: string | null;
}

export interface AgyNameRegistryEntry {
  harness: "agy";
  /** Absolute path to the package-owned strict AGY resume snapshot. */
  stateFile: string;
}

export interface ChainNameRegistryEntry {
  harness: "chain";
  /** Absolute path to the package-owned strict non-resumable chain state. */
  stateFile: string;
}

export type NameRegistryEntry = PiNameRegistryEntry | AgyNameRegistryEntry | ChainNameRegistryEntry;
export type NameRegistry = Record<string, NameRegistryEntry>;

const PI_NAME_REGISTRY_ENTRY_FIELDS = new Set(["sessionFile", "sessionId"]);
const EXTERNAL_NAME_REGISTRY_ENTRY_FIELDS = new Set(["harness", "stateFile"]);

function isPersistedRuntimeName(name: string): boolean {
  return !!name && name === name.trim() && !/[\x00-\x1f\x7f]/.test(name);
}

function isNameRegistryEntry(value: unknown): value is NameRegistryEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  const keys = Object.keys(entry);
  if (entry.harness === "agy" || entry.harness === "chain") {
    return (
      keys.length === EXTERNAL_NAME_REGISTRY_ENTRY_FIELDS.size &&
      keys.every((key) => EXTERNAL_NAME_REGISTRY_ENTRY_FIELDS.has(key)) &&
      typeof entry.stateFile === "string" &&
      !!entry.stateFile &&
      isAbsolute(entry.stateFile)
    );
  }
  if (
    keys.length !== PI_NAME_REGISTRY_ENTRY_FIELDS.size ||
    keys.some((key) => !PI_NAME_REGISTRY_ENTRY_FIELDS.has(key))
  ) return false;
  return (
    typeof entry.sessionFile === "string" &&
    !!entry.sessionFile &&
    isAbsolute(entry.sessionFile) &&
    (entry.sessionId === null ||
      (typeof entry.sessionId === "string" && !!entry.sessionId.trim()))
  );
}

/** Path of the name registry for a given spawner session's artifact dir. */
export function nameRegistryPath(artifactDir: string): string {
  return join(artifactDir, "subagent-registry.json");
}

/** Read a spawner session's name registry, or {} if absent/corrupt. */
export function readNameRegistry(artifactDir: string): NameRegistry {
  try {
    const p = nameRegistryPath(artifactDir);
    if (!existsSync(p)) return {};
    const parsed = JSON.parse(readFileSync(p, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const entries = Object.entries(parsed);
    if (
      entries.some(([name, entry]) =>
        !isPersistedRuntimeName(name) || !isNameRegistryEntry(entry)
      )
    ) return {};
    // Object.fromEntries creates own data properties even for names such as
    // "__proto__", avoiding prototype setter semantics on registry updates.
    return Object.fromEntries(entries) as NameRegistry;
  } catch {
    return {};
  }
}

/**
 * Register (or overwrite) a name → session mapping for a spawner session.
 * Writes atomically (temp file + rename) so a concurrent reader never sees a
 * partial registry.
 */
export function registerName(
  artifactDir: string,
  name: string,
  entry: NameRegistryEntry,
): boolean {
  try {
    mkdirSync(artifactDir, { recursive: true });
    if (!isPersistedRuntimeName(name) || !isNameRegistryEntry(entry)) return false;
    const registry = readNameRegistry(artifactDir);
    Object.defineProperty(registry, name, {
      value: entry,
      enumerable: true,
      configurable: true,
      writable: true,
    });
    const p = nameRegistryPath(artifactDir);
    const tmp = `${p}.tmp-${process.pid}-${Math.random().toString(16).slice(2, 8)}`;
    writeFileSync(tmp, JSON.stringify(registry, null, 2), "utf8");
    renameSync(tmp, p);
    return true;
  } catch {
    // Best-effort: a failed registration only means resume-by-name won't find
    // this subagent later; it never breaks the spawn itself.
    return false;
  }
}

/** Resolve a name to its registry entry within a spawner session, or null. */
export function resolveNameInRegistry(
  artifactDir: string,
  name: string,
): NameRegistryEntry | null {
  const registry = readNameRegistry(artifactDir);
  if (!Object.prototype.hasOwnProperty.call(registry, name)) return null;
  return registry[name] ?? null;
}

function readEntries(sessionFile: string): SessionEntry[] {
  const raw = readFileSync(sessionFile, "utf8");
  return raw
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as SessionEntry);
}

/**
 * Return the id of the last entry in the session file (current branch point / leaf).
 */
export function getLeafId(sessionFile: string): string | null {
  const entries = readEntries(sessionFile);
  return entries.length > 0 ? entries[entries.length - 1].id : null;
}

/**
 * Read the canonical session id from a session file's header.
 *
 * pi's `--session <id>` flag resolves against this header `id` (exact match,
 * then prefix), NOT the filename — so this is the value to hand back to the
 * orchestrator for follow-ups.
 */
/**
 * Read only the first line of a file without loading the whole thing into
 * memory. Session files grow to many MB, but the header we need is always the
 * first JSON line, so reading a small prefix keeps header lookups cheap — this
 * is what makes scanning a large session tree fast enough to avoid blocking the
 * event loop. Returns the first line (sans trailing newline), or null.
 */
function readFirstLine(path: string, maxBytes = 65536): string | null {
  let fd: number | undefined;
  try {
    fd = openSync(path, "r");
    const buf = Buffer.allocUnsafe(maxBytes);
    const bytes = readSync(fd, buf, 0, maxBytes, 0);
    if (bytes <= 0) return null;
    const nl = buf.indexOf(0x0a); // '\n'
    const end = nl === -1 || nl >= bytes ? bytes : nl;
    return buf.toString("utf8", 0, end);
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        /* ignore */
      }
    }
  }
}

export function getSessionId(sessionFile: string): string | null {
  return readHeaderId(sessionFile);
}

function readHeaderId(sessionFile: string): string | null {
  const firstLine = readFirstLine(sessionFile)?.trim();
  if (!firstLine) return null;
  try {
    const entry = JSON.parse(firstLine) as { type?: string; id?: string };
    return entry.type === "session" && typeof entry.id === "string" ? entry.id : null;
  } catch {
    return null;
  }
}

/**
 * Resolve a session id (or id prefix) to a session file path by scanning every
 * `*.jsonl` under `sessionsRoot` and matching the header `id`. Mirrors pi's own
 * resolution order: exact match first, then prefix match. Most recently
 * modified file wins on ties. Returns null when nothing matches.
 */
/**
 * In-process index of session id → session file, per sessions root.
 *
 * Resolving a session id naively walks every `.jsonl` under the sessions tree
 * and reads each header. With a few thousand sessions that is thousands of
 * synchronous open/read/stat syscalls — on the extension host's single thread
 * that blocks the entire terminal UI for many seconds (measured ~67s on a
 * 2010-file tree). To avoid that, we build the index once per root and cache
 * it; subsequent lookups are O(1). The cache is validated cheaply (a directory
 * listing plus statSync-only mtime checks) on every call, so new sessions are
 * picked up without re-reading unchanged headers and without ever freezing the
 * UI again.
 */
interface SessionIndex {
  idToFile: Map<string, { path: string; mtime: number }>;
  /** file path → mtime when indexed (staleness detection). */
  files: Map<string, number>;
  /** top-level dir signature used to detect newly added cwd dirs. */
  topSig: string;
}
const sessionIndexCache = new Map<string, SessionIndex>();

function topLevelSignature(root: string): string {
  const parts: string[] = [];
  let entries: import("node:fs").Dirent[];
  try {
    entries = readdirSync(root, { withFileTypes: true });
  } catch {
    return "";
  }
  for (const e of entries) {
    const full = join(root, e.name);
    if (e.isDirectory()) {
      let m = 0;
      try {
        m = statSync(full).mtimeMs;
      } catch {
        /* ignore */
      }
      parts.push(`d:${e.name}:${m}`);
    } else if (e.isFile() && e.name.endsWith(".jsonl")) {
      parts.push(`f:${e.name}`);
    }
  }
  parts.sort();
  return parts.join("|");
}

/** Recursively index new/changed .jsonl files under dir into idx. */
function indexDir(dir: string, idx: SessionIndex): void {
  let entries: import("node:fs").Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      indexDir(full, idx);
    } else if (entry.isFile() && entry.name.endsWith(".jsonl")) {
      let mtime = 0;
      try {
        mtime = statSync(full).mtimeMs;
      } catch {
        continue;
      }
      const known = idx.files.get(full);
      if (known !== undefined && known === mtime) continue; // unchanged
      const id = readHeaderId(full); // only read headers for new/changed files
      idx.files.set(full, mtime);
      if (!id) continue;
      const prev = idx.idToFile.get(id);
      if (!prev || mtime >= prev.mtime) {
        idx.idToFile.set(id, { path: full, mtime });
      }
    }
  }
}

function getSessionIndex(sessionsRoot: string): SessionIndex {
  let idx = sessionIndexCache.get(sessionsRoot);
  const sig = topLevelSignature(sessionsRoot);
  if (!idx) {
    idx = { idToFile: new Map(), files: new Map(), topSig: sig };
    sessionIndexCache.set(sessionsRoot, idx);
    indexDir(sessionsRoot, idx); // first build: full scan, once per process
  } else if (idx.topSig !== sig) {
    idx.topSig = sig;
    indexDir(sessionsRoot, idx); // a cwd dir was added/changed: incremental rescan
  } else {
    indexDir(sessionsRoot, idx); // cheap: stats files, reads only new/changed headers
  }
  return idx;
}

export function resolveSessionFileById(sessionId: string, sessionsRoot: string): string | null {
  if (!sessionId || !existsSync(sessionsRoot)) return null;
  const idx = getSessionIndex(sessionsRoot);
  return lookupSessionIndex(idx, sessionId);
}

function lookupSessionIndex(
  idx: { idToFile: Map<string, { path: string; mtime: number }> },
  sessionId: string,
): string | null {
  // Exact match first.
  const exact = idx.idToFile.get(sessionId);
  if (exact && existsSync(exact.path)) return exact.path;

  // Prefix match: most recently modified wins (ids are unique in practice, so
  // this is only a convenience for hand-typed short prefixes).
  let best: { path: string; mtime: number } | null = null;
  for (const [id, rec] of idx.idToFile) {
    if (!id.startsWith(sessionId)) continue;
    if (!existsSync(rec.path)) continue;
    if (!best || rec.mtime > best.mtime) best = rec;
  }
  return best ? best.path : null;
}

/**
 * Async variant used by the interactive resume path. Index building/refresh is
 * synchronous I/O, which can take many seconds on a cold OS page cache with a
 * few thousand sessions; running it synchronously would block the extension
 * host's single thread and freeze the terminal UI. Deferring to a macrotask
 * keeps the event loop responsive. The heavy work only happens on the first
 * resolution per process (and incrementally thereafter); warm lookups are ~50ms.
 */
export async function resolveSessionFileByIdAsync(
  sessionId: string,
  sessionsRoot: string,
): Promise<string | null> {
  if (!sessionId || !existsSync(sessionsRoot)) return null;
  // Let the event loop breathe (and the UI repaint) before the sync scan.
  await new Promise<void>((r) => setImmediate(r));
  const idx = getSessionIndex(sessionsRoot);
  return lookupSessionIndex(idx, sessionId);
}

/** Test hook: drop the cached session index so tests start clean. */
export function resetSessionIndexCache(): void {
  sessionIndexCache.clear();
}

/**
 * Return entries added after `afterLine` (1-indexed count of existing entries).
 */
/**
 * Count the number of entry lines in a session file without parsing each line
 * into an object. Used by the resume path, which only needs the *count* of
 * pre-existing entries (so it can later slice out the new ones). Parsing every
 * line of a large resumed transcript synchronously at resume time would block
 * the UI; counting newlines is dramatically cheaper.
 */
export function countSessionEntryLines(sessionFile: string): number {
  try {
    const raw = readFileSync(sessionFile, "utf8");
    // Count non-blank lines, mirroring getNewEntries' `.filter(line => line.trim())`
    // but skipping the per-line JSON.parse that makes resume slow on big files.
    let count = 0;
    for (const line of raw.split("\n")) {
      if (line.trim()) count++;
    }
    return count;
  } catch {
    return 0;
  }
}

export function getNewEntries(sessionFile: string, afterLine: number): SessionEntry[] {
  const raw = readFileSync(sessionFile, "utf8");
  const lines = raw.split("\n").filter((line) => line.trim());
  return lines.slice(afterLine).map((line) => JSON.parse(line) as SessionEntry);
}

/**
 * Find the last assistant message text in a list of entries.
 *
 * Falls back to the `errorMessage` field when the last assistant message has
 * `stopReason: "error"` and no usable text content — this happens when
 * auto-retry exhausts on a provider overload / rate limit / server error, and
 * without this fallback the parent would silently see a stale earlier message.
 */
export function findLastAssistantProviderError(entries: SessionEntry[]): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.type !== "message") continue;
    const message = (entry as MessageEntry).message;
    if (message.role !== "assistant") continue;
    const stopReason = (message as { stopReason?: unknown }).stopReason;
    const errorMessage = (message as { errorMessage?: unknown }).errorMessage;
    return stopReason === "error" && typeof errorMessage === "string" && errorMessage.trim()
      ? errorMessage.trim()
      : null;
  }
  return null;
}

export function findLastAssistantMessage(entries: SessionEntry[]): string | null {
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = entries[i];
    if (entry.type !== "message") continue;
    const msg = entry as MessageEntry;
    if (msg.message.role !== "assistant") continue;

    const texts = msg.message.content
      .filter(
        (block) =>
          block.type === "text" && typeof block.text === "string" && block.text.trim() !== "",
      )
      .map((block) => block.text as string);

    if (texts.length > 0 && texts.join("").trim()) return texts.join("\n");

    const stopReason = (msg.message as { stopReason?: unknown }).stopReason;
    const errorMessage = (msg.message as { errorMessage?: unknown }).errorMessage;
    if (
      stopReason === "error" &&
      typeof errorMessage === "string" &&
      errorMessage.trim() !== ""
    ) {
      return `Subagent error: ${errorMessage.trim()}`;
    }
  }
  return null;
}

/**
 * Append a branch_summary entry to the session file.
 * Returns the new entry's id.
 */
export function appendBranchSummary(
  sessionFile: string,
  branchPointId: string,
  fromId: string | null,
  summary: string,
): string {
  const id = randomBytes(4).toString("hex");
  const entry = {
    type: "branch_summary",
    id,
    parentId: branchPointId,
    timestamp: new Date().toISOString(),
    fromId: fromId ?? branchPointId,
    summary,
  };
  appendFileSync(sessionFile, JSON.stringify(entry) + "\n", "utf8");
  return id;
}

/**
 * Copy the session file to destDir for parallel process isolation.
 * Returns the path of the copy.
 */
export function copySessionFile(sessionFile: string, destDir: string): string {
  const id = randomBytes(4).toString("hex");
  const dest = join(destDir, `subagent-${id}.jsonl`);
  copyFileSync(sessionFile, dest);
  return dest;
}

/**
 * Read new entries from sourceFile (after afterLine), append them to targetFile.
 * Returns the appended entries.
 */
export function mergeNewEntries(
  sourceFile: string,
  targetFile: string,
  afterLine: number,
): SessionEntry[] {
  const entries = getNewEntries(sourceFile, afterLine);
  for (const entry of entries) {
    appendFileSync(targetFile, JSON.stringify(entry) + "\n", "utf8");
  }
  return entries;
}

export interface SessionStats {
  model: string | null;
  /** Provider of `model` (e.g. "anthropic"), when the session records it. */
  provider?: string | null;
  toolCount: number;
  /** Cumulative token usage across all assistant turns. */
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** Current context size: the last assistant turn's totalTokens. */
  contextTokens: number;
  /** Cumulative cost in USD across all assistant turns. */
  cost: number;
}

/**
 * Parse a completed subagent session JSONL into aggregate stats for display:
 * model, tool-call count, cumulative token usage + cost, and current context
 * size. Cumulative usage fields are summed across every assistant turn; the
 * context size is taken from the last assistant turn's `totalTokens` (the live
 * context window occupancy). Returns null if the file can't be read.
 */
export function summarizeSessionStats(sessionFile: string): SessionStats | null {
  let entries: SessionEntry[];
  try {
    entries = readEntries(sessionFile);
  } catch {
    return null;
  }

  const stats: SessionStats = {
    model: null,
    provider: null,
    toolCount: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    contextTokens: 0,
    cost: 0,
  };

  for (const entry of entries) {
    if (entry.type === "model_change") {
      const modelId = (entry as { modelId?: unknown }).modelId;
      if (typeof modelId === "string" && modelId) stats.model = modelId;
      const provider = (entry as { provider?: unknown }).provider;
      if (typeof provider === "string" && provider) stats.provider = provider;
      continue;
    }
    if (entry.type !== "message") continue;
    const msg = (entry as MessageEntry).message;
    if (msg.role !== "assistant") continue;

    const model = (msg as { model?: unknown }).model;
    if (typeof model === "string" && model) stats.model = model;
    const provider = (msg as { provider?: unknown }).provider;
    if (typeof provider === "string" && provider) stats.provider = provider;

    for (const block of msg.content) {
      if (block.type === "toolCall") stats.toolCount++;
    }

    const usage = (msg as { usage?: Record<string, unknown> }).usage;
    if (usage && typeof usage === "object") {
      const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
      stats.inputTokens += num(usage.input);
      stats.outputTokens += num(usage.output);
      stats.cacheReadTokens += num(usage.cacheRead);
      stats.cacheWriteTokens += num(usage.cacheWrite);
      const total = num(usage.totalTokens);
      if (total > 0) stats.contextTokens = total;
      const cost = usage.cost;
      if (cost && typeof cost === "object") stats.cost += num((cost as Record<string, unknown>).total);
    }
  }

  return stats;
}
