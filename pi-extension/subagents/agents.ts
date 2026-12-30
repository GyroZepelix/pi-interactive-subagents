import {
  CONFIG_DIR_NAME,
  DefaultPackageManager,
  SettingsManager,
  getAgentDir,
  loadSkills,
  parseFrontmatter,
  type PackageSource,
  type ResolvedResource,
} from "@earendil-works/pi-coding-agent";
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync,
  type Dirent,
} from "node:fs";
import { PROFILE_BUILTIN_TOOLS as BUILTIN_TOOL_VALUES, SPAWNING_TOOLS } from "./capability-rules.ts";
import { isAlias, isProjectPath } from "./destinations.ts";
import { translateAgyTools } from "./agy.ts";
import {
  loadMcpConfigCatalog,
  loadMcpRegistrySource,
  resolveMcpServerReferences,
  type McpServerReference,
  type McpSupportTool,
} from "./mcp-config.ts";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
  win32,
} from "node:path";

export type AgentSource = "global" | "project";
export type SubagentSessionMode = "standalone" | "lineage-only" | "fork";
export type SystemPromptMode = "append" | "replace" | "task";
/** Modes that place the profile body in the child system prompt. */
export type IdentitySystemPromptMode = Exclude<SystemPromptMode, "task">;
export type AgentCli = "pi" | "claude" | "agy";

export interface AgentExtensionSelector {
  package: string;
  paths?: string[];
}

export interface ParsedAgentModelChainTarget {
  cli: "agy" | "pi";
  model: string;
  thinking?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
  extensions: AgentExtensionSelector[];
  sessionMode?: SubagentSessionMode;
  systemPromptMode?: SystemPromptMode;
  disableDefaultAppendSystem?: boolean;
}

export interface AgentModelChainTarget extends ParsedAgentModelChainTarget {
  extensionPaths: string[];
}

export interface ParsedAgentDefinition {
  name: string;
  description?: string;
  model?: string;
  builtinTools: string[];
  /** Ordered MCP server names; optional unless also listed in `requiredMcpServers`. */
  mcpServers: string[];
  /** Subset of `mcpServers` marked `required: true`. */
  requiredMcpServers: string[];
  extensions: AgentExtensionSelector[];
  skills: string[];
  /** Pi-only: whether the child keeps native ambient skill discovery (default true). */
  inheritSkills?: boolean;
  thinking?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";
  subagentAgents: string[];
  subagentProfileSources?: string[];
  subagentHosts?: string[];
  autoExit?: boolean;
  interactive?: boolean;
  /** Launch new spawns on the private detached tmux server even inside tmux. */
  background?: boolean;
  systemPromptMode?: SystemPromptMode;
  disableDefaultAppendSystem?: boolean;
  sessionMode?: SubagentSessionMode;
  cwd?: string;
  cli?: AgentCli;
  body?: string;
  disableModelInvocation: boolean;
  modelChain?: ParsedAgentModelChainTarget[];
  source: AgentSource;
  filePath: string;
}

export interface AgentDefinition extends Omit<ParsedAgentDefinition, "modelChain"> {
  extensionPaths: string[];
  /** Exact skill files resolved from `skills` for Pi children, passed as `--skill`. */
  skillPaths: string[];
  mcpServerReferences: McpServerReference[];
  mcpSupportTools: McpSupportTool[];
  /** Optional MCP servers skipped because they are not configured or are disabled. */
  mcpServersUnavailable: string[];
  modelChain?: AgentModelChainTarget[];
}

export interface AgentDiagnostic {
  filePath: string;
  field?: string;
  message: string;
}

export interface AgentDiscoveryResult {
  agents: AgentDefinition[];
  diagnostics: AgentDiagnostic[];
  globalAgentsDir: string;
  projectAgentsDir: string | null;
}

export interface DiscoverAgentDefinitionsOptions {
  cwd: string;
  projectTrusted: boolean;
  allowedNames?: ReadonlySet<string> | null;
  agentDir?: string;
  portable?: boolean;
  /** SSH selects declarations here; packages and MCP belong to the target. */
  declarationsOnly?: boolean;
}

type AgentFrontmatter = Record<string, unknown>;

type DirectoryLoadResult = {
  agents: ParsedAgentDefinition[];
  diagnostics: AgentDiagnostic[];
  invalidNames: Set<string>;
  uncertainIdentityFiles: string[];
};

const SUPPORTED_FIELDS = new Set([
  "name",
  "description",
  "model",
  "builtin-tools",
  "mcp-servers",
  "extensions",
  "skill",
  "skills",
  "inherit-skills",
  "thinking",
  "subagent_agents",
  "subagent_profile_sources",
  "subagent_hosts",
  "auto-exit",
  "interactive",
  "background",
  "system-prompt",
  "disable-default-append-system",
  "session-mode",
  "cwd",
  "cli",
  "disable-model-invocation",
  "model-chain",
]);

const THINKING_VALUES = new Set([
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
]);
const SYSTEM_PROMPT_VALUES = new Set(["append", "replace", "task"]);
const SESSION_MODE_VALUES = new Set(["standalone", "lineage-only", "fork"]);
const CLI_VALUES = new Set(["pi", "claude", "agy"]);
const SPAWNING_TOOL_VALUES = new Set<string>(SPAWNING_TOOLS);

function hasOwn(record: AgentFrontmatter, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key);
}

function diagnostic(filePath: string, field: string | undefined, message: string): AgentDiagnostic {
  return { filePath, ...(field ? { field } : {}), message };
}

function effectiveFallbackName(filePath: string): string {
  return basename(filePath, ".md").trim();
}

function invalidAgentNameReason(name: string): string | null {
  if (!name) return "must not be empty";
  if (/[\x00-\x1f\x7f,/\\]/.test(name) || name === "." || name === "..") {
    return "must not contain commas, path separators, or control characters, or equal '.' or '..'";
  }
  return null;
}

function validateAgentName(
  value: unknown,
  fallbackName: string,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): string {
  if (value !== undefined && typeof value !== "string") {
    diagnostics.push(diagnostic(filePath, "name", "must be a string when provided"));
    return fallbackName;
  }

  const name = (typeof value === "string" ? value : fallbackName).trim();
  const reason = invalidAgentNameReason(name);
  if (reason) diagnostics.push(diagnostic(filePath, "name", reason));
  return name || fallbackName;
}

/**
 * Recover a safely parsed explicit name from the valid YAML prefix of otherwise
 * malformed frontmatter. This lets an invalid project override tombstone the
 * intended global definition even when a later field breaks YAML parsing.
 */
function recoverMalformedName(content: string): string | null {
  const lines = content.split(/\r?\n/);
  if (lines[0] !== "---") return null;
  const closingIndex = lines.findIndex((line, index) => index > 0 && line === "---");
  const frontmatterLines = lines.slice(1, closingIndex === -1 ? undefined : closingIndex);
  // Prefix parsing can recover a name before a later syntax error, but a
  // duplicate declaration makes that identity ambiguous because the full YAML
  // document is invalid. This conservative text check does not parse a value;
  // all recovered values still come from Pi's YAML parser below.
  const possibleNameDeclarations = frontmatterLines.filter((line) =>
    /^\s*(?:name|["']name["'])\s*:/.test(line)
  ).length;
  if (possibleNameDeclarations !== 1) return null;

  const candidates = new Set<string>();
  const collectCandidate = (fragment: readonly string[]) => {
    try {
      const yaml = `---\n${fragment.join("\n")}\n---\nplaceholder`;
      const parsed = parseFrontmatter<AgentFrontmatter>(yaml).frontmatter;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !hasOwn(parsed, "name")) {
        return;
      }
      if (typeof parsed.name !== "string") return;
      const name = parsed.name.trim();
      if (!invalidAgentNameReason(name)) candidates.add(name);
    } catch {
      // Another valid fragment may still expose a complete YAML name.
    }
  };

  // Whole prefixes recover ordinary and multiline names before a later syntax
  // error. Individual lines expose additional simple/tagged duplicate names
  // that make the full invalid document's intended identity ambiguous.
  for (let end = 1; end <= frontmatterLines.length; end++) {
    collectCandidate(frontmatterLines.slice(0, end));
  }
  for (const line of frontmatterLines) collectCandidate([line]);

  return candidates.size === 1 ? [...candidates][0] : null;
}

function optionalString(
  frontmatter: AgentFrontmatter,
  field: string,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): string | undefined {
  const value = frontmatter[field];
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    diagnostics.push(diagnostic(filePath, field, "must be a string"));
    return undefined;
  }
  const normalized = value.trim();
  if (!normalized) {
    diagnostics.push(diagnostic(filePath, field, "must not be empty when provided"));
    return undefined;
  }
  return normalized;
}

function optionalBoolean(
  frontmatter: AgentFrontmatter,
  field: string,
  filePath: string,
  diagnostics: AgentDiagnostic[],
  diagnosticField = field,
): boolean | undefined {
  const value = frontmatter[field];
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") {
    diagnostics.push(diagnostic(filePath, diagnosticField, "must be a YAML boolean (true or false)"));
    return undefined;
  }
  return value;
}

