import { getAgentDir, ProjectTrustStore, SettingsManager } from "@earendil-works/pi-coding-agent";
import { createHash } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { discoverAgentDefinitions, type AgentDefinition } from "./agents.ts";
import { destination, isProjectPath } from "./destinations.ts";

export type ActiveSource = { cwd: string; isProjectTrusted(): boolean };
type Catalog = { cwd: string; trusted: boolean; alternate: boolean; agentDir: string };
export type Authority = Catalog & { agent: string; digest: string };
export type Caller = {
  names: ReadonlySet<string> | null;
  lineage: Authority[];
  self?: string;
  /** Internal only: a descendant inherits confinement, never target selection. */
  sandbox?: string;
};

export function fingerprint(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function validLineage(value: unknown): value is Authority[] {
  return Array.isArray(value) && value.length > 0 && value.every(item =>
    item && typeof item === "object" && Object.keys(item).length === 6 &&
    isProjectPath(item.agentDir) && (item.cwd === "/" || isProjectPath(item.cwd)) &&
    typeof item.trusted === "boolean" && typeof item.alternate === "boolean" && (!item.alternate || item.trusted) &&
    typeof item.agent === "string" && !!item.agent.trim() && typeof item.digest === "string" && /^[0-9a-f]{64}$/.test(item.digest));
}

/** A session-only trust decision applies only to the active Pi context. */
export function childProjectTrusted(
  cwd: string, agentDir: string, activeCwd: string, activeProjectTrusted: boolean,
): boolean {
  if (resolve(cwd) === resolve(activeCwd) && resolve(agentDir) === resolve(getAgentDir())) {
    return activeProjectTrusted === true;
  }
  try {
    const decision = new ProjectTrustStore(agentDir).get(cwd);
    if (decision !== null) return decision;
    // Never let project settings authorize their own prompt.
    return SettingsManager.create(cwd, agentDir, { projectTrusted: false }).getDefaultProjectTrust() === "always";
  } catch {
    return false;
  }
}

function checkProject(root: unknown, agentDir: string, ctx: ActiveSource): asserts root is string {
  try {
    if (isProjectPath(root) && realpathSync(root) === root &&
        childProjectTrusted(root, agentDir, ctx.cwd, ctx.isProjectTrusted())) {
      const dir = join(root, ".pi", "agents");
      if (realpathSync(dir) === dir && statSync(dir).isDirectory()) return;
    }
  } catch { /* Missing, unreadable and redirected catalogs are not sources. */ }
  throw new Error("profileFrom requires a canonical, trusted project root with .pi/agents");
}

function pin(catalog: Catalog, role: AgentDefinition, ctx: ActiveSource): Authority {
  for (const root of role.subagentProfileSources ?? []) checkProject(root, catalog.agentDir, ctx);
  const hosts = role.subagentHosts?.map(destination);
  return { ...catalog, agent: role.name, digest: fingerprint({ role, hosts }) };
}

function inspect(catalog: Catalog, names: ReadonlySet<string> | null, portable = false, declarationsOnly = false) {
  return discoverAgentDefinitions({
    cwd: catalog.cwd, agentDir: catalog.agentDir, projectTrusted: catalog.trusted, allowedNames: names, portable, declarationsOnly,
  });
}

/** Re-resolve the granting roles, not just a list of names supplied by a child.
 * An intermediate role cannot restore a source/target denied by an ancestor. */
async function principals(ctx: ActiveSource, caller: Caller) {
  const roles: AgentDefinition[] = [];
  for (const saved of caller.lineage) {
    const { agent, digest, ...catalog } = saved;
    if (catalog.alternate) checkProject(catalog.cwd, catalog.agentDir, ctx);
    else if (catalog.trusted && !childProjectTrusted(catalog.cwd, catalog.agentDir, ctx.cwd, ctx.isProjectTrusted())) {
      throw new Error("Delegating project is no longer trusted");
    }
    const current = (await inspect(catalog, new Set([agent]), !!caller.sandbox)).agents[0];
    if (!current || pin(catalog, current, ctx).digest !== digest) throw new Error("Delegating role or grants changed");
    roles.push(current);
  }
  const parent = roles.at(-1);
  if (parent && (caller.self !== parent.name || !caller.names ||
      [...caller.names].some(name => !parent.subagentAgents.includes(name)))) throw new Error("Invalid delegation");
  return roles;
}

/** Shared by list, direct tool execution, portable preparation and replay. */
export async function authorizedCatalog(ctx: ActiveSource, caller: Caller, profileFrom?: string, host?: string, legacySsh = false) {
  const managed = !!process.env.PI_SUBAGENT_TREE;
  if (managed && (profileFrom !== undefined || host !== undefined)) {
    throw new Error("SSH descendants must use the target account's catalog and host");
  }
  const parents = await principals(ctx, caller);
  const inherited = caller.lineage.at(-1);
  const agentDir = inherited?.agentDir ?? resolve(getAgentDir());
  if (caller.sandbox && (!parents.length || host !== caller.sandbox)) throw new Error("Cannot change guest");
  const selectingHost = host !== undefined && !caller.sandbox;
  if (caller.names !== null && (selectingHost || profileFrom !== undefined)) {
    if (!caller.names.size || !parents.length || parents.some(role =>
      (selectingHost && !role.subagentHosts?.includes(host)) ||
      (profileFrom !== undefined && !role.subagentProfileSources?.includes(profileFrom)))) {
      throw new Error("Source or destination not granted");
    }
  }
  const target = host === undefined ? undefined : destination(host);
  if (caller.sandbox && target?.type !== "sandbox") throw new Error("Sandbox destination changed");
  if (profileFrom !== undefined) checkProject(profileFrom, agentDir, ctx);
  const catalog: Catalog = {
    agentDir,
    cwd: managed ? agentDir : profileFrom ?? inherited?.cwd ?? resolve(ctx.cwd),
    trusted: !managed && (profileFrom !== undefined || (inherited?.trusted ?? ctx.isProjectTrusted())),
    alternate: profileFrom !== undefined || !!inherited?.alternate,
  };
  const result = await inspect(catalog, caller.names, !!target, target?.type === "ssh" && !legacySsh);
  const pins = new Map<string, Authority>();
  result.agents = result.agents.filter(role => {
    if (role.name === caller.self) return false;
    try {
      if (catalog.alternate && ((role.modelChain && !target) || (role.cli ?? "pi") !== "pi")) {
        throw new Error("Alternate catalogs require a flat Pi role");
      }
      if (caller.names && !parents.length && (role.subagentHosts || role.subagentProfileSources)) {
        throw new Error("Legacy callers cannot delegate new powers");
      }
      pins.set(role.name, pin(catalog, role, ctx));
      return true;
    } catch (error) {
      result.diagnostics.push({ filePath: role.filePath, message: (error as Error).message });
      return false;
    }
  });
  return { ...result, catalog, target, lineage: (name: string) => {
    const grant = pins.get(name);
    if (!grant) throw new Error("Unauthorized or invalid role");
    return [...caller.lineage, grant];
  } };
}