function optionalEnum<T extends string>(
  frontmatter: AgentFrontmatter,
  field: string,
  values: ReadonlySet<string>,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): T | undefined {
  const value = frontmatter[field];
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !values.has(value)) {
    diagnostics.push(
      diagnostic(filePath, field, `must be one of: ${[...values].join(", ")}`),
    );
    return undefined;
  }
  return value as T;
}

function stringList(
  frontmatter: AgentFrontmatter,
  field: string,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): string[] {
  const value = frontmatter[field];
  if (value === undefined || value === null) {
    if (value === null) {
      diagnostics.push(diagnostic(filePath, field, "must be a string or an array of strings"));
    }
    return [];
  }

  let raw: string[];
  if (typeof value === "string") {
    raw = value.split(",");
  } else if (Array.isArray(value)) {
    if (!value.every((entry) => typeof entry === "string")) {
      diagnostics.push(diagnostic(filePath, field, "array entries must all be strings"));
      return [];
    }
    raw = value as string[];
  } else {
    diagnostics.push(diagnostic(filePath, field, "must be a comma-delimited string or an array of strings"));
    return [];
  }

  if (raw.some((entry) => entry.includes(","))) {
    diagnostics.push(
      diagnostic(filePath, field, "YAML array entries must not contain commas"),
    );
    return [];
  }

  return [...new Set(raw.map((entry) => entry.trim()).filter(Boolean))];
}

const MCP_SERVER_NAME = /^[A-Za-z0-9_-]+$/;

/**
 * Parses `mcp-servers` into ordered names plus the names marked
 * `required: true`. Plain names, comma-delimited entries, and mappings without
 * `required` are optional. Same-name entries with the same required-ness
 * collapse into the first occurrence; conflicting required-ness is invalid.
 */
function mcpServerList(
  frontmatter: AgentFrontmatter,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): { names: string[]; required: string[] } {
  const field = "mcp-servers";
  const value = frontmatter[field];
  const empty = { names: [], required: [] };
  if (value === undefined) return empty;
  if (value === null) {
    diagnostics.push(diagnostic(
      filePath,
      field,
      "must be a comma-delimited string or an array of server names or { name, required } mappings",
    ));
    return empty;
  }

  const entries: Array<{ name: string; required: boolean }> = [];
  if (typeof value === "string") {
    for (const raw of value.split(",")) {
      const name = raw.trim();
      if (name) entries.push({ name, required: false });
    }
  } else if (Array.isArray(value)) {
    let valid = true;
    for (const [index, entry] of value.entries()) {
      if (typeof entry === "string") {
        if (entry.includes(",")) {
          diagnostics.push(diagnostic(filePath, field, "YAML array entries must not contain commas"));
          valid = false;
          continue;
        }
        const name = entry.trim();
        if (name) entries.push({ name, required: false });
        continue;
      }
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        diagnostics.push(diagnostic(
          filePath,
          field,
          `entry ${index} must be a server name or a { name, required } mapping`,
        ));
        valid = false;
        continue;
      }
      const record = entry as AgentFrontmatter;
      let entryValid = true;
      for (const key of Object.keys(record)) {
        if (key === "name" || key === "required") continue;
        diagnostics.push(diagnostic(
          filePath,
          field,
          `entry ${index} has unsupported key "${key}"; supported keys: name, required`,
        ));
        entryValid = false;
      }
      const name = typeof record.name === "string" ? record.name.trim() : "";
      if (!name) {
        diagnostics.push(diagnostic(filePath, field, `entry ${index} must have a non-empty string name`));
        entryValid = false;
      }
      if (hasOwn(record, "required") && typeof record.required !== "boolean") {
        diagnostics.push(diagnostic(
          filePath,
          field,
          `entry ${index} required must be a YAML boolean (true or false)`,
        ));
        entryValid = false;
      }
      if (!entryValid) {
        valid = false;
        continue;
      }
      entries.push({ name, required: record.required === true });
    }
    if (!valid) return empty;
  } else {
    diagnostics.push(diagnostic(
      filePath,
      field,
      "must be a comma-delimited string or an array of server names or { name, required } mappings",
    ));
    return empty;
  }

  const requiredByName = new Map<string, boolean>();
  let valid = true;
  for (const { name, required } of entries) {
    if (!MCP_SERVER_NAME.test(name)) {
      diagnostics.push(diagnostic(
        filePath,
        field,
        `entry "${name}" must contain only letters, digits, '_' and '-'`,
      ));
      valid = false;
      continue;
    }
    const prior = requiredByName.get(name);
    if (prior === undefined) {
      requiredByName.set(name, required);
    } else if (prior !== required) {
      diagnostics.push(diagnostic(
        filePath,
        field,
        `server "${name}" is listed with conflicting required values`,
      ));
      valid = false;
    }
  }
  if (!valid) return empty;
  const names = [...requiredByName.keys()];
  return { names, required: names.filter((name) => requiredByName.get(name)) };
}

function builtinToolList(
  frontmatter: AgentFrontmatter,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): string[] {
  const tools = stringList(frontmatter, "builtin-tools", filePath, diagnostics);
  for (const tool of tools) {
    if (BUILTIN_TOOL_VALUES.has(tool)) continue;
    diagnostics.push(
      diagnostic(
        filePath,
        "builtin-tools",
        SPAWNING_TOOL_VALUES.has(tool)
          ? `entry "${tool}" is not a Pi built-in; use subagent_agents for nested spawning`
          : `entry "${tool}" must be one of: ${[...BUILTIN_TOOL_VALUES].join(", ")}`,
      ),
    );
  }
  return tools;
}

function extensionSelectorsValue(
  value: unknown,
  fieldName: string,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): AgentExtensionSelector[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    diagnostics.push(diagnostic(filePath, fieldName, "must be a YAML array of mappings"));
    return [];
  }

  const selectors: AgentExtensionSelector[] = [];
  const seenPackages = new Set<string>();
  for (const [index, entry] of value.entries()) {
    const field = `${fieldName}[${index}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      diagnostics.push(diagnostic(filePath, field, "must be a mapping"));
      continue;
    }

    const record = entry as AgentFrontmatter;
    let valid = true;
    for (const key of Object.keys(record)) {
      if (key === "package" || key === "paths") continue;
      diagnostics.push(diagnostic(filePath, `${field}.${key}`, "is not a supported extension field"));
      valid = false;
    }

    let packageSource: string | undefined;
    if (typeof record.package !== "string") {
      diagnostics.push(diagnostic(filePath, `${field}.package`, "must be a non-empty string"));
      valid = false;
    } else {
      packageSource = record.package;
      if (!packageSource.trim()) {
        diagnostics.push(diagnostic(filePath, `${field}.package`, "must be a non-empty string"));
        valid = false;
      } else if (seenPackages.has(packageSource)) {
        diagnostics.push(diagnostic(filePath, `${field}.package`, `duplicates package "${packageSource}"`));
        valid = false;
      } else {
        seenPackages.add(packageSource);
      }
    }

    let paths: string[] | undefined;
    if (hasOwn(record, "paths")) {
      if (!Array.isArray(record.paths)) {
        diagnostics.push(diagnostic(filePath, `${field}.paths`, "must be a non-empty YAML array of strings"));
        valid = false;
      } else if (record.paths.length === 0) {
        diagnostics.push(diagnostic(filePath, `${field}.paths`, "must not be empty when provided"));
        valid = false;
      } else {
        paths = [];
        const seenPaths = new Set<string>();
        for (const [pathIndex, rawPath] of record.paths.entries()) {
          const pathField = `${field}.paths[${pathIndex}]`;
          if (typeof rawPath !== "string" || !rawPath.trim()) {
            diagnostics.push(diagnostic(filePath, pathField, "must be a non-empty string"));
            valid = false;
            continue;
          }
          const selector = rawPath;
          if (seenPaths.has(selector)) {
            diagnostics.push(diagnostic(filePath, pathField, `duplicates selector "${selector}"`));
            valid = false;
            continue;
          }
          seenPaths.add(selector);
          if (isAbsolute(selector) || win32.isAbsolute(selector) || /^[A-Za-z]:/.test(selector)) {
            diagnostics.push(diagnostic(filePath, pathField, "must be package-relative"));
            valid = false;
            continue;
          }
          if (selector.split(/[\\/]+/).some((segment) => segment === "." || segment === "..")) {
            diagnostics.push(diagnostic(filePath, pathField, "must not contain '.' or '..' path segments"));
            valid = false;
            continue;
          }
          paths.push(selector);
        }
      }
    }

    if (valid && packageSource) selectors.push({ package: packageSource, ...(paths ? { paths } : {}) });
  }
  return selectors;
}

function extensionSelectors(
  frontmatter: AgentFrontmatter,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): AgentExtensionSelector[] {
  return extensionSelectorsValue(frontmatter.extensions, "extensions", filePath, diagnostics);
}

function modelChainTargets(
  frontmatter: AgentFrontmatter,
  filePath: string,
  diagnostics: AgentDiagnostic[],
): ParsedAgentModelChainTarget[] | undefined {
  if (!hasOwn(frontmatter, "model-chain")) return undefined;
  const value = frontmatter["model-chain"];
  if (!Array.isArray(value)) {
    diagnostics.push(diagnostic(filePath, "model-chain", "must be a YAML array containing at least two target mappings"));
    return [];
  }
  if (value.length < 2) {
    diagnostics.push(diagnostic(filePath, "model-chain", "must contain at least two targets"));
  }

  const targets: ParsedAgentModelChainTarget[] = [];
  for (const [index, entry] of value.entries()) {
    const field = `model-chain[${index}]`;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      diagnostics.push(diagnostic(filePath, field, "must be a mapping"));
      continue;
    }
    const record = entry as AgentFrontmatter;
    const cli = record.cli;
    if (cli !== "agy" && cli !== "pi") {
      diagnostics.push(diagnostic(
        filePath,
        `${field}.cli`,
        cli === "claude" ? "does not support Claude targets; must be one of: agy, pi" : "must be one of: agy, pi",
      ));
    }
    const allowed = cli === "pi"
      ? new Set(["cli", "model", "thinking", "extensions", "session-mode", "system-prompt", "disable-default-append-system"])
      : new Set(["cli", "model", "thinking"]);
    for (const key of Object.keys(record)) {
      if (!allowed.has(key)) {
        diagnostics.push(diagnostic(filePath, `${field}.${key}`, `cannot be used with cli: ${cli === "pi" ? "pi" : "agy"}`));
      }
    }
    const model = optionalString(record, "model", filePath, diagnostics);
    if (!hasOwn(record, "model")) diagnostics.push(diagnostic(filePath, `${field}.model`, "is required and must be a non-empty string"));
    // Re-home generic helper diagnostics under the indexed target field.
    for (let i = diagnostics.length - 1; i >= 0; i--) {
      const entryDiagnostic = diagnostics[i];
      if (entryDiagnostic.filePath === filePath && entryDiagnostic.field === "model") {
        entryDiagnostic.field = `${field}.model`;
        break;
      }
    }
    const beforeThinking = diagnostics.length;
    const thinking = optionalEnum<ParsedAgentModelChainTarget["thinking"]>(record, "thinking", THINKING_VALUES, filePath, diagnostics);
    if (diagnostics.length > beforeThinking && diagnostics[diagnostics.length - 1].field === "thinking") {
      diagnostics[diagnostics.length - 1].field = `${field}.thinking`;
    }
    const extensions = cli === "pi"
      ? extensionSelectorsValue(record.extensions, `${field}.extensions`, filePath, diagnostics)
      : [];
    if (cli === "pi" && Array.isArray(record.extensions) && record.extensions.length === 0) {
      diagnostics.push(diagnostic(filePath, `${field}.extensions`, "must not be empty when provided"));
    }
    let sessionMode: SubagentSessionMode | undefined;
    let systemPromptMode: SystemPromptMode | undefined;
    let disableDefaultAppendSystem: boolean | undefined;
    if (cli === "pi") {
      disableDefaultAppendSystem = optionalBoolean(
        record, "disable-default-append-system", filePath, diagnostics, `${field}.disable-default-append-system`,
      );
      const beforeSession = diagnostics.length;
      sessionMode = optionalEnum(record, "session-mode", SESSION_MODE_VALUES, filePath, diagnostics);
      if (diagnostics.length > beforeSession && diagnostics[diagnostics.length - 1].field === "session-mode") {
        diagnostics[diagnostics.length - 1].field = `${field}.session-mode`;
      }
      const beforePrompt = diagnostics.length;
      systemPromptMode = optionalEnum(record, "system-prompt", SYSTEM_PROMPT_VALUES, filePath, diagnostics);
      if (diagnostics.length > beforePrompt && diagnostics[diagnostics.length - 1].field === "system-prompt") {
        diagnostics[diagnostics.length - 1].field = `${field}.system-prompt`;
      }
    }
    if ((cli === "agy" || cli === "pi") && model) {
      targets.push({
        cli, model, extensions,
        ...(thinking ? { thinking } : {}),
        ...(sessionMode ? { sessionMode } : {}),
        ...(systemPromptMode ? { systemPromptMode } : {}),
        ...(disableDefaultAppendSystem !== undefined ? { disableDefaultAppendSystem } : {}),
      });
    }
  }
  return targets;
}

export function parseAgentDefinition(
  content: string,
  filePath: string,
  source: AgentSource,
): {
  agent: ParsedAgentDefinition | null;
  diagnostics: AgentDiagnostic[];
  effectiveName: string;
  identityUncertain: boolean;
} {
  const diagnostics: AgentDiagnostic[] = [];
  const fallbackName = effectiveFallbackName(filePath);
  const hasDelimitedFrontmatter =
    /^---\r?\n(?:---(?:\r?\n|$)|[\s\S]*?\r?\n---(?:\r?\n|$))/.test(content);
  if (!hasDelimitedFrontmatter) {
    diagnostics.push(
      diagnostic(
        filePath,
        "frontmatter",
        "must begin with YAML frontmatter closed by a second '---' line",
      ),
    );
    const recoveredName = recoverMalformedName(content);
    return {
      agent: null,
      diagnostics,
      effectiveName: recoveredName ?? fallbackName,
      identityUncertain: recoveredName === null,
    };
  }

  let parsed: { frontmatter: AgentFrontmatter; body: string };
  try {
    parsed = parseFrontmatter<AgentFrontmatter>(content);
  } catch (error: any) {
    diagnostics.push(
      diagnostic(filePath, "frontmatter", `invalid YAML: ${error?.message ?? String(error)}`),
    );
    const recoveredName = recoverMalformedName(content);
    return {
      agent: null,
      diagnostics,
      effectiveName: recoveredName ?? fallbackName,
      identityUncertain: recoveredName === null,
    };
  }

  const { frontmatter, body } = parsed;
  if (!frontmatter || typeof frontmatter !== "object" || Array.isArray(frontmatter)) {
    diagnostics.push(
      diagnostic(filePath, "frontmatter", "must be a YAML mapping of supported fields"),
    );
    return {
      agent: null,
      diagnostics,
      effectiveName: fallbackName,
      identityUncertain: true,
    };
  }
  for (const key of Object.keys(frontmatter)) {
    if (key === "tools") {
      diagnostics.push(
        diagnostic(
          filePath,
          key,
          "has been removed; use builtin-tools for Pi built-ins and extensions for package extension capabilities",
        ),
      );
    } else if (!SUPPORTED_FIELDS.has(key)) {
      diagnostics.push(diagnostic(filePath, key, "is not a supported agent-definition field"));
    }
  }
  if (hasOwn(frontmatter, "skill") && hasOwn(frontmatter, "skills")) {
    diagnostics.push(
      diagnostic(filePath, "skill/skills", "aliases cannot be used together; choose exactly one"),
    );
  }

  const explicitNameInvalid = hasOwn(frontmatter, "name") && (
    typeof frontmatter.name !== "string" ||
    invalidAgentNameReason(
      typeof frontmatter.name === "string" ? frontmatter.name.trim() : "",
    ) !== null
  );
  const name = validateAgentName(frontmatter.name, fallbackName, filePath, diagnostics);
  const normalizedBody = body.trim();
  if (!normalizedBody) {
    diagnostics.push(diagnostic(filePath, "body", "must contain a non-empty Markdown prompt"));
  }
  const skillsField = hasOwn(frontmatter, "skill") ? "skill" : "skills";
  const builtinTools = builtinToolList(frontmatter, filePath, diagnostics);
  const { names: mcpServers, required: requiredMcpServers } = mcpServerList(
    frontmatter,
    filePath,
    diagnostics,
  );
  const extensions = extensionSelectors(frontmatter, filePath, diagnostics);
  const modelChain = modelChainTargets(frontmatter, filePath, diagnostics);
  const skills = stringList(frontmatter, skillsField, filePath, diagnostics);
  const subagentAgents = stringList(frontmatter, "subagent_agents", filePath, diagnostics);
  for (const target of subagentAgents) {
    const reason = invalidAgentNameReason(target);
    if (reason) {
      diagnostics.push(
        diagnostic(filePath, "subagent_agents", `entry "${target}" ${reason}`),
      );
    }
  }
  const cli = optionalEnum<AgentCli>(frontmatter, "cli", CLI_VALUES, filePath, diagnostics);
  const powers = {
    subagent_profile_sources: [] as string[],
    subagent_hosts: [] as string[],
  };
  for (const field of Object.keys(powers) as (keyof typeof powers)[]) {
    if (!hasOwn(frontmatter, field)) continue;
    const values = frontmatter[field];
    if (modelChain || (cli && cli !== "pi") || !subagentAgents.length ||
        !Array.isArray(values) || !values.every(field === "subagent_hosts" ? isAlias : isProjectPath) ||
        new Set(values).size !== values.length) {
      diagnostics.push(diagnostic(filePath, field,
        "requires a flat Pi profile, non-empty subagent_agents and a list of distinct exact grants"));
    } else {
      powers[field] = values;
    }
  }
  if (modelChain !== undefined) {
    for (const field of [
      "cli", "model", "thinking", "extensions", "mcp-servers", "skill", "skills", "inherit-skills", "subagent_agents",
      "session-mode", "system-prompt", "disable-default-append-system", "auto-exit", "interactive",
    ] as const) {
      if (hasOwn(frontmatter, field)) {
        diagnostics.push(diagnostic(filePath, field, `cannot be used with model-chain; move target-local settings into each target`));
      }
    }
    const chainBuiltins = new Set(["read", "grep", "find", "ls"]);
    for (const tool of builtinTools) {
      if (!chainBuiltins.has(tool)) {
        diagnostics.push(diagnostic(
          filePath,
          "builtin-tools",
          `entry "${tool}" cannot be used with model-chain; supported shared tools: read, grep, find, ls`,
        ));
      }
    }
  }
  if (cli === "claude") {
    for (const field of ["builtin-tools", "mcp-servers", "extensions", "inherit-skills", "disable-default-append-system"] as const) {
      if (hasOwn(frontmatter, field)) {
        diagnostics.push(
          diagnostic(filePath, field, `cannot be used with cli: claude; ${field} is Pi-only`),
        );
      }
    }
  }
  if (cli === "agy") {
    for (const field of [
      "extensions",
      "mcp-servers",
      "skill",
      "skills",
      "inherit-skills",
      "subagent_agents",
      "system-prompt",
      "disable-default-append-system",
      "session-mode",
      "auto-exit",
      "interactive",
    ] as const) {
      if (hasOwn(frontmatter, field)) {
        diagnostics.push(
          diagnostic(filePath, field, `cannot be used with cli: agy; ${field} has no supported AGY mapping`),
        );
      }
    }
    for (const tool of builtinTools) {
      try {
        translateAgyTools([tool]);
      } catch {
        diagnostics.push(
          diagnostic(
            filePath,
            "builtin-tools",
            `entry "${tool}" cannot be used with cli: agy; supported tools: read, grep, find, ls`,
          ),
        );
      }
    }
  }

  const inheritSkills = optionalBoolean(frontmatter, "inherit-skills", filePath, diagnostics);
  const background = optionalBoolean(frontmatter, "background", filePath, diagnostics);
  const disableDefaultAppendSystem = optionalBoolean(frontmatter, "disable-default-append-system", filePath, diagnostics);
  const agent: ParsedAgentDefinition = {
    name,
    description: optionalString(frontmatter, "description", filePath, diagnostics),
    model: optionalString(frontmatter, "model", filePath, diagnostics),
    builtinTools,
    mcpServers,
    requiredMcpServers,
    extensions,
    skills,
    ...(inheritSkills !== undefined ? { inheritSkills } : {}),
    thinking: optionalEnum(frontmatter, "thinking", THINKING_VALUES, filePath, diagnostics),
    subagentAgents,
    ...(powers.subagent_profile_sources.length ? { subagentProfileSources: powers.subagent_profile_sources } : {}),
    ...(powers.subagent_hosts.length ? { subagentHosts: powers.subagent_hosts } : {}),
    autoExit: optionalBoolean(frontmatter, "auto-exit", filePath, diagnostics),
    interactive: optionalBoolean(frontmatter, "interactive", filePath, diagnostics),
    ...(background !== undefined ? { background } : {}),
    ...(disableDefaultAppendSystem !== undefined ? { disableDefaultAppendSystem } : {}),
    systemPromptMode: optionalEnum(
      frontmatter,
      "system-prompt",
      SYSTEM_PROMPT_VALUES,
      filePath,
      diagnostics,
    ),
    sessionMode: optionalEnum(
      frontmatter,
      "session-mode",
      SESSION_MODE_VALUES,
      filePath,
      diagnostics,
    ),
    cwd: optionalString(frontmatter, "cwd", filePath, diagnostics),
    cli,
    body: normalizedBody || undefined,
    disableModelInvocation:
      optionalBoolean(frontmatter, "disable-model-invocation", filePath, diagnostics) ?? false,
    ...(modelChain !== undefined ? { modelChain } : {}),
    source,
    filePath,
  };

  return {
    agent: diagnostics.length === 0 ? agent : null,
    diagnostics,
    effectiveName: name,
    identityUncertain: explicitNameInvalid,
  };
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function isAgentFile(entry: Dirent): boolean {
  return entry.name.endsWith(".md") && (entry.isFile() || entry.isSymbolicLink());
}

function loadAgentsFromDir(dir: string, source: AgentSource): DirectoryLoadResult {
  const agents = new Map<string, ParsedAgentDefinition>();
  const diagnostics: AgentDiagnostic[] = [];
  const invalidNames = new Set<string>();
  const uncertainIdentityFiles: string[] = [];

  if (!existsSync(dir)) return { agents: [], diagnostics, invalidNames, uncertainIdentityFiles };

  let entries: Dirent[];
  try {
    entries = readdirSync(dir, { withFileTypes: true }).filter(isAgentFile);
  } catch (error: any) {
    diagnostics.push(
      diagnostic(dir, undefined, `cannot read agent directory: ${error?.message ?? String(error)}`),
    );
    uncertainIdentityFiles.push(dir);
    return { agents: [], diagnostics, invalidNames, uncertainIdentityFiles };
  }

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const filePath = join(dir, entry.name);
    let content: string;
    try {
      content = readFileSync(filePath, "utf8");
    } catch (error: any) {
      const fallbackName = effectiveFallbackName(filePath);
      invalidNames.add(fallbackName);
      uncertainIdentityFiles.push(filePath);
      diagnostics.push(
        diagnostic(filePath, undefined, `cannot read agent definition: ${error?.message ?? String(error)}`),
      );
      continue;
    }

    const parsed = parseAgentDefinition(content, filePath, source);
    diagnostics.push(...parsed.diagnostics);
    if (!parsed.agent) {
      agents.delete(parsed.effectiveName);
      invalidNames.add(parsed.effectiveName);
      if (parsed.identityUncertain) uncertainIdentityFiles.push(filePath);
      continue;
    }

    if (agents.has(parsed.agent.name) || invalidNames.has(parsed.agent.name)) {
      agents.delete(parsed.agent.name);
      invalidNames.add(parsed.agent.name);
      diagnostics.push(
        diagnostic(
          filePath,
          "name",
          `duplicates another ${source} definition named "${parsed.agent.name}"; all duplicates are excluded`,
        ),
      );
      continue;
    }
    agents.set(parsed.agent.name, parsed.agent);
  }

  return { agents: [...agents.values()], diagnostics, invalidNames, uncertainIdentityFiles };
}

export function findNearestProjectAgentsDir(cwd: string): string | null {
  let current = cwd;
  while (true) {
    const candidate = join(current, CONFIG_DIR_NAME, "agents");
    if (isDirectory(candidate)) return candidate;
    const parent = dirname(current);
    if (parent === current) return null;
    current = parent;
  }
}

/**
 * Subagent-only capability registry beside an agents directory. It uses Pi's
 * project layout (`settings.json`, `mcp.json`, `skills/`) so stock `pi install
 * -l`, `pi mcp add -l`, and `pi config --local` run from the agents directory
 * manage it, while the parent session never reads it.
 */
export function capabilityRegistryDir(agentsDir: string): string {
  return join(agentsDir, CONFIG_DIR_NAME);
}

type RegistryKind = "project" | "global";

/** Ordered registries a profile consults before ambient sources (first hit wins). */
type ProfileRegistries<T> = { project: T | null; global: T };

function registriesFor<T>(agent: Pick<ParsedAgentDefinition, "source">, registries: ProfileRegistries<T>): T[] {
  return agent.source === "project" && registries.project
    ? [registries.project, registries.global]
    : [registries.global];
}

function registryLabel(kind: RegistryKind): string {
  return `${kind} subagent registry`;
}

type PackageScope = "user" | "project";
type SettingsScope = "global" | "project";

type ResolvedPackage = {
  manager: DefaultPackageManager;
  resources: ResolvedResource[];
};

type PackageCatalog = {
  /** Set for subagent registries; their packages use Pi's project scope rooted at the agents dir. */
  registryLabel?: string;
  cwd: string;
  agentDir: string;
  globalPackages: PackageSource[];
  projectPackages: PackageSource[];
  settingsErrors: Partial<Record<SettingsScope, string>>;
  invalidPackages: Record<SettingsScope, Map<string, string>>;
  identityManager: DefaultPackageManager;
  cache: Map<string, Promise<ResolvedPackage>>;
};

class ReadOnlyPackageSettingsStorage {
  private readonly content: Record<SettingsScope, string>;

  constructor(globalPackages: PackageSource[], projectPackages: PackageSource[]) {
    this.content = {
      global: JSON.stringify({ packages: globalPackages }),
      project: JSON.stringify({ packages: projectPackages }),
    };
  }

  /** Serve exact settings snapshots (for example `packages` plus `skills`) without allowing writes. */
  static fromSettings(
    globalSettings: Record<string, unknown>,
    projectSettings: Record<string, unknown>,
  ): ReadOnlyPackageSettingsStorage {
    const storage = new ReadOnlyPackageSettingsStorage([], []);
    storage.content.global = JSON.stringify(globalSettings);
    storage.content.project = JSON.stringify(projectSettings);
    return storage;
  }

  withLock(
    scope: SettingsScope,
    fn: (current: string | undefined) => string | undefined,
  ): void {
    const replacement = fn(this.content[scope]);
    if (replacement !== undefined) {
      throw new Error("Package resolution attempted to write read-only settings");
    }
  }
}

function packageSource(entry: PackageSource): string {
  return typeof entry === "string" ? entry : entry.source;
}

function appendSettingsError(
  errors: Partial<Record<SettingsScope, string>>,
  scope: SettingsScope,
  message: string,
): void {
  errors[scope] = errors[scope] ? `${errors[scope]}; ${message}` : message;
}

function validateConfiguredPackages(
  value: unknown,
  scope: SettingsScope,
  settingsErrors: Partial<Record<SettingsScope, string>>,
  invalidPackages: Map<string, string>,
): PackageSource[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    appendSettingsError(settingsErrors, scope, "packages must be an array");
    return [];
  }

  const packages: PackageSource[] = [];
  for (const [index, entry] of value.entries()) {
    if (typeof entry === "string") {
      if (!entry.trim()) {
        invalidPackages.set(entry, `packages[${index}] must be a non-empty string`);
      } else {
        packages.push(entry);
      }
      continue;
    }
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      appendSettingsError(
        settingsErrors,
        scope,
        `packages[${index}] must be a string or package mapping`,
      );
      continue;
    }

    const record = entry as Record<string, unknown>;
    if (typeof record.source !== "string" || !record.source.trim()) {
      appendSettingsError(
        settingsErrors,
        scope,
        `packages[${index}].source must be a non-empty string`,
      );
      continue;
    }

    const reasons: string[] = [];
    const supportedKeys = new Set([
      "source",
      "autoload",
      "extensions",
      "skills",
      "prompts",
      "themes",
    ]);
    for (const key of Object.keys(record)) {
      if (!supportedKeys.has(key)) reasons.push(`unsupported field "${key}"`);
    }
    if (record.autoload !== undefined && typeof record.autoload !== "boolean") {
      reasons.push("autoload must be a boolean");
    }
    for (const resourceType of ["extensions", "skills", "prompts", "themes"] as const) {
      const resourceFilter = record[resourceType];
      if (
        resourceFilter !== undefined &&
        (!Array.isArray(resourceFilter) ||
          !resourceFilter.every((filter) => typeof filter === "string"))
      ) {
        reasons.push(`${resourceType} must be an array of strings`);
      }
    }
    if (reasons.length > 0) {
      invalidPackages.set(
        record.source,
        `packages[${index}] is invalid: ${reasons.join("; ")}`,
      );
      continue;
    }
    packages.push(entry as PackageSource);
  }
  return packages;
}

function loadPackageCatalog(
  options: DiscoverAgentDefinitionsOptions,
  projectAgentsDir: string | null,
): PackageCatalog {
  const agentDir = options.agentDir ?? getAgentDir();
  const settingsCwd = projectAgentsDir ? dirname(dirname(projectAgentsDir)) : options.cwd;
  const settingsManager = SettingsManager.create(settingsCwd, agentDir, {
    projectTrusted: options.projectTrusted,
  });
  const settingsErrors: Partial<Record<SettingsScope, string>> = {};
  for (const entry of settingsManager.drainErrors()) {
    appendSettingsError(
      settingsErrors,
      entry.scope,
      entry.error?.message ?? String(entry.error),
    );
  }

  const invalidPackages = {
    global: new Map<string, string>(),
    project: new Map<string, string>(),
  };
  const globalSettings = settingsManager.getGlobalSettings() as { packages?: unknown };
  const projectSettings = settingsManager.getProjectSettings() as { packages?: unknown };
  const globalPackages = validateConfiguredPackages(
    globalSettings.packages,
    "global",
    settingsErrors,
    invalidPackages.global,
  );
  const projectPackages = options.projectTrusted
    ? validateConfiguredPackages(
        projectSettings.packages,
        "project",
        settingsErrors,
        invalidPackages.project,
      )
    : [];

  const identitySettingsManager = SettingsManager.fromStorage(
    new ReadOnlyPackageSettingsStorage([], []),
    { projectTrusted: options.projectTrusted },
  );
  const identityManager = new DefaultPackageManager({
    cwd: settingsCwd,
    agentDir,
    settingsManager: identitySettingsManager,
  });

  return {
    cwd: settingsCwd,
    agentDir,
    globalPackages,
    projectPackages,
    settingsErrors,
    invalidPackages,
    identityManager,
    cache: new Map(),
  };
}

/**
 * Load one registry's packages as Pi project-scope packages rooted at the
 * agents directory, so `pi install -l` install paths and relative local
 * sources resolve exactly as Pi would there. The registry is read-only and
 * has no global delta bases.
 */
function loadRegistryPackageCatalog(agentsDir: string, kind: RegistryKind, agentDir: string): PackageCatalog {
  const settingsManager = SettingsManager.create(agentsDir, agentDir, { projectTrusted: true });
  const settingsErrors: Partial<Record<SettingsScope, string>> = {};
  for (const entry of settingsManager.drainErrors()) {
    if (entry.scope !== "project") continue;
    appendSettingsError(settingsErrors, "project", entry.error?.message ?? String(entry.error));
  }
  const invalidPackages = {
    global: new Map<string, string>(),
    project: new Map<string, string>(),
  };
  const registrySettings = settingsManager.getProjectSettings() as { packages?: unknown };
  const projectPackages = validateConfiguredPackages(
    registrySettings.packages,
    "project",
    settingsErrors,
    invalidPackages.project,
  );
  const identityManager = new DefaultPackageManager({
    cwd: agentsDir,
    agentDir,
    settingsManager: SettingsManager.fromStorage(
      new ReadOnlyPackageSettingsStorage([], []),
      { projectTrusted: true },
    ),
  });
  return {
    registryLabel: registryLabel(kind),
    cwd: agentsDir,
    agentDir,
    globalPackages: [],
    projectPackages,
    settingsErrors,
    invalidPackages,
    identityManager,
    cache: new Map(),
  };
}

function findExactPackage(
  entries: readonly PackageSource[],
  source: string,
): PackageSource | undefined {
  return entries.find((entry) => packageSource(entry) === source);
}

type PiPackageIdentityReader = {
  getPackageIdentity(source: string, scope: PackageScope): string;
};

function piPackageIdentity(
  manager: DefaultPackageManager,
  source: string,
  scope: PackageScope,
): string | null {
  // Pi does not export its package parser or identity method, but its delta
  // semantics depend on that exact implementation. Keep this compatibility
  // seam fail-closed rather than approximating protocol and platform paths.
  const reader = manager as unknown as Partial<PiPackageIdentityReader>;
  if (typeof reader.getPackageIdentity !== "function") return null;
  try {
    const identity = reader.getPackageIdentity.call(manager, source, scope);
    return typeof identity === "string" && identity.length > 0 ? identity : null;
  } catch {
    return null;
  }
}

function matchingGlobalDeltaBases(
  catalog: PackageCatalog,
  projectSource: string,
): PackageSource[] {
  const projectIdentity = piPackageIdentity(
    catalog.identityManager,
    projectSource,
    "project",
  );
  if (projectIdentity === null) return [];

  return catalog.globalPackages.filter((entry) =>
    piPackageIdentity(
      catalog.identityManager,
      packageSource(entry),
      "user",
    ) === projectIdentity
  );
}

function resolveConfiguredPackage(
  catalog: PackageCatalog,
  entry: PackageSource,
  scope: PackageScope,
): Promise<ResolvedPackage> {
  const source = packageSource(entry);
  const cacheKey = `${scope}\u0000${source}`;
  const cached = catalog.cache.get(cacheKey);
  if (cached) return cached;

  const resolution = (async () => {
    const needsGlobalDeltaBase =
      scope === "project" && typeof entry === "object" && entry.autoload === false;
    const deltaBases = needsGlobalDeltaBase
      ? matchingGlobalDeltaBases(catalog, source)
      : [];
    const inheritedSources = new Set(deltaBases.map(packageSource));
    const storage = new ReadOnlyPackageSettingsStorage(
      scope === "user" ? [entry] : deltaBases,
      scope === "project" ? [entry] : [],
    );
    const settingsManager = SettingsManager.fromStorage(storage, {
      projectTrusted: scope === "project",
    });
    const manager = new DefaultPackageManager({
      cwd: catalog.cwd,
      agentDir: catalog.agentDir,
      settingsManager,
    });
    const resolved = await manager.resolve(async () => "skip");
    return {
      manager,
      resources: resolved.extensions.filter((resource) =>
        resource.metadata.origin === "package" && (
          (resource.metadata.scope === scope && resource.metadata.source === source) ||
          (needsGlobalDeltaBase &&
            resource.metadata.scope === "user" &&
            inheritedSources.has(resource.metadata.source))
        )
      ),
    };
  })();

  catalog.cache.set(cacheKey, resolution);
  return resolution;
}

function pathIsInside(root: string, candidate: string): boolean {
  const rel = relative(root, candidate);
  return rel === "" || (
    rel !== ".." &&
    !rel.startsWith(`..${sep}`) &&
    !isAbsolute(rel)
  );
}

function installedPackageRoot(
  resolvedPackage: ResolvedPackage,
  source: string,
  scope: PackageScope,
): string | null {
  const metadataRoot = resolvedPackage.resources.find((resource) =>
    typeof resource.metadata.baseDir === "string"
  )?.metadata.baseDir;
  if (metadataRoot) return metadataRoot;

  const installedPath = resolvedPackage.manager.getInstalledPath(source, scope);
  if (!installedPath) return null;
  try {
    return statSync(installedPath).isFile() ? dirname(installedPath) : installedPath;
  } catch {
    return null;
  }
}

function canonicalFileWithinRoot(
  path: string,
  canonicalRoot: string,
): { path: string } | { error: string } {
  let canonicalPath: string;
  try {
    canonicalPath = realpathSync(path);
  } catch (error: any) {
    return { error: `does not exist or cannot be resolved: ${error?.message ?? String(error)}` };
  }
  try {
    if (!statSync(canonicalPath).isFile()) {
      return { error: "must resolve to a file" };
    }
  } catch (error: any) {
    return { error: `cannot be inspected: ${error?.message ?? String(error)}` };
  }
  if (!pathIsInside(canonicalRoot, canonicalPath)) {
    return { error: `escapes package root ${canonicalRoot}` };
  }
  return { path: canonicalPath };
}

async function resolveAgentExtensions(
  agent: ParsedAgentDefinition,
  ambientCatalog: PackageCatalog,
  registryCatalogs: readonly PackageCatalog[] = [],
): Promise<{ agent: AgentDefinition | null; diagnostics: AgentDiagnostic[] }> {
  const diagnostics: AgentDiagnostic[] = [];
  const extensionPaths: string[] = [];
  const seenPaths = new Set<string>();

  for (const [extensionIndex, selector] of agent.extensions.entries()) {
    const packageField = `extensions[${extensionIndex}].package`;
    const selectorField = `extensions[${extensionIndex}]`;
    let scope: PackageScope = "user";
    let configured: PackageSource | undefined;
    let catalog = ambientCatalog;

    // Subagent registries come first; the first registry naming the exact
    // source wins. Invalid registry settings block rather than fall through.
    let registryBlocked = false;
    for (const registry of registryCatalogs) {
      const invalidRegistryPackage = registry.invalidPackages.project.get(selector.package);
      if (invalidRegistryPackage) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            packageField,
            `${registry.registryLabel} package configuration for "${selector.package}" is invalid: ${invalidRegistryPackage}`,
          ),
        );
        registryBlocked = true;
        break;
      }
      if (registry.settingsErrors.project) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            packageField,
            `cannot inspect ${registry.registryLabel} packages safely: ${registry.settingsErrors.project}`,
          ),
        );
        registryBlocked = true;
        break;
      }
      configured = findExactPackage(registry.projectPackages, selector.package);
      if (configured) {
        catalog = registry;
        scope = "project";
        break;
      }
    }
    if (registryBlocked) continue;

    if (configured) {
      // Resolved from a subagent registry; ambient settings are not consulted.
    } else if (agent.source === "project") {
      const invalidProjectPackage = catalog.invalidPackages.project.get(selector.package);
      if (invalidProjectPackage) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            packageField,
            `project package configuration for "${selector.package}" is invalid: ${invalidProjectPackage}`,
          ),
        );
        continue;
      }
      if (catalog.settingsErrors.project) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            packageField,
            `cannot determine trusted project package overrides safely: ${catalog.settingsErrors.project}`,
          ),
        );
        continue;
      }
      configured = findExactPackage(catalog.projectPackages, selector.package);
      if (configured) {
        scope = "project";
      } else {
        const invalidGlobalPackage = catalog.invalidPackages.global.get(selector.package);
        if (invalidGlobalPackage) {
          diagnostics.push(
            diagnostic(
              agent.filePath,
              packageField,
              `global package configuration for "${selector.package}" is invalid: ${invalidGlobalPackage}`,
            ),
          );
          continue;
        }
        if (catalog.settingsErrors.global) {
          diagnostics.push(
            diagnostic(
              agent.filePath,
              packageField,
              `cannot inspect global package fallback safely: ${catalog.settingsErrors.global}`,
            ),
          );
          continue;
        }
        configured = findExactPackage(catalog.globalPackages, selector.package);
        scope = "user";
      }
    } else {
      const invalidGlobalPackage = catalog.invalidPackages.global.get(selector.package);
      if (invalidGlobalPackage) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            packageField,
            `global package configuration for "${selector.package}" is invalid: ${invalidGlobalPackage}`,
          ),
        );
        continue;
      }
      if (catalog.settingsErrors.global) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            packageField,
            `cannot inspect global package settings safely: ${catalog.settingsErrors.global}`,
          ),
        );
        continue;
      }
      configured = findExactPackage(catalog.globalPackages, selector.package);
      scope = "user";
    }

    if (!configured) {
      const settingsScope = agent.source === "project" ? "project or global" : "global";
      const registries = registryCatalogs.map((registry) => `the ${registry.registryLabel}`).join(", ");
      diagnostics.push(
        diagnostic(
          agent.filePath,
          packageField,
          `package "${selector.package}" is not configured in ${registries ? `${registries}, or ` : ""}permitted ${settingsScope} settings`,
        ),
      );
      continue;
    }

    let resolvedPackage: ResolvedPackage;
    try {
      resolvedPackage = await resolveConfiguredPackage(catalog, configured, scope);
    } catch (error: any) {
      diagnostics.push(
        diagnostic(
          agent.filePath,
          packageField,
          `cannot resolve configured package "${selector.package}": ${error?.message ?? String(error)}`,
        ),
      );
      continue;
    }

    const packageRoot = installedPackageRoot(resolvedPackage, selector.package, scope);
    if (!packageRoot) {
      diagnostics.push(
        diagnostic(
          agent.filePath,
          packageField,
          `configured package "${selector.package}" is not installed or has no resolvable package root`,
        ),
      );
      continue;
    }

    let canonicalRoot: string;
    try {
      canonicalRoot = realpathSync(packageRoot);
      if (!statSync(canonicalRoot).isDirectory()) {
        throw new Error("package root is not a directory");
      }
    } catch (error: any) {
      diagnostics.push(
        diagnostic(
          agent.filePath,
          packageField,
          `cannot inspect package root for "${selector.package}": ${error?.message ?? String(error)}`,
        ),
      );
      continue;
    }

    if (selector.paths === undefined) {
      const enabled = resolvedPackage.resources.filter((resource) => resource.enabled);
      if (enabled.length === 0) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            selectorField,
            `package "${selector.package}" selects no enabled extension resources`,
          ),
        );
        continue;
      }
      for (const resource of enabled) {
        const canonical = canonicalFileWithinRoot(resource.path, canonicalRoot);
        if ("error" in canonical) {
          diagnostics.push(
            diagnostic(
              agent.filePath,
              selectorField,
              `extension resource "${resource.path}" ${canonical.error}`,
            ),
          );
          continue;
        }
        if (!seenPaths.has(canonical.path)) {
          seenPaths.add(canonical.path);
          extensionPaths.push(canonical.path);
        }
      }
      continue;
    }

    const resourcesByCanonicalPath = new Map<string, ResolvedResource[]>();
    for (const resource of resolvedPackage.resources) {
      try {
        const canonicalPath = realpathSync(resource.path);
        const matches = resourcesByCanonicalPath.get(canonicalPath) ?? [];
        matches.push(resource);
        resourcesByCanonicalPath.set(canonicalPath, matches);
      } catch {
        // The selected path receives the actionable missing-resource diagnostic below.
      }
    }

    for (const [pathIndex, pathSelector] of selector.paths.entries()) {
      const pathField = `extensions[${extensionIndex}].paths[${pathIndex}]`;
      const canonical = canonicalFileWithinRoot(resolve(packageRoot, pathSelector), canonicalRoot);
      if ("error" in canonical) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            pathField,
            `selector "${pathSelector}" ${canonical.error}`,
          ),
        );
        continue;
      }
      const matches = resourcesByCanonicalPath.get(canonical.path) ?? [];
      if (!matches.some((resource) => resource.enabled)) {
        diagnostics.push(
          diagnostic(
            agent.filePath,
            pathField,
            `selector "${pathSelector}" is not an enabled extension resource from package "${selector.package}"`,
          ),
        );
        continue;
      }
      if (!seenPaths.has(canonical.path)) {
        seenPaths.add(canonical.path);
        extensionPaths.push(canonical.path);
      }
    }
  }

  return {
    agent: diagnostics.length === 0
      ? {
        ...agent,
        extensionPaths,
        skillPaths: [],
        mcpServerReferences: [],
        mcpSupportTools: [],
        mcpServersUnavailable: [],
      }
      : null,
    diagnostics,
  };
}

async function resolveCompleteAgentExtensions(
  agent: ParsedAgentDefinition,
  catalog: PackageCatalog,
  registryCatalogs: readonly PackageCatalog[],
): Promise<{ agent: AgentDefinition | null; diagnostics: AgentDiagnostic[] }> {
  if (!agent.modelChain) return resolveAgentExtensions(agent, catalog, registryCatalogs);

  const diagnostics: AgentDiagnostic[] = [];
  const resolvedTargets: AgentModelChainTarget[] = [];
  for (const [index, target] of agent.modelChain.entries()) {
    const synthetic: ParsedAgentDefinition = {
      ...agent,
      extensions: target.extensions,
      modelChain: undefined,
    };
    const resolved = await resolveAgentExtensions(synthetic, catalog, registryCatalogs);
    diagnostics.push(...resolved.diagnostics.map((entry) => ({
      ...entry,
      ...(entry.field
        ? { field: entry.field.replace(/^extensions/, `model-chain[${index}].extensions`) }
        : {}),
    })));
    if (resolved.agent) {
      resolvedTargets.push({ ...target, extensionPaths: resolved.agent.extensionPaths });
    }
  }

  return {
    agent: diagnostics.length === 0 && resolvedTargets.length === agent.modelChain.length
      ? { ...agent, extensionPaths: [], skillPaths: [], mcpServersUnavailable: [], modelChain: resolvedTargets }
      : null,
    diagnostics,
  };
}

type SkillContext = {
  label: string;
  /** Skill name to canonical skill file, in Pi's first-wins precedence. */
  skills: Map<string, string>;
  collisions?: Set<string>;
  error?: string;
};

function isPiHarnessFlatProfile(agent: ParsedAgentDefinition): boolean {
  return !agent.modelChain && (agent.cli === undefined || agent.cli === "pi");
}

/** Mirror Pi's resource loader: an auto or package skill directory loads its SKILL.md. */
function skillResourcePath(resource: ResolvedResource): string {
  if (resource.metadata.source !== "auto" && resource.metadata.origin !== "package") {
    return resource.path;
  }
  try {
    if (!statSync(resource.path).isDirectory()) return resource.path;
  } catch {
    return resource.path;
  }
  const skillFile = join(resource.path, "SKILL.md");
  return existsSync(skillFile) ? skillFile : resource.path;
}

function settingsSkillInputs(
  settings: Record<string, unknown>,
): { value: Record<string, unknown> } | { error: string } {
  const value: Record<string, unknown> = {};
  if (settings.packages !== undefined) {
    if (!Array.isArray(settings.packages)) return { error: "packages must be an array" };
    value.packages = settings.packages;
  }
  if (settings.skills !== undefined) {
    if (!Array.isArray(settings.skills) || !settings.skills.every((entry) => typeof entry === "string")) {
      return { error: "skills must be an array of strings" };
    }
    value.skills = settings.skills;
  }
  return { value };
}

/**
 * Resolve every enabled skill Pi would discover for one read-only settings
 * context, using Pi's package resolver and skill loader. Nothing is installed,
 * written, or fetched; missing packages are skipped.
 */
async function loadSkillContext(params: {
  label: string;
  cwd: string;
  agentDir: string;
  globalSettings: Record<string, unknown>;
  projectSettings: Record<string, unknown>;
  projectTrusted: boolean;
  settingsError?: string;
  include: (resource: ResolvedResource) => boolean;
}): Promise<SkillContext> {
  const skills = new Map<string, string>();
  if (params.settingsError) return { label: params.label, skills, error: params.settingsError };
  const globalInputs = settingsSkillInputs(params.globalSettings);
  if ("error" in globalInputs) return { label: params.label, skills, error: `global settings: ${globalInputs.error}` };
  const projectInputs = settingsSkillInputs(params.projectSettings);
  if ("error" in projectInputs) return { label: params.label, skills, error: `project settings: ${projectInputs.error}` };

  try {
    const settingsManager = SettingsManager.fromStorage(
      ReadOnlyPackageSettingsStorage.fromSettings(globalInputs.value, projectInputs.value),
      { projectTrusted: params.projectTrusted },
    );
    const manager = new DefaultPackageManager({
      cwd: params.cwd,
      agentDir: params.agentDir,
      settingsManager,
    });
    const resolved = await manager.resolve(async () => "skip");
    const skillPaths = resolved.skills
      .filter((resource) => resource.enabled && params.include(resource))
      .map(skillResourcePath);
    const loaded = loadSkills({
      cwd: params.cwd,
      agentDir: params.agentDir,
      skillPaths,
      includeDefaults: false,
    });
    const collisions = new Set(loaded.diagnostics.flatMap(d => d.collision ? [d.collision.name] : []));
    for (const skill of loaded.skills) {
      if (skills.has(skill.name)) continue;
      try {
        skills.set(skill.name, realpathSync(skill.filePath));
      } catch {
        // An unreadable file cannot be granted; the name stays unavailable here.
      }
    }
    return { label: params.label, skills, collisions };
  } catch (error: any) {
    return { label: params.label, skills, error: error?.message ?? String(error) };
  }
}

async function loadRegistrySkillContext(agentsDir: string, kind: RegistryKind, agentDir: string): Promise<SkillContext> {
  const registryRoot = capabilityRegistryDir(agentsDir);
  const settingsManager = SettingsManager.create(agentsDir, agentDir, { projectTrusted: true });
  const settingsError = settingsManager.drainErrors()
    .filter((entry) => entry.scope === "project")
    .map((entry) => entry.error?.message ?? String(entry.error))
    .join("; ");
  return loadSkillContext({
    label: registryLabel(kind),
    cwd: agentsDir,
    agentDir,
    globalSettings: {},
    projectSettings: settingsManager.getProjectSettings() as Record<string, unknown>,
    projectTrusted: true,
    ...(settingsError ? { settingsError } : {}),
    // Keep only registry-owned skills: registry packages, registry settings
    // entries, and `<registry>/skills/`. Pi also auto-discovers user skills
    // and ancestor `.agents/skills`, which belong to the ambient context.
    include: (resource) =>
      resource.metadata.scope === "project" &&
      !(resource.metadata.source === "auto" && resource.metadata.baseDir !== registryRoot),
  });
}

async function loadAmbientSkillContext(
  options: DiscoverAgentDefinitionsOptions,
  projectAgentsDir: string | null,
  globalOnly = false,
): Promise<SkillContext> {
  const agentDir = options.agentDir ?? getAgentDir();
  const settingsCwd = projectAgentsDir ? dirname(dirname(projectAgentsDir)) : options.cwd;
  const settingsManager = SettingsManager.create(settingsCwd, agentDir, {
    projectTrusted: options.projectTrusted,
  });
  const settingsError = settingsManager.drainErrors()
    .filter((entry) => entry.scope === "global" || options.projectTrusted)
    .map((entry) => `${entry.scope} settings: ${entry.error?.message ?? String(entry.error)}`)
    .join("; ");
  return loadSkillContext({
    label: "ambient",
    cwd: settingsCwd,
    agentDir,
    globalSettings: settingsManager.getGlobalSettings() as Record<string, unknown>,
    projectSettings: options.projectTrusted
      ? settingsManager.getProjectSettings() as Record<string, unknown>
      : {},
    projectTrusted: options.projectTrusted,
    ...(settingsError ? { settingsError } : {}),
    include: resource => !globalOnly || resource.metadata.scope === "user",
  });
}

export function enabledGlobalSkills(agentDir: string) {
  return loadAmbientSkillContext({ cwd: agentDir, agentDir, projectTrusted: false }, null, true);
}

function formatAlternatives(labels: readonly string[]): string {
  return labels.length > 1 ? `${labels.slice(0, -1).join(", ")} or ${labels[labels.length - 1]}` : labels.join("");
}

/** Resolve profile skill names to exact files: registries first, then ambient. */
function resolveAgentSkills(
  agent: AgentDefinition,
  contexts: readonly SkillContext[],
  portable = false,
): { skillPaths: string[] } | { diagnostics: AgentDiagnostic[] } {
  const diagnostics: AgentDiagnostic[] = [];
  const skillPaths: string[] = [];
  for (const name of agent.skills) {
    let resolved: string | undefined;
    let blocked = false;
    for (const context of contexts) {
      if (context.error) {
        diagnostics.push(diagnostic(
          agent.filePath,
          "skills",
          `cannot inspect ${context.label} skills safely for "${name}": ${context.error}`,
        ));
        blocked = true;
        break;
      }
      if (portable && context.collisions?.has(name)) {
        diagnostics.push(diagnostic(agent.filePath, "skills", `ambiguous skill "${name}" in ${context.label}`));
        blocked = true;
        break;
      }
      resolved = context.skills.get(name);
      if (resolved) break;
    }
    if (blocked) continue;
    if (!resolved) {
      diagnostics.push(diagnostic(
        agent.filePath,
        "skills",
        `skill "${name}" is not available in the ${formatAlternatives(contexts.map((context) => context.label))} skills`,
      ));
      continue;
    }
    if (!skillPaths.includes(resolved)) skillPaths.push(resolved);
  }
  return diagnostics.length > 0 ? { diagnostics } : { skillPaths };
}

export async function discoverAgentDefinitions(
  options: DiscoverAgentDefinitionsOptions,
): Promise<AgentDiscoveryResult> {
  const agentDir = options.agentDir ?? getAgentDir();
  const globalAgentsDir = join(agentDir, "agents");
  const global = loadAgentsFromDir(globalAgentsDir, "global");
  const diagnostics = [...global.diagnostics];
  const agents = new Map(global.agents.map((agent) => [agent.name, agent]));

  const projectAgentsDir = options.projectTrusted
    ? findNearestProjectAgentsDir(options.cwd)
    : null;
  if (projectAgentsDir) {
    const project = loadAgentsFromDir(projectAgentsDir, "project");
    diagnostics.push(...project.diagnostics);
    if (project.uncertainIdentityFiles.length > 0) {
      agents.clear();
      for (const filePath of project.uncertainIdentityFiles) {
        diagnostics.push(
          diagnostic(
            filePath,
            "name",
            "effective name cannot be determined safely; all global definitions are suppressed to prevent an unrestricted fallback",
          ),
        );
      }
    } else {
      for (const invalidName of project.invalidNames) agents.delete(invalidName);
    }
    for (const agent of project.agents) agents.set(agent.name, agent);
  }

  const parsed = [...agents.values()];
  // On a managed SSH tree resolve only granted children; an unselected
  // sibling's packages or login are not prerequisites for its parent.
  const selected = process.env.PI_SUBAGENT_TREE && options.allowedNames
    ? parsed.filter(role => options.allowedNames!.has(role.name)) : parsed;
  return resolveDeclarations(selected, options, globalAgentsDir, projectAgentsDir, diagnostics);
}

async function resolveDeclarations(
  parsedAgents: ParsedAgentDefinition[], options: DiscoverAgentDefinitionsOptions, globalAgentsDir: string,
  projectAgentsDir: string | null, diagnostics: AgentDiagnostic[],
): Promise<AgentDiscoveryResult> {
  const agentDir = options.agentDir ?? getAgentDir();
  const globalRegistryDir = capabilityRegistryDir(globalAgentsDir);
  const projectRegistryDir = projectAgentsDir ? capabilityRegistryDir(projectAgentsDir) : null;

  let discovered: AgentDefinition[];
  if (!options.declarationsOnly && parsedAgents.some((agent) =>
    agent.extensions.length > 0 || agent.modelChain?.some((target) => target.extensions.length > 0)
  )) {
    const catalog = loadPackageCatalog(options, projectAgentsDir);
    const registryCatalogs: ProfileRegistries<PackageCatalog> = {
      global: loadRegistryPackageCatalog(globalAgentsDir, "global", agentDir),
      project: projectAgentsDir ? loadRegistryPackageCatalog(projectAgentsDir, "project", agentDir) : null,
    };
    const resolved = await Promise.all(
      parsedAgents.map((agent) =>
        resolveCompleteAgentExtensions(agent, catalog, registriesFor(agent, registryCatalogs))
      ),
    );
    discovered = [];
    for (const result of resolved) {
      diagnostics.push(...result.diagnostics);
      if (result.agent) discovered.push(result.agent);
    }
  } else {
    discovered = parsedAgents.map((agent) => ({
      ...agent,
      extensionPaths: [],
      skillPaths: [],
      mcpServerReferences: [],
      mcpSupportTools: [],
      mcpServersUnavailable: [],
      ...(agent.modelChain
        ? { modelChain: agent.modelChain.map((target) => ({ ...target, extensionPaths: [] })) }
        : {}),
    }));
  }

  // Only flat Pi children receive `--skill`; Claude keeps its existing
  // acceptance of `skills`, and AGY/model-chain profiles reject the field.
  if (discovered.some((agent) => isPiHarnessFlatProfile(agent) && agent.skills.length > 0)) {
    const ambient = await loadAmbientSkillContext(options, projectAgentsDir);
    const registrySkills: ProfileRegistries<SkillContext> = {
      global: await loadRegistrySkillContext(globalAgentsDir, "global", agentDir),
      project: projectAgentsDir ? await loadRegistrySkillContext(projectAgentsDir, "project", agentDir) : null,
    };
    const resolvedSkillAgents: AgentDefinition[] = [];
    for (const agent of discovered) {
      if (!isPiHarnessFlatProfile(agent) || agent.skills.length === 0) {
        resolvedSkillAgents.push(agent);
        continue;
      }
      const resolution = resolveAgentSkills(agent, [...registriesFor(agent, registrySkills), ambient], options.portable);
      if ("diagnostics" in resolution) {
        diagnostics.push(...resolution.diagnostics);
        continue;
      }
      resolvedSkillAgents.push({ ...agent, skillPaths: resolution.skillPaths });
    }
    discovered = resolvedSkillAgents;
  }

  if (!options.declarationsOnly && discovered.some((agent) => agent.mcpServers.length > 0)) {
    const catalog = loadMcpConfigCatalog(options);
    const registrySources = {
      global: loadMcpRegistrySource(globalRegistryDir, "global-registry"),
      project: projectRegistryDir ? loadMcpRegistrySource(projectRegistryDir, "project-registry") : null,
    };
    const resolvedMcpAgents: AgentDefinition[] = [];
    for (const agent of discovered) {
      const required = new Set(agent.requiredMcpServers);
      const resolution = resolveMcpServerReferences(
        agent.mcpServers,
        { ...catalog, registries: registriesFor(agent, registrySources) },
        { optional: agent.mcpServers.filter((name) => !required.has(name)) },
      );
      if ("errors" in resolution) {
        diagnostics.push(...resolution.errors.map((message) =>
          diagnostic(agent.filePath, "mcp-servers", message)
        ));
        continue;
      }
      resolvedMcpAgents.push({
        ...agent,
        mcpServerReferences: resolution.serverReferences,
        mcpSupportTools: resolution.supportTools,
        mcpServersUnavailable: resolution.skippedOptional,
      });
    }
    discovered = resolvedMcpAgents;
  }

  const allowed = options.allowedNames;
  return {
    agents: allowed ? discovered.filter((agent) => allowed.has(agent.name)) : discovered,
    diagnostics,
    globalAgentsDir,
    projectAgentsDir,
  };
}

// Find the enabled entry of this package, never an index.ts supplied by the
// workspace. The installed extension must attest compatibility at startup.
export async function accountSpawner() {
  const agentDir = resolve(getAgentDir());
  const settings = loadPackageCatalog({ cwd: agentDir, agentDir, projectTrusted: false }, null);
  const registry = loadRegistryPackageCatalog(join(agentDir, "agents"), "global", agentDir);
  const sources = [...new Set([...registry.projectPackages, ...settings.globalPackages].map(packageSource))];
  const matches = new Set<string>();
  for (const source of sources) {
    const scope = findExactPackage(registry.projectPackages, source) ? "project" : "user";
    const catalog = scope === "project" ? registry : settings;
    try {
      const root = catalog.identityManager.getInstalledPath(source, scope);
      if (!root || !existsSync(join(root, "package.json"))) continue;
      if (JSON.parse(readFileSync(join(root, "package.json"), "utf8")).name !== "pi-interactive-subagents") continue;
    } catch { continue; }
    const path = "pi-extension/subagents/index.ts";
    const result = await resolveAccountCapabilities({ extensions: [{ package: source, paths: [path] }],
      mcpServers: [], requiredMcpServers: [] });
    const entry = result.agents[0]?.extensionPaths[0];
    if (entry) matches.add(entry);
  }
  return matches.size === 1 ? [...matches][0] : undefined;
}

// No project or destination cwd participates. Reuse exactly the global and
// agents-registry package filters, enabled resources and MCP tombstones.
export function resolveAccountCapabilities(
  selected: Pick<ParsedAgentDefinition, "extensions" | "mcpServers" | "requiredMcpServers">,
) {
  const agentDir = resolve(getAgentDir());
  const declaration: ParsedAgentDefinition = {
    name: "ssh", filePath: "ssh", source: "global", skills: [], builtinTools: [],
    disableModelInvocation: false, subagentAgents: [], ...selected,
  };
  return resolveDeclarations([declaration], { agentDir, cwd: agentDir, projectTrusted: false },
    join(agentDir, "agents"), null, []);
}

export function formatAgentDiagnostic(entry: AgentDiagnostic): string {
  const field = entry.field ? ` (field "${entry.field}")` : "";
  return `${entry.filePath}${field}: ${entry.message}`;
}
