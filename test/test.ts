import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { syncBuiltinESMExports } from "node:module";
import fs, {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  realpathSync,
  rmSync,
  existsSync,
  symlinkSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  createAgentSession,
  DefaultPackageManager,
  DefaultResourceLoader,
  ProjectTrustStore,
  SessionManager as PiSessionManager,
  SettingsManager,
} from "@earendil-works/pi-coding-agent";
import { visibleWidth } from "@earendil-works/pi-tui";
import { Type } from "typebox";
import { storageRoots } from "../pi-extension/subagents/destinations.ts";
import { guestPolicy, guestSkillRoots } from "../pi-extension/subagents/guest.ts";
import { authorizedCatalog } from "../pi-extension/subagents/authority.ts";
import * as subagentsModule from "../pi-extension/subagents/index.ts";
import { humanAccess, readTranscript } from "../pi-extension/subagents/human-control.ts";
import { reservePiBinding } from "../pi-extension/subagents/pi-control-binding.ts";
import { servePiControl } from "../pi-extension/subagents/pi-control.ts";
import {
  discoverAgentDefinitions,
  parseAgentDefinition,
} from "../pi-extension/subagents/agents.ts";
import {
  digestNormalizedMcpConfig,
  loadMcpConfigCatalog,
  resolveMcpServerReferences,
  validateAndNormalizeMcpServerConfig,
  verifyMcpServerReferences,
} from "../pi-extension/subagents/mcp-config.ts";

import {
  getLeafId,
  getNewEntries,
  countSessionEntryLines,
  getSessionId,
  readNameRegistry,
  readSubagentLoadout,
  registerName,
  resolveNameInRegistry,
  nameRegistryPath,
  writeSubagentLoadout,
  loadoutSidecarPath,
  type SubagentLoadout,
  resetSessionIndexCache,
  resolveSessionFileById,
  findLastAssistantMessage,
  findLastAssistantProviderError,
  appendBranchSummary,
  copySessionFile,
  mergeNewEntries,
  seedSubagentSessionFile,
  summarizeSessionStats,
} from "../pi-extension/subagents/session.ts";

import { completionSuffix, pollForExit, shellEscape, submitText } from "../pi-extension/subagents/tmux.ts";
import {
  agyAdditionalWorkspaceRoots,
  agyAgentDefinitionPath,
  buildAgyAgentName,
  buildAgyCommand,
  checkAgyPermissionPolicy,
  deriveAgyAdditionalWorkspaceRoots,
  evaluateAgyPermissionPolicy,
  agyPermissionSettingsPath,
  agyWorkspaceRoots,
  AGY_NOT_LOGGED_IN,
  isAgyResumeState,
  parseAgyResult,
  readAgyResumeState,
  serializeAgyAgent,
  translateAgyTools,
  validateAgyReplayState,
  writeAgyAgent,
  writeAgyResumeState,
  type AgyResumeState,
  type AgyResumeStateV1,
  type AgyResumeStateV2,
} from "../pi-extension/subagents/agy.ts";
import {
  advanceStatusState,
  capStatusLines,
  classifyStatus,
  createStatusState,
  forceStatusAfterInterrupt,
  formatStatusAggregate,
  formatStatusLine,
  formatTransitionLine,
  observeStatus,
  loadStatusConfig,
  parseStatusConfig,
} from "../pi-extension/subagents/status.ts";
import {
  createSubagentActivityRecorder,
  getSubagentActivityFile,
  readSubagentActivityFile,
} from "../pi-extension/subagents/activity.ts";
import {
  shouldMarkUserTookOver,
  shouldFinalizeOnAgentSettled,
  findLatestAssistantError,
  runningChildrenCount,
} from "../pi-extension/subagents/subagent-runtime-control.ts";
import subagentRuntimeControlExtension from "../pi-extension/subagents/subagent-runtime-control.ts";
import capabilityActivationExtension, {
  resolveProfileActiveTools,
  SUBAGENT_BUILTIN_TOOLS_ENV,
  SUBAGENT_CAPABILITY_VERSION_ENV,
  SUBAGENT_MCP_SUPPORT_TOOLS_ENV,
} from "../pi-extension/subagents/subagent-capability-activation.ts";
import filteredMcpControlExtension from "../pi-extension/subagents/subagent-mcp-control.ts";
import {
  SUBAGENT_MCP_REFERENCES_ENV,
} from "../pi-extension/subagents/subagent-protocol.ts";
import {
  __pollForExitTest__,
  __tmuxTransportTest__,
  closeSurface,
  createDetachedSurface,
  createSurfaceSplit,
  findLiveTaggedPane,
  isCommandAvailable,
  isMuxAvailable,
  muxSetupHint,
  parseSurfaceHandle,
  readScreen,
  readScreenAsync,
  sendCommand,
  tagSurface,
} from "../pi-extension/subagents/tmux.ts";
import {
  QUESTION_ANSWER_PREFIX,
  QUESTION_PROTOCOL_VERSION,
  createQuestionId,
  encodeQuestionAnswer,
  parseQuestionAnswer,
  parseQuestionRequest,
  questionAcknowledgmentPath,
  questionRequestPath,
  readQuestionAcknowledgment,
  readQuestionRequest,
  writeQuestionAcknowledgment,
  writeQuestionRequest,
} from "../pi-extension/subagents/question-protocol.ts";
import {
  classifyExhaustion,
  isModelChainState,
  readModelChainState,
  runModelChain,
  writeModelChainState,
} from "../pi-extension/subagents/model-chain.ts";

// --- Helpers ---

function createTestDir(): string {
  return mkdtempSync(join(tmpdir(), "subagents-test-"));
}

function createSessionFile(dir: string, entries: object[]): string {
  const file = join(dir, "test-session.jsonl");
  const content = entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
  writeFileSync(file, content);
  return file;
}

function withTempDir(run: (dir: string) => void) {
  const dir = createTestDir();
  try {
    run(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function createMockExtensionApi() {
  const registeredTools: Array<any> = [];
  const registeredCommands: Array<any> = [];
  const registeredMessageRenderers: Array<any> = [];
  const sentUserMessages: string[] = [];
  const sentMessages: Array<any> = [];
  return {
    registeredTools,
    registeredCommands,
    registeredMessageRenderers,
    sentUserMessages,
    sentMessages,
    api: {
      on() {},
      registerTool(tool: any) {
        registeredTools.push(tool);
      },
      registerCommand(name: string, command: any) {
        registeredCommands.push({ name, ...command });
      },
      registerMessageRenderer(name: string, renderer: any) {
        registeredMessageRenderers.push({ name, renderer });
      },
      registerShortcut() {},
      sendUserMessage(message: string) {
        sentUserMessages.push(message);
      },
      sendMessage(message: any, options?: any) {
        sentMessages.push({ message, options });
      },
      getAllTools() {
        return [];
      },
    } as any,
  };
}

function createMockContext(cwd = process.cwd(), trusted = true) {
  return {
    cwd,
    isProjectTrusted() {
      return trusted;
    },
    sessionManager: {
      getSessionFile() {
        return null;
      },
      getSessionId() {
        return "test-session";
      },
      getSessionDir() {
        return cwd;
      },
    },
    ui: { notify() {} },
  } as any;
}

function restoreEnvVar(name: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}

function withMockedNow<T>(now: number, fn: () => T): T {
  const originalNow = Date.now;
  Date.now = () => now;
  try {
    return fn();
  } finally {
    Date.now = originalNow;
  }
}

function writeAgentFile(
  agentsDir: string,
  name: string,
  frontmatter: string,
  body = "You are a test agent.",
) {
  mkdirSync(agentsDir, { recursive: true });
  writeFileSync(join(agentsDir, `${name}.md`), `---\n${frontmatter}\n---\n\n${body}\n`);
}

function writePackageFixture(packageRoot: string, extensionPaths: readonly string[]) {
  mkdirSync(packageRoot, { recursive: true });
  writeFileSync(
    join(packageRoot, "package.json"),
    JSON.stringify({
      name: "profile-extension-fixture",
      version: "1.0.0",
      pi: { extensions: extensionPaths },
    }),
  );
  for (const extensionPath of extensionPaths) {
    const absolutePath = join(packageRoot, extensionPath);
    mkdirSync(dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, "export default function () {}\n");
  }
}

/** Write a Pi skill directory with SKILL.md and return the canonical skill file. */
function writeSkillFixture(skillsDir: string, name: string, description = `${name} skill`): string {
  const skillDir = join(skillsDir, name);
  mkdirSync(skillDir, { recursive: true });
  const skillFile = join(skillDir, "SKILL.md");
  writeFileSync(skillFile, `---\nname: ${name}\ndescription: ${description}\n---\n\nUse ${name}.\n`);
  return realpathSync(skillFile);
}

async function withIsolatedAgentEnv(
  fn: (paths: {
    projectDir: string;
    projectAgentsDir: string;
    globalDir: string;
    globalAgentsDir: string;
  }) => Promise<void> | void,
) {
  const root = createTestDir();
  const previousCwd = process.cwd();
  const previousAgentDir = process.env.PI_CODING_AGENT_DIR;
  const projectDir = join(root, "project");
  const projectAgentsDir = join(projectDir, ".pi", "agents");
  const globalDir = join(root, "global");
  const globalAgentsDir = join(globalDir, "agents");

  mkdirSync(projectAgentsDir, { recursive: true });
  mkdirSync(globalAgentsDir, { recursive: true });
  process.chdir(projectDir);
  process.env.PI_CODING_AGENT_DIR = globalDir;

  try {
    await fn({ projectDir, projectAgentsDir, globalDir, globalAgentsDir });
  } finally {
    process.chdir(previousCwd);
    restoreEnvVar("PI_CODING_AGENT_DIR", previousAgentDir);
    rmSync(root, { recursive: true, force: true });
  }
}
describe("authorized portable roles", () => {
  const top = { names: null, lineage: [] };
  const { resolvePortableLaunch: prepare, revalidatePortableLaunch: replay, __test__: api } = subagentsModule;

  async function fixture(run: (fixture: any) => Promise<void>) {
    await withIsolatedAgentEnv(async ({ projectDir, globalDir, projectAgentsDir, globalAgentsDir }) => {
      const old = process.env.XDG_CONFIG_HOME;
      process.env.XDG_CONFIG_HOME = join(globalDir, "xdg");
      try {
        const { config } = storageRoots();
        mkdirSync(config, { recursive: true });
        const set = (hosts: object) => writeFileSync(join(config, "destinations.json"), JSON.stringify(hosts));
        const ssh = { type: "ssh", connection: "fixture" };
        const sandbox = { type: "sandbox", image: "fixture" };
        set({ test: ssh, private: sandbox });
        const other = join(realpathSync(dirname(projectDir)), "other");
        const agents = join(other, ".pi/agents");
        writeAgentFile(globalAgentsDir, "scan.v2", "name: scan.v2", "global");
        writeAgentFile(projectAgentsDir, "scan.v2", "name: scan.v2", "active");
        writeAgentFile(agents, "scan.v2", "name: scan.v2\nbuiltin-tools: [read]", "alternate");
        const trust = new ProjectTrustStore(globalDir);
        trust.set(other, true);
        trust.set(projectDir, true);
        const ctx = createMockContext(projectDir);
        const params = { agent: "scan.v2", task: "inspect", host: "test", profileFrom: other };
        await run({ ctx, params, trust, set, ssh, sandbox, other, agents, globalDir, projectAgentsDir });
      } finally { restoreEnvVar("XDG_CONFIG_HOME", old); }
    });
  }

  it("uses absolute XDG roots only, leaving legacy status settings alone", () => {
    const suffix = "dgjalic/pi-interactive-subagents";
    assert.deepEqual(storageRoots({ XDG_CONFIG_HOME: "relative", XDG_CACHE_HOME: "", XDG_DATA_HOME: "/data" }, "/home"), {
      config: "/home/.config/" + suffix, data: "/data/" + suffix, cache: "/home/.cache/" + suffix,
    });
    assert.equal(storageRoots({}, "/home").data, "/home/.local/share/" + suffix);
  });

  it("admits only named guest operations, relative cwd and restrictive network configuration", () =>
    fixture(async ({ params, ctx, set, sandbox }) => {
      const target = { ...sandbox, allowedHosts: ["example.com"] };
      set({ test: target });
      const role = await prepare(ctx, { ...params, cwd: "src" });
      assert.deepEqual(guestPolicy(role), { tools: ["read"], cwd: "/workspace/src" });
      for (const name of ["codemode", "tool_search", "powershell", "subagent", "custom", "constructor"]) {
        assert.throws(() => guestPolicy({ ...role, builtinTools: [name] }), /Unsupported/);
      }
      assert.deepEqual(guestPolicy({ ...role, spawnable: ["helper"] }), guestPolicy(role));
      await assert.rejects(prepare(ctx, { ...params, cwd: "/home" }), /cwd/);
      for (const bad of [{ allowedHosts: ["*"] }, { executable: "project" }, { image: "../local" }, { allowedInternalHosts: ["localhost"] }]) {
        set({ test: { ...target, ...bad } });
        await assert.rejects(prepare(ctx, params), /Invalid destinations/);
      }
    }));

  it("selects just the compatible sandbox Pi target and rechecks origin and ancestor grants", () =>
    fixture(async ({ ctx, params, agents, sandbox, set }) => {
      set({ test: sandbox, elsewhere: sandbox });
      const parent = (names: string) => writeAgentFile(agents, "parent", "subagent_agents: [" + names + "]");
      parent("scan.v2");
      const lineage = (await authorizedCatalog(ctx, top, params.profileFrom, params.host)).lineage("parent");
      const caller = { lineage, names: new Set(["scan.v2"]), self: "parent", sandbox: params.host };
      const child = { ...params, profileFrom: undefined };
      const chain = (targets: string) => writeAgentFile(agents, "scan.v2",
        "builtin-tools: [read]\nmodel-chain:\n  - { cli: agy, model: never }\n" + targets, "review");
      const sole = "  - { cli: pi, model: fixture/review, thinking: low, system-prompt: replace }\n";
      chain(sole);
      const selected = await prepare(ctx, child, caller);
      assert.equal(selected.model, "fixture/review");
      assert.equal(selected.thinking, "low");
      assert.equal(selected.prompt.mode, "replace");
      assert.equal(selected.prompt.role, "review");
      assert.deepEqual(selected.builtinTools, ["read"]);
      await assert.rejects(prepare(ctx, { ...child, agent: "parent" }, caller), /Unauthorized/);
      await assert.rejects(prepare(ctx, { ...child, host: "elsewhere" }, caller), /change guest/);
      await assert.rejects(prepare(ctx, params, caller), /not granted/);
      await assert.rejects(prepare(ctx, { ...child, model: "fixture/override" }, caller), /override/);
      chain(sole + sole);
      await assert.rejects(prepare(ctx, child, caller), /exactly one/);
      chain("  - { cli: agy, model: other }");
      await assert.rejects(prepare(ctx, child, caller), /exactly one/);
      chain(sole);
      parent("other");
      await assert.rejects(replay(ctx, child, selected, caller), /changed/);
    }));

  it("bounds nested skills and indirect support by the verified tree and operator policy", () =>
    fixture(async ({ ctx, params, agents, sandbox, set }) => {
      const file = (path: string) => ({ path, sha256: "a".repeat(64), executable: false });
      const ceiling = [file("role/SKILL.md"), file("role/sibling"), file("shared/run")];
      assert.deepEqual(guestSkillRoots(ceiling, [ceiling[2]], ["read"]), ["/workspace", "/skills/shared"]);
      assert.throws(() => guestSkillRoots(ceiling, [ceiling[2]], ["bash"]), /skill/);
      assert.throws(() => guestSkillRoots(ceiling, [ceiling[0]], ["read"]), /skill/);
      assert.throws(() => guestSkillRoots(ceiling, [{ ...ceiling[2], executable: true }], ["read"]), /skill/);
      assert.throws(() => guestSkillRoots(ceiling, [file("other/a")], ["read"]), /skill/);
      writeAgentFile(agents, "scan.v2", "builtin-tools: [codemode, read]");
      set({ test: sandbox });
      await assert.rejects(prepare(ctx, params), /codemode approval/);
      set({ test: { ...sandbox, integrations: { support: ["codemode"] } } });
      assert.deepEqual((await prepare(ctx, params)).builtinTools, ["read"]);
      for (const bad of [{ support: ["other"] }, { extensions: [{ path: "relative" }] }, { mcp: ["*"] }]) {
        set({ test: { ...sandbox, integrations: bad } });
        await assert.rejects(prepare(ctx, params), /Invalid destinations/);
      }
    }));

  it("binds the effective portable model to explicit override, then profile, otherwise no model substitution", () =>
    fixture(async ({ ctx, params, agents }) => {
      assert.equal((await prepare(ctx, params)).model, null);
      writeAgentFile(agents, "scan.v2", "model: fixture/profile");
      const saved = await prepare(ctx, params);
      assert.equal(saved.model, "fixture/profile");
      const override = { ...params, model: "fixture/override" };
      assert.equal((await prepare(ctx, override)).model, "fixture/override");
      await assert.rejects(replay(ctx, override, saved), /changed/);
    }));

  it("uses the same trusted catalog for listing and direct selection, never an ambient target", () =>
    fixture(async ({ ctx, other, agents, trust, params }) => {
      const mock = createMockExtensionApi();
      subagentsModule.default(mock.api);
      const call = (name: string, args: object) => mock.registeredTools.find(t => t.name === name)
        .execute("route", args, undefined, undefined, ctx).then((result: any) => result.details);
      const list = (args = {}) => call("subagents_list", args);
      const spawn = (args = {}) => call("subagent", { agent: params.agent, task: "check", ...args });
      writeAgentFile(agents, "hidden", "disable-model-invocation: true");
      const source = { profileFrom: other };
      assert.equal((await list()).agents[0].body, "active");
      assert.deepEqual((await list(source)).agents.map((a: any) => a.body), ["alternate"]);
      for (const agent of ["hidden", "scan.v2"]) {
        const result = await spawn({ ...source, agent, cwd: ctx.cwd });
        assert.match(result.error, /no session file|tmux/i); // reached post-preflight, no pane
      }
      for (const bad of [{ host: "test" }, { host: null }, { host: "" }, { workspace: {} }, { workspace: "empty" }]) {
        assert.match((await spawn(bad)).error, /no local fallback/);
        assert.match((await list(bad)).error, /no local fallback/);
      }
      writeAgentFile(agents, "scan.v2", "subagent_hosts: [test]");
      assert.equal((await list(source)).agents.length, 0);
      assert.equal((await spawn(source)).error, "unknown agent");
      trust.set(other, false);
      for (const profileFrom of [other, agents, "relative", other + "/.", join(agents, "hidden.md")]) {
        assert.match((await list({ profileFrom })).error, /trusted project/);
        assert.match((await spawn({ profileFrom })).error, /trusted project/);
      }
      ctx.isProjectTrusted = () => false;
      assert.equal((await list()).agents[0].body, "global");
    }));

  it("requires independent name, source and host grants and rechecks the chain at nested use and replay", () =>
    fixture(async ({ ctx, other, params, projectAgentsDir, ssh, set, trust, globalDir }) => {
      const grant = (fields: string) => writeAgentFile(projectAgentsDir, "parent", "subagent_agents: [scan.v2]\n" + fields);
      const source = "subagent_profile_sources: [" + other + "]";
      const host = "subagent_hosts: [test]";
      const names = new Set(["scan.v2"]);
      const caller = async () => ({ self: "parent", names, lineage: (await authorizedCatalog(ctx, top)).lineage("parent") });
      for (const only of ["", source, host]) {
        grant(only);
        await assert.rejects(prepare(ctx, params, await caller()), /not granted/);
      }
      grant(source + "\n" + host);
      const child = await caller();
      const moved = createMockContext(other);
      assert.equal((await authorizedCatalog(moved, child)).agents[0].body, "active");
      assert.equal((await authorizedCatalog(moved, child, other)).agents[0].body, "alternate");
      assert.equal((await authorizedCatalog(ctx, { ...child, names: new Set() })).agents.length, 0);
      await assert.rejects(prepare(ctx, params, { ...child, names: new Set() }), /not granted/);
      await assert.rejects(prepare(ctx, params, { names, lineage: [] }), /not granted/);
      const saved = await prepare(moved, params, child);
      await replay(moved, params, saved, child);
      const local = await authorizedCatalog(ctx, child, other);
      const agent = local.agents[0];
      writeFileSync(join(other, ".pi/APPEND_SYSTEM.md"), "captured");
      const launch = api.prepareAgentLaunch({ agent: agent.name, task: "inspect", cwd: ctx.cwd, profileFrom: other },
        agent, (api.prepareAgentSandbox(agent) as any).sandbox, ctx.cwd, true, local.lineage(agent.name)) as any;
      const snapshot = launch.launch.loadout;
      assert.equal(snapshot.version, 4);
      assert.equal(snapshot.cwd, ctx.cwd);
      assert.equal(snapshot.defaultAppendSystem, "captured");
      assert.deepEqual(api.buildResumeCapabilityEnvironment(snapshot), launch.launch.capabilityEnvironment);
      const session = join(globalDir, "session");
      writeSubagentLoadout(session, snapshot);
      assert.deepEqual(readSubagentLoadout(session), snapshot);
      writeSubagentLoadout(session, { ...snapshot, lineage: [{ ...snapshot.lineage[0], unexpected: true }] });
      assert.equal(readSubagentLoadout(session), null);
      await api.authorizeReplay(ctx, snapshot, child);
      await assert.rejects(api.authorizeReplay(ctx, { ...snapshot, builtinTools: ["bash"] }, child), /grants changed/);
      set({ test: { ...ssh, connection: "changed" } });
      await assert.rejects(replay(ctx, params, saved, child), /changed/);
      set({ test: ssh });
      trust.set(other, false);
      await assert.rejects(api.authorizeReplay(ctx, snapshot, child), /trusted/);
      trust.set(other, true);
      grant(host);
      await assert.rejects(authorizedCatalog(ctx, child, other), /changed/);
      await assert.rejects(api.authorizeReplay(ctx, snapshot, child), /changed/);
    }));

  it("selects a sole non-fork SSH Pi declaration before resolving target-only packages", () =>
    fixture(async ({ ctx, params, agents }) => {
      const target = "  - cli: pi\n    model: remote/test\n    thinking: high\n    system-prompt: replace\n    extensions: [{ package: 'npm:remote-only', paths: ['tools.ts'] }]";
      const write = (chain: string) => writeAgentFile(agents, "scan.v2", "model-chain:\n" + chain);
      write("  - { cli: agy, model: other }\n" + target);
      const launch = await prepare(ctx, params);
      assert.equal(launch.model, "remote/test");
      assert.equal(launch.thinking, "high");
      assert.equal(launch.prompt.mode, "replace");
      assert.deepEqual(launch.selection.extensions, [{ package: "npm:remote-only", paths: ["tools.ts"] }]);
      await assert.rejects(prepare(ctx, { ...params, model: launch.model }), /no model override/);
      for (const cli of ["agy", "pi"]) {
        write(`  - { cli: ${cli}, model: other }\n` + (cli === "pi" ? target : "  - { cli: pi, model: fork, session-mode: fork }"));
        await assert.rejects(prepare(ctx, params), /exactly one/);
      }
      writeAgentFile(agents, "scan.v2", "extensions: [{ package: '/private/local.ts' }]");
      await assert.rejects(prepare(ctx, params), /logical package/);
    }));

  it("accepts a Stow-linked global prompt but never a linked project prompt", () =>
    fixture(async ({ ctx, params, other, globalDir, agents }) => {
      const target = join(dirname(realpathSync(globalDir)), "dotfiles/.pi/agent/APPEND_SYSTEM.md");
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, "global from dotfiles", { mode: 0o644 });
      const link = join(globalDir, "APPEND_SYSTEM.md");
      symlinkSync("../dotfiles/.pi/agent/APPEND_SYSTEM.md", link);
      const saved = await prepare(ctx, params);
      assert.equal(saved.prompt.defaultAppend, "global from dotfiles");
      assert.equal((await prepare(ctx, { ...params, host: "private" })).prompt.defaultAppend, "global from dotfiles");
      const project = join(other, ".pi/APPEND_SYSTEM.md");
      writeFileSync(project, "project");
      assert.equal((await prepare(ctx, params)).prompt.defaultAppend, "project");
      fs.unlinkSync(project);
      symlinkSync(target, project);
      await assert.rejects(prepare(ctx, params), /Unsafe portable append/);
      fs.unlinkSync(project);
      fs.unlinkSync(link);
      symlinkSync(target, link);
      writeFileSync(target, "edited");
      await replay(ctx, params, saved);
      assert.equal((await prepare(ctx, params)).prompt.defaultAppend, "edited");
      fs.unlinkSync(target);
      await assert.rejects(prepare(ctx, params), /Unsafe portable append/);
      writeAgentFile(agents, "scan.v2", "disable-default-append-system: true");
      assert.equal((await prepare(ctx, params)).prompt.defaultAppend, null);
    }));

  it("refuses unsafe global prompt redirects without exposing file names or contents", () =>
    fixture(async ({ ctx, params, globalDir }) => {
      const dir = join(dirname(realpathSync(globalDir)), "dotfiles");
      mkdirSync(dir);
      const link = join(globalDir, "APPEND_SYSTEM.md");
      const target = join(dir, "APPEND_SYSTEM.md");
      const secret = join(dir, "auth.json");
      writeFileSync(secret, "private marker");
      const reject = () => assert.rejects(prepare(ctx, params), (error: Error) =>
        /^Unsafe portable append/.test(error.message) && !error.message.includes(dir) &&
        !error.message.includes("auth.json") && !error.message.includes("private marker"));
      symlinkSync(secret, link);
      await reject();
      fs.unlinkSync(link);
      symlinkSync(target, link);
      symlinkSync(secret, target);
      await reject();
      fs.unlinkSync(target);
      fs.linkSync(secret, target);
      await reject();
      fs.unlinkSync(target);
      writeFileSync(target, "unsafe modes");
      fs.chmodSync(target, 0o666);
      await reject();
      fs.chmodSync(target, 0o600);
      fs.chmodSync(dir, 0o777);
      await reject();
      fs.chmodSync(dir, 0o700);
      fs.unlinkSync(link);
      const alias = join(dirname(dir), "dotfiles-alias");
      symlinkSync(dir, alias);
      symlinkSync(join(alias, "APPEND_SYSTEM.md"), link);
      await reject();
      fs.unlinkSync(link);
      symlinkSync(target, link);
      fs.chmodSync(globalDir, 0o775);
      await reject();
    }));

  it("captures source prompts once and rejects unsupported harness, mode and destination grants", () =>
    fixture(async ({ ctx, params, other, globalDir, agents, set, ssh }) => {
      writeFileSync(join(globalDir, "APPEND_SYSTEM.md"), "global default");
      writeFileSync(join(ctx.cwd, ".pi/APPEND_SYSTEM.md"), "wrong default");
      assert.equal((await prepare(ctx, params)).prompt.defaultAppend, "global default");
      const path = join(other, ".pi/APPEND_SYSTEM.md");
      writeFileSync(path, "source default");
      const request = { ...params, cwd: "/different/project", model: "provider/model" };
      const saved = await prepare(ctx, request);
      assert.equal(saved.model, request.model);
      assert.equal(saved.cwd, request.cwd);
      assert.equal(saved.sessionMode, "lineage-only");
      assert.deepEqual(saved.prompt, { mode: "append", defaultAppend: "source default", role: "alternate" });
      writeFileSync(path, "new default");
      await replay(ctx, request, saved);
      await assert.rejects(replay(ctx, request, { ...saved, builtinTools: ["bash"] }), /changed/);
      await assert.rejects(replay(ctx, request, { ...saved, prompt: { ...saved.prompt, defaultAppend: "modified" } }), /changed/);
      fs.unlinkSync(path);
      symlinkSync(join(globalDir, "trust.json"), path);
      await assert.rejects(prepare(ctx, request), /Unsafe portable append/);
      for (const mode of ["task", "replace", "append"]) {
        writeAgentFile(agents, "scan.v2", "system-prompt: " + mode + "\ndisable-default-append-system: true\nsession-mode: standalone", "persona");
        const next = await prepare(ctx, params);
        assert.equal(next.prompt.defaultAppend, null);
        assert.equal(next.prompt.role, mode === "task" ? null : "persona");
        assert.equal(next.task.includes("persona"), mode === "task");
        assert.equal(next.sessionMode, "standalone");
      }
      for (const host of ["unknown", "user@machine", "constructor", "--proxy", ""]) await assert.rejects(prepare(ctx, { ...params, host }));
      for (const grant of ["session-mode: fork", "cli: agy", "cli: claude", "subagent_hosts: [test]"]) {
        writeAgentFile(agents, "scan.v2", grant);
        await assert.rejects(prepare(ctx, params));
      }
      set({ test: { ...ssh, trustExtensions: true } });
      await assert.rejects(prepare(ctx, params), /Invalid destinations/);
    }));

  it("inventories explicit registry, inherited, sibling and executable assets without shipping machine paths or credentials", () =>
    fixture(async ({ ctx, params, agents, globalDir, set, ssh, sandbox }) => {
      const base = join(agents, ".pi/skills");
      const root = dirname(writeSkillFixture(base, "explicit"));
      writeFileSync(join(root, "run.sh"), "echo safe", { mode: 0o700 });
      const shared = join(base, "shared");
      mkdirSync(shared);
      writeFileSync(join(shared, "helper"), "support");
      writeSkillFixture(join(globalDir, "skills"), "enabled");
      writeSkillFixture(join(globalDir, "skills"), "second");
      writeFileSync(join(agents, ".pi/mcp.json"), JSON.stringify({ mcpServers: { server: { command: "secret-marker" } } }));
      const write = (extra = "") => writeAgentFile(agents, "scan.v2", "skills: [explicit]\nmcp-servers: [server]\n" + extra);
      write();
      const support = { explicit: ["shared"] };
      for (const [inheritSkills, count] of [["none", 1], [["enabled"], 2], ["all", 3]] as const) {
        set({ test: { ...ssh, inheritSkills, support } });
        const saved = await prepare(ctx, params);
        assert.equal(saved.skills.names.length, count);
        assert.ok(saved.skills.files.some(f => f.path === "explicit/run.sh" && f.executable));
        assert.ok(saved.skills.files.some(f => f.path === "shared/helper"));
        assert.deepEqual(saved.builtinTools, []);
        assert.deepEqual(saved.selection?.mcpServers, ["server"]);
        assert.deepEqual(saved.diagnostics, []);
        assert.ok(!JSON.stringify(saved).includes(globalDir));
        assert.ok(!JSON.stringify(saved).includes("secret-marker"));
      }
      writeSkillFixture(join(globalDir, "skills"), "explicit");
      await assert.rejects(prepare(ctx, params), /ambiguous inherited/);
      write("inherit-skills: false");
      assert.deepEqual((await prepare(ctx, params)).skills.names, ["explicit"]);
      set({ test: { ...sandbox, support: { explicit: ["missing"] } } });
      await assert.rejects(prepare(ctx, params));
      set({ test: { ...sandbox, support } });
      const saved = await prepare(ctx, params);
      writeFileSync(join(shared, "helper"), "changed");
      await assert.rejects(replay(ctx, params, saved), /changed/);
      symlinkSync(join(globalDir, "trust.json"), join(shared, "escape"));
      await assert.rejects(prepare(ctx, params), /Unsafe/);
      writeAgentFile(agents, "scan.v2", "mcp-servers: [{ name: server, required: true }]");
      await assert.rejects(prepare(ctx, params), /Mandatory/);
      set({ test: ssh });
      assert.deepEqual((await prepare(ctx, params)).selection?.requiredMcpServers, ["server"]);
    }));
});

const SESSION_HEADER = { type: "session", id: "sess-001", version: 3 };
const MODEL_CHANGE = { type: "model_change", id: "mc-001", parentId: null };
const USER_MSG = {
  type: "message",
  id: "user-001",
  parentId: "mc-001",
  message: {
    role: "user",
    content: [{ type: "text", text: "Hello, plan something" }],
  },
};
const ASSISTANT_MSG = {
  type: "message",
  id: "asst-001",
  parentId: "user-001",
  message: {
    role: "assistant",
    content: [{ type: "text", text: "Here is my plan..." }],
  },
};
const ASSISTANT_MSG_2 = {
  type: "message",
  id: "asst-002",
  parentId: "asst-001",
  message: {
    role: "assistant",
    content: [
      { type: "thinking", thinking: "Let me think..." },
      { type: "text", text: "Updated plan with details." },
    ],
  },
};
const TOOL_RESULT = {
  type: "message",
  id: "tool-001",
  parentId: "asst-001",
  message: {
    role: "toolResult",
    toolCallId: "tc-001",
    toolName: "bash",
    content: [{ type: "text", text: "output here" }],
  },
};

// --- Tests ---

describe("session.ts", () => {
  let dir: string;

  before(() => {
    dir = createTestDir();
  });

  after(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  describe("getLeafId", () => {
    it("returns last entry id", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE, USER_MSG, ASSISTANT_MSG]);
      assert.equal(getLeafId(file), "asst-001");
    });

    it("returns null for empty file", () => {
      const file = join(dir, "empty.jsonl");
      writeFileSync(file, "");
      assert.equal(getLeafId(file), null);
    });
  });

  describe("getNewEntries", () => {
    it("returns entries after a given line", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE, USER_MSG, ASSISTANT_MSG]);
      const entries = getNewEntries(file, 2);
      assert.equal(entries.length, 2);
      assert.equal(entries[0].id, "user-001");
      assert.equal(entries[1].id, "asst-001");
    });

    it("returns empty array when no new entries", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE]);
      const entries = getNewEntries(file, 2);
      assert.equal(entries.length, 0);
    });

    it("countSessionEntryLines matches getNewEntries(0).length without parsing", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE, USER_MSG, ASSISTANT_MSG]);
      assert.equal(countSessionEntryLines(file), getNewEntries(file, 0).length);
      assert.equal(countSessionEntryLines(file), 4);
    });

    it("countSessionEntryLines ignores blank lines and returns 0 for missing files", () => {
      const file = join(dir, "blanks.jsonl");
      writeFileSync(file, JSON.stringify({ type: "session", id: "x" }) + "\n\n\n");
      assert.equal(countSessionEntryLines(file), 1);
      assert.equal(countSessionEntryLines(join(dir, "does-not-exist.jsonl")), 0);
    });
  });

  describe("getSessionId / resolveSessionFileById", () => {
    function writeSession(d: string, fname: string, id: string): string {
      const p = join(d, fname);
      writeFileSync(p, JSON.stringify({ type: "session", id, version: 3 }) + "\n");
      return p;
    }

    // The resolver caches an id→file index per root; reset it so each test
    // builds a fresh index from the current on-disk state.
    beforeEach(() => {
      resetSessionIndexCache();
    });

    it("reads the header id from a session file", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE, USER_MSG]);
      assert.equal(getSessionId(file), "sess-001");
    });

    it("returns null for a file without a session header", () => {
      const file = createSessionFile(dir, [USER_MSG]);
      assert.equal(getSessionId(file), null);
    });

    it("resolves a session file by exact id under the root", () => {
      const a = writeSession(dir, "a.jsonl", "019f-aaaa");
      writeSession(dir, "b.jsonl", "019f-bbbb");
      assert.equal(resolveSessionFileById("019f-aaaa", dir), a);
    });

    it("resolves a session file by id prefix", () => {
      const a = writeSession(dir, "p.jsonl", "019f-prefix-match");
      assert.equal(resolveSessionFileById("019f-prefix", dir), a);
    });

    it("returns null when no session matches", () => {
      writeSession(dir, "c.jsonl", "abc");
      assert.equal(resolveSessionFileById("zzz", dir), null);
    });

    it("picks up newly added sessions on repeat calls without a reset", () => {
      // Prime the index (first call builds it).
      writeSession(dir, "first.jsonl", "id-first");
      assert.equal(resolveSessionFileById("id-first", dir) !== null, true);
      // Add a new session AFTER the index was built — no reset. The resolver's
      // cheap refresh should index it.
      const b = writeSession(dir, "second.jsonl", "id-second");
      assert.equal(resolveSessionFileById("id-second", dir), b);
    });
  });

  describe("subagent loadout snapshot", () => {
    const legacySample: SubagentLoadout = {
      agent: "implementer",
      toolAllowlist: "read,write,edit,custom_tool,web_search,subagent,subagent_message,subagents_list,ask_question",
      extensionPaths: ["/extensions/custom-tool.ts", "/extensions/web-search.ts"],
      model: "openrouter/z-ai/glm-5.2",
      thinking: "medium",
      systemPromptMode: "append",
      identity: "You are an implementer agent.",
      spawnable: ["inspector", "analyst"],
      autoExit: true,
      cwd: "/work/dir",
      agentDir: "/home/u/.pi/agent",
    };
    const versionedSample: SubagentLoadout = {
      version: 1,
      capabilityMode: "extension-grants",
      agent: "researcher",
      builtinTools: ["read", "grep"],
      extensionPaths: ["/extensions/web-search.ts", "/extensions/codex-search.ts"],
      grantSpawning: true,
      model: "cursor/research-model",
      thinking: "high",
      systemPromptMode: "replace",
      identity: "You are a researcher agent.",
      spawnable: ["scout"],
      autoExit: true,
      cwd: "/work/research",
      agentDir: "/home/u/.pi/agent",
    };
    const versionTwoSample: SubagentLoadout = {
      ...versionedSample,
      version: 2,
      capabilityMode: "mcp-capabilities",
      builtinTools: ["read", "codemode"],
      mcpServerReferences: [{
        name: "docs",
        source: "/home/u/.pi/agent/mcp.json",
        scope: "global",
        digest: "a".repeat(64),
      }],
      mcpSupportTools: ["codemode", "tool-search"],
    };
    const versionThreeSample: SubagentLoadout = {
      ...versionTwoSample,
      version: 3,
      capabilityMode: "registry-capabilities",
      mcpServerReferences: [{
        name: "docs",
        source: "/home/u/.pi/agent/agents/.pi/mcp.json",
        scope: "global-registry",
        digest: "b".repeat(64),
      }],
      skillPaths: ["/home/u/.pi/agent/agents/.pi/skills/review/SKILL.md"],
      inheritSkills: false,
    };

    it("accepts only original or exact APPEND_SYSTEM extensions on v2/v3 append snapshots", () => {
      const sf = join(dir, "default-append.jsonl");
      for (const sample of [legacySample, versionedSample, versionTwoSample, versionThreeSample]) {
        const original = { ...sample, systemPromptMode: "append" as const };
        writeSubagentLoadout(sf, original);
        assert.deepEqual(readSubagentLoadout(sf), original);
        const extended = { ...original, defaultAppendSystem: "Saved\n" };
        writeSubagentLoadout(sf, extended);
        if (!("version" in original) || original.version === 1) {
          assert.equal(readSubagentLoadout(sf), null);
          continue;
        }
        assert.deepEqual(readSubagentLoadout(sf), extended);
        for (const invalid of [
          { ...extended, defaultAppendSystem: null },
          { ...extended, defaultAppendSystem: false },
          { ...extended, extra: true },
          { ...extended, model: undefined },
          { ...extended, systemPromptMode: "replace" },
          { ...extended, systemPromptMode: null, identity: null },
        ]) {
          writeFileSync(loadoutSidecarPath(sf), JSON.stringify(invalid));
          assert.equal(readSubagentLoadout(sf), null);
        }
      }
    });

    it("round-trips version 3 registry snapshots", () => {
      const sf = join(dir, "version-three.jsonl");
      writeSubagentLoadout(sf, versionThreeSample);
      assert.deepEqual(readSubagentLoadout(sf), versionThreeSample);
      const projectRegistry = {
        ...versionThreeSample,
        mcpServerReferences: [{ ...versionThreeSample.mcpServerReferences[0], scope: "project-registry" }],
        skillPaths: [],
        inheritSkills: true,
      };
      writeSubagentLoadout(sf, projectRegistry as SubagentLoadout);
      assert.deepEqual(readSubagentLoadout(sf), projectRegistry);
    });

    it("rejects malformed version-3 skill and registry state and registry scopes in version 2", () => {
      const cases = [
        { ...versionThreeSample, skillPaths: undefined },
        { ...versionThreeSample, inheritSkills: undefined },
        { ...versionThreeSample, inheritSkills: "false" },
        { ...versionThreeSample, skillPaths: ["relative/SKILL.md"] },
        { ...versionThreeSample, skillPaths: ["/skills/a/SKILL.md", "/skills/a/SKILL.md"] },
        { ...versionThreeSample, skillPaths: ["/skills/../skills/a/SKILL.md"] },
        { ...versionThreeSample, skillPaths: "/skills/a/SKILL.md" },
        { ...versionThreeSample, capabilityMode: "mcp-capabilities" },
        { ...versionThreeSample, unexpected: true },
        { ...versionThreeSample, mcpServerReferences: [{
          ...versionThreeSample.mcpServerReferences[0],
          scope: "registry",
        }] },
        { ...versionTwoSample, mcpServerReferences: versionThreeSample.mcpServerReferences },
        { ...versionTwoSample, skillPaths: [], inheritSkills: true },
      ];
      for (const [index, value] of cases.entries()) {
        const sf = join(dir, `invalid-v3-${index}.jsonl`);
        writeFileSync(sf + ".loadout.json", JSON.stringify(value), "utf8");
        assert.equal(readSubagentLoadout(sf), null, `expected version-3 case ${index} to fail closed`);
      }
    });

    it("writes the versioned sidecar next to the session file", () => {
      const sf = join(dir, "s1.jsonl");
      writeSubagentLoadout(sf, versionTwoSample);
      assert.equal(loadoutSidecarPath(sf), sf + ".loadout.json");
      assert.ok(existsSync(sf + ".loadout.json"));
    });

    it("round-trips version 2, version 1, and valid legacy strict loadouts", () => {
      for (const [name, sample] of [
        ["version-two", versionTwoSample],
        ["version-one", versionedSample],
        ["legacy", legacySample],
      ] as const) {
        const sf = join(dir, `${name}.jsonl`);
        writeSubagentLoadout(sf, sample);
        assert.deepEqual(readSubagentLoadout(sf), sample);
      }
    });

    it("reads version-1 and legacy strict sidecars without rewriting their bytes", () => {
      for (const [name, sample] of [
        ["version-one-preserved", versionedSample],
        ["legacy-preserved", legacySample],
      ] as const) {
        const sf = join(dir, `${name}.jsonl`);
        const original = JSON.stringify(sample, null, 2) + "\n";
        writeFileSync(loadoutSidecarPath(sf), original, "utf8");
        assert.deepEqual(readSubagentLoadout(sf), sample);
        assert.equal(readFileSync(loadoutSidecarPath(sf), "utf8"), original);
      }
    });

    it("returns null when the sidecar is absent", () => {
      assert.equal(readSubagentLoadout(join(dir, "missing.jsonl")), null);
    });

    it("rejects corrupt, unknown, incomplete, and mixed snapshot modes", () => {
      const corrupt = join(dir, "corrupt.jsonl");
      writeFileSync(corrupt + ".loadout.json", "not json{", "utf8");
      assert.equal(readSubagentLoadout(corrupt), null);

      const cases = [
        { ...versionedSample, version: 2 },
        { ...versionedSample, capabilityMode: "strict-tools" },
        { ...versionedSample, capabilityMode: undefined },
        { ...versionedSample, toolAllowlist: "read" },
        { ...legacySample, version: 1 },
        { ...legacySample, extensionPaths: undefined },
        { ...legacySample, autoExit: "yes" },
        { ...legacySample, toolAllowlist: null },
        { ...versionedSample, unexpected: true },
        { ...versionTwoSample, capabilityMode: "extension-grants" },
        { ...versionTwoSample, mcpServerReferences: undefined },
        { ...versionTwoSample, mcpSupportTools: ["tool-search", "codemode"] },
        { ...versionTwoSample, toolAllowlist: "read" },
      ];
      for (const [index, value] of cases.entries()) {
        const sf = join(dir, `invalid-mode-${index}.jsonl`);
        writeFileSync(sf + ".loadout.json", JSON.stringify(value), "utf8");
        assert.equal(readSubagentLoadout(sf), null, `expected case ${index} to fail closed`);
      }
    });

    it("rejects malformed built-ins and versioned extension paths", () => {
      const cases = [
        { builtinTools: ["read", "unknown"] },
        { builtinTools: ["read", "read"] },
        { builtinTools: "read" },
        { extensionPaths: ["relative/extension.ts"] },
        { extensionPaths: ["/extensions/a.ts", "/extensions/a.ts"] },
        { extensionPaths: ["/extensions/../extensions/a.ts"] },
      ];
      for (const [index, overrides] of cases.entries()) {
        const sf = join(dir, `invalid-capability-${index}.jsonl`);
        writeFileSync(
          sf + ".loadout.json",
          JSON.stringify({ ...versionedSample, ...overrides }),
          "utf8",
        );
        assert.equal(readSubagentLoadout(sf), null, `expected case ${index} to fail closed`);
      }
    });

    it("rejects malformed, duplicate, noncanonical, and inconsistent version-2 capability state", () => {
      const cases = [
        { ...versionTwoSample, mcpServerReferences: [
          ...versionTwoSample.mcpServerReferences,
          ...versionTwoSample.mcpServerReferences,
        ] },
        { ...versionTwoSample, mcpServerReferences: [{
          ...versionTwoSample.mcpServerReferences[0],
          source: "relative/mcp.json",
        }] },
        { ...versionTwoSample, mcpServerReferences: [{
          ...versionTwoSample.mcpServerReferences[0],
          digest: "A".repeat(64),
        }] },
        { ...versionTwoSample, mcpServerReferences: [{
          ...versionTwoSample.mcpServerReferences[0],
          config: { command: "must-not-persist" },
        }] },
        { ...versionTwoSample, mcpSupportTools: ["unknown"] },
        { ...versionTwoSample, mcpServerReferences: [], mcpSupportTools: ["codemode"] },
      ];
      for (const [index, value] of cases.entries()) {
        const sf = join(dir, `invalid-v2-capability-${index}.jsonl`);
        writeFileSync(sf + ".loadout.json", JSON.stringify(value), "utf8");
        assert.equal(readSubagentLoadout(sf), null, `expected version-2 case ${index} to fail closed`);
      }
    });

    it("rejects inconsistent nesting in both snapshot modes", () => {
      const cases = [
        { ...versionedSample, grantSpawning: false },
        { ...versionedSample, spawnable: null },
        { ...versionedSample, spawnable: [] },
        { ...versionedSample, spawnable: ["   "] },
        { ...legacySample, spawnable: null },
        { ...legacySample, spawnable: [] },
        { ...legacySample, toolAllowlist: "read,subagent,ask_question" },
        { ...legacySample, toolAllowlist: "read,ask_question" },
      ];

      for (const [index, value] of cases.entries()) {
        const sf = join(dir, `spawn-mismatch-${index}.jsonl`);
        writeFileSync(sf + ".loadout.json", JSON.stringify(value), "utf8");
        assert.equal(readSubagentLoadout(sf), null, `expected case ${index} to fail closed`);
      }
    });
  });

  describe("subagent name registry", () => {
    it("registers and resolves a name to its session file", () => {
      const adir = join(dir, "art-1");
      registerName(adir, "implementer", { sessionFile: "/s/implementer.jsonl", sessionId: "id-implementer" });
      const entry = resolveNameInRegistry(adir, "implementer");
      assert.deepEqual(entry, { sessionFile: "/s/implementer.jsonl", sessionId: "id-implementer" });
      assert.ok(existsSync(nameRegistryPath(adir)));
    });

    it("accumulates multiple names and overwrites on re-register", () => {
      const adir = join(dir, "art-2");
      registerName(adir, "inspector", { sessionFile: "/s/inspector.jsonl", sessionId: "id-inspector" });
      registerName(adir, "inspector-2", { sessionFile: "/s/inspector2.jsonl", sessionId: "id-inspector2" });
      const reg = readNameRegistry(adir);
      assert.deepEqual(Object.keys(reg).sort(), ["inspector", "inspector-2"]);
      // Overwrite inspector with a new session file.
      registerName(adir, "inspector", { sessionFile: "/s/inspector-new.jsonl", sessionId: "id-inspector-new" });
      assert.equal(resolveNameInRegistry(adir, "inspector")!.sessionFile, "/s/inspector-new.jsonl");
    });

    it("returns null for unknown names and {} for a missing/corrupt registry", () => {
      const adir = join(dir, "art-3");
      assert.equal(resolveNameInRegistry(adir, "nope"), null);
      assert.deepEqual(readNameRegistry(adir), {});
      mkdirSync(adir, { recursive: true });
      writeFileSync(nameRegistryPath(adir), "not json{", "utf8");
      assert.deepEqual(readNameRegistry(adir), {});
    });

    it("persists special property names without mutating the registry prototype", () => {
      const adir = join(dir, "art-special-name");
      const entry = { sessionFile: "/s/proto.jsonl", sessionId: "id-proto" };
      registerName(adir, "__proto__", entry);

      const registry = readNameRegistry(adir);
      assert.deepEqual(Object.keys(registry), ["__proto__"]);
      assert.deepEqual(resolveNameInRegistry(adir, "__proto__"), entry);
      assert.equal(Object.getPrototypeOf(registry), Object.prototype);
    });
  });

  it("binds an SSH name to one parent, target and opaque session, never a path", () => {
    const adir = join(dir, "art-ssh");
    const entry = {
      harness: "ssh" as const, host: "lab", agent: "reader", parentId: "parent", profileFrom: "/project",
      endpoint: "78c10854-48ea-4058-8fcc-32b696deac9f", sessionId: "625f8d08-d20e-4454-b26f-cc85dfc29ab3",
      defaultAppend: "original", cwd: null, model: "fixture/test", digest: "a".repeat(64),
    };
    assert.ok(registerName(adir, "ssh-child", entry));
    assert.deepEqual(resolveNameInRegistry(adir, "ssh-child"), entry);
    for (const bad of [{ host: "-o" }, { sessionId: "/sessions/child.jsonl" }, { agent: "" }, { parentId: "" },
      { endpoint: "wrong" }, { profileFrom: "../project" }, { digest: "" }, { defaultAppend: 0 },
      { sessionFile: "/local" }, { stateFile: "/remote" }, { task: "must not persist" }]) {
      assert.equal(registerName(adir, "test", { ...entry, ...bad } as any), false);
    }
    assert.deepEqual(Object.keys(readNameRegistry(adir)), ["ssh-child"]);
  });

  it("keeps sandbox replay separate from local paths and SSH endpoints", () => {
    const adir = join(dir, "art-guest");
    const entry = {
      harness: "sandbox" as const, host: "guest", agent: "reader", parentId: "parent", profileFrom: null,
      workspace: "b".repeat(32), sessionId: "625f8d08-d20e-4454-b26f-cc85dfc29ab3",
      defaultAppend: "original", cwd: null, model: "fixture/test", digest: "a".repeat(64),
    };
    assert.ok(registerName(adir, "reader", entry));
    for (const bad of [{ workspace: "empty" }, { workspace: "../a" }, { sessionFile: "/host" }, { harness: "ssh" }]) {
      assert.equal(registerName(adir, "reader", { ...entry, ...bad } as any), false);
    }
    assert.deepEqual(resolveNameInRegistry(adir, "reader"), entry);
  });

  describe("AGY registry entries", () => {
    it("round-trips tagged AGY entries without changing legacy Pi entries", () => {
      const adir = join(dir, "art-agy");
      const piEntry = { sessionFile: "/sessions/pi.jsonl", sessionId: "pi-id" };
      const agyEntry = { harness: "agy" as const, stateFile: "/artifacts/agy/state.json" };
      registerName(adir, "pi-child", piEntry);
      registerName(adir, "agy-child", agyEntry);
      assert.deepEqual(resolveNameInRegistry(adir, "pi-child"), piEntry);
      assert.deepEqual(resolveNameInRegistry(adir, "agy-child"), agyEntry);
    });

    it("rejects mixed or malformed registry entries fail-closed", () => {
      const adir = join(dir, "art-agy-invalid");
      mkdirSync(adir, { recursive: true });
      writeFileSync(nameRegistryPath(adir), JSON.stringify({
        child: { harness: "agy", stateFile: "relative.json", sessionFile: "/bad" },
      }));
      assert.deepEqual(readNameRegistry(adir), {});
    });
  });

  describe("findLastAssistantMessage", () => {
    it("finds last assistant text", () => {
      const entries = [USER_MSG, ASSISTANT_MSG, ASSISTANT_MSG_2] as any[];
      const text = findLastAssistantMessage(entries);
      assert.equal(text, "Updated plan with details.");
    });

    it("skips thinking blocks, gets text only", () => {
      const entries = [ASSISTANT_MSG_2] as any[];
      const text = findLastAssistantMessage(entries);
      assert.equal(text, "Updated plan with details.");
    });

    it("skips tool results", () => {
      const entries = [ASSISTANT_MSG, TOOL_RESULT] as any[];
      const text = findLastAssistantMessage(entries);
      assert.equal(text, "Here is my plan...");
    });

    it("returns null when no assistant messages", () => {
      const entries = [USER_MSG] as any[];
      assert.equal(findLastAssistantMessage(entries), null);
    });

    it("returns null for empty array", () => {
      assert.equal(findLastAssistantMessage([]), null);
    });

    it("skips empty assistant messages and returns real content above", () => {
      const realMsg = {
        type: "message",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Real summary content." }],
        },
      };
      const emptyMsg = {
        type: "message",
        message: {
          role: "assistant",
          content: [],
        },
      };
      const entries = [realMsg, emptyMsg] as any[];
      assert.equal(findLastAssistantMessage(entries), "Real summary content.");
    });

    it("surfaces errorMessage when last assistant ended with stopReason=error and no text", () => {
      // Reproduces the overload-exhaustion case: an earlier turn looked
      // normal, then the provider went 529 and auto-retry gave up. Without
      // the errorMessage fallback we'd return the stale earlier summary and
      // the orchestrator would believe the subagent completed.
      const earlierGood = {
        type: "message",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Investigating the bug..." }],
        },
      };
      const overloadError = {
        type: "message",
        message: {
          role: "assistant",
          content: [],
          stopReason: "error",
          errorMessage: "Anthropic 529 Overloaded after 3 retries",
        },
      };
      const entries = [earlierGood, overloadError] as any[];
      assert.equal(
        findLastAssistantMessage(entries),
        "Subagent error: Anthropic 529 Overloaded after 3 retries",
      );
    });

    it("prefers text content even when an error stopReason is set", () => {
      // If the model produced text before the error (rare but possible), we
      // prefer the actual content over the synthetic error fallback.
      const msg = {
        type: "message",
        message: {
          role: "assistant",
          content: [{ type: "text", text: "Here is partial output." }],
          stopReason: "error",
          errorMessage: "stream interrupted",
        },
      };
      assert.equal(findLastAssistantMessage([msg] as any[]), "Here is partial output.");
    });

    it("does not invent a summary for a stop=error message with no errorMessage", () => {
      const msg = {
        type: "message",
        message: {
          role: "assistant",
          content: [],
          stopReason: "error",
        },
      };
      assert.equal(findLastAssistantMessage([msg] as any[]), null);
    });

    it("extracts provider evidence only from the final assistant error", () => {
      const oldError = {
        type: "message",
        message: { role: "assistant", content: [], stopReason: "error", errorMessage: "429 quota" },
      };
      const success = {
        type: "message",
        message: { role: "assistant", content: [{ type: "text", text: "recovered" }], stopReason: "stop" },
      };
      assert.equal(findLastAssistantProviderError([oldError, success] as any[]), null);
      assert.equal(findLastAssistantProviderError([success, oldError] as any[]), "429 quota");
    });
  });

  describe("appendBranchSummary", () => {
    it("appends valid branch_summary entry", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, USER_MSG, ASSISTANT_MSG]);
      const id = appendBranchSummary(file, "user-001", "asst-001", "The plan was created.");

      assert.ok(id, "should return an id");
      assert.equal(typeof id, "string");

      // Read back and verify
      const lines = readFileSync(file, "utf8").trim().split("\n");
      assert.equal(lines.length, 4); // 3 original + 1 summary

      const summary = JSON.parse(lines[3]);
      assert.equal(summary.type, "branch_summary");
      assert.equal(summary.id, id);
      assert.equal(summary.parentId, "user-001");
      assert.equal(summary.fromId, "asst-001");
      assert.equal(summary.summary, "The plan was created.");
      assert.ok(summary.timestamp);
    });

    it("uses branchPointId as fromId fallback", () => {
      const file = createSessionFile(dir, [SESSION_HEADER]);
      appendBranchSummary(file, "branch-pt", null, "summary");

      const lines = readFileSync(file, "utf8").trim().split("\n");
      const summary = JSON.parse(lines[1]);
      assert.equal(summary.fromId, "branch-pt");
    });
  });

  describe("copySessionFile", () => {
    it("creates a copy with different path", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, USER_MSG]);
      const copyDir = join(dir, "copies");
      mkdirSync(copyDir, { recursive: true });
      const copy = copySessionFile(file, copyDir);

      assert.notEqual(copy, file);
      assert.ok(copy.endsWith(".jsonl"));
      assert.equal(readFileSync(copy, "utf8"), readFileSync(file, "utf8"));
    });
  });

  describe("seedSubagentSessionFile", () => {
    it("creates a lineage-only child session with parent linkage and no copied turns", () => {
      const parentFile = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE, USER_MSG, ASSISTANT_MSG]);
      const childFile = join(dir, "lineage-child.jsonl");

      seedSubagentSessionFile({
        mode: "lineage-only",
        parentSessionFile: parentFile,
        childSessionFile: childFile,
        childCwd: "/tmp/child-cwd",
      });

      const lines = readFileSync(childFile, "utf8").trim().split("\n");
      assert.equal(lines.length, 1);

      const header = JSON.parse(lines[0]);
      assert.equal(header.type, "session");
      assert.equal(header.parentSession, parentFile);
      assert.equal(header.cwd, "/tmp/child-cwd");
    });

    it("creates a forked child session with copied context before the triggering user turn", () => {
      const parentFile = createSessionFile(dir, [SESSION_HEADER, MODEL_CHANGE, USER_MSG, ASSISTANT_MSG]);
      const childFile = join(dir, "fork-child.jsonl");

      seedSubagentSessionFile({
        mode: "fork",
        parentSessionFile: parentFile,
        childSessionFile: childFile,
        childCwd: "/tmp/fork-child-cwd",
      });

      const entries = readFileSync(childFile, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      assert.equal(entries.length, 2);
      assert.equal(entries[0].type, "session");
      assert.equal(entries[0].parentSession, parentFile);
      assert.equal(entries[0].cwd, "/tmp/fork-child-cwd");
      assert.equal(entries[1].type, "model_change");
      assert.equal(entries.some((entry) => entry.type === "session" && entry.parentSession !== parentFile), false);
      assert.equal(entries.some((entry) => entry.type === "message"), false);
    });
  });

  describe("mergeNewEntries", () => {
    it("appends new entries from source to target", () => {
      // Source starts with same base (2 entries), then has 1 new entry
      const sourceFile = join(dir, "merge-source.jsonl");
      const targetFile = join(dir, "merge-target.jsonl");
      writeFileSync(
        sourceFile,
        [SESSION_HEADER, USER_MSG, ASSISTANT_MSG].map((e) => JSON.stringify(e)).join("\n") + "\n",
      );
      writeFileSync(
        targetFile,
        [SESSION_HEADER, USER_MSG].map((e) => JSON.stringify(e)).join("\n") + "\n",
      );

      // Merge entries after line 2 (the shared base)
      const merged = mergeNewEntries(sourceFile, targetFile, 2);
      assert.equal(merged.length, 1);
      assert.equal(merged[0].id, "asst-001");

      // Target should now have 3 entries
      const targetLines = readFileSync(targetFile, "utf8").trim().split("\n");
      assert.equal(targetLines.length, 3);
    });
  });

  describe("summarizeSessionStats", () => {
    const asstWithUsage = (id: string, opts: {
      model?: string;
      tools?: string[];
      usage?: Record<string, unknown>;
    }) => ({
      type: "message",
      id,
      parentId: "user-001",
      message: {
        role: "assistant",
        ...(opts.model ? { model: opts.model } : {}),
        content: [
          { type: "text", text: "ok" },
          ...(opts.tools ?? []).map((name, i) => ({ type: "toolCall", name, id: `${id}-tc${i}` })),
        ],
        ...(opts.usage ? { usage: opts.usage } : {}),
      },
    });

    it("aggregates tokens/cost cumulatively and tracks last context size", () => {
      const file = createSessionFile(dir, [
        SESSION_HEADER,
        { type: "model_change", id: "mc-001", parentId: null, modelId: "claude-sonnet-4-6" },
        USER_MSG,
        asstWithUsage("a1", {
          tools: ["read", "grep"],
          usage: { input: 100, output: 50, cacheRead: 1000, cacheWrite: 200, totalTokens: 1350, cost: { total: 0.01 } },
        }),
        asstWithUsage("a2", {
          tools: ["write"],
          usage: { input: 30, output: 70, cacheRead: 2000, cacheWrite: 0, totalTokens: 3500, cost: { total: 0.02 } },
        }),
      ]);
      const stats = summarizeSessionStats(file)!;
      assert.equal(stats.model, "claude-sonnet-4-6");
      assert.equal(stats.toolCount, 3);
      assert.equal(stats.inputTokens, 130);
      assert.equal(stats.outputTokens, 120);
      assert.equal(stats.cacheReadTokens, 3000);
      assert.equal(stats.cacheWriteTokens, 200);
      // contextTokens is the LAST assistant turn's totalTokens, not the sum.
      assert.equal(stats.contextTokens, 3500);
      assert.ok(Math.abs(stats.cost - 0.03) < 1e-9);
    });

    it("prefers per-message model over model_change", () => {
      const file = createSessionFile(dir, [
        SESSION_HEADER,
        { type: "model_change", id: "mc-001", parentId: null, modelId: "claude-haiku-4-5" },
        asstWithUsage("a1", { model: "claude-sonnet-4-6", usage: { totalTokens: 10, cost: { total: 0 } } }),
      ]);
      assert.equal(summarizeSessionStats(file)!.model, "claude-sonnet-4-6");
    });

    it("captures provider from model_change", () => {
      const file = createSessionFile(dir, [
        SESSION_HEADER,
        { type: "model_change", id: "mc-001", parentId: null, provider: "anthropic", modelId: "claude-opus-5-5" },
        asstWithUsage("a1", { usage: { totalTokens: 10, cost: { total: 0 } } }),
      ]);
      const stats = summarizeSessionStats(file)!;
      assert.equal(stats.model, "claude-opus-5-5");
      assert.equal(stats.provider, "anthropic");
    });

    it("prefers per-message provider over model_change", () => {
      const file = createSessionFile(dir, [
        SESSION_HEADER,
        { type: "model_change", id: "mc-001", parentId: null, provider: "openai", modelId: "gpt-5" },
        {
          type: "message",
          id: "a1",
          parentId: "user-001",
          message: {
            role: "assistant",
            provider: "anthropic",
            model: "claude-opus-5-5",
            content: [{ type: "text", text: "ok" }],
          },
        },
      ]);
      const stats = summarizeSessionStats(file)!;
      assert.equal(stats.model, "claude-opus-5-5");
      assert.equal(stats.provider, "anthropic");
    });

    it("returns null provider when the session records none", () => {
      const file = createSessionFile(dir, [
        SESSION_HEADER,
        { type: "model_change", id: "mc-001", parentId: null, modelId: "claude-sonnet-4-6" },
        asstWithUsage("a1", { model: "claude-sonnet-4-6", usage: { totalTokens: 10, cost: { total: 0 } } }),
      ]);
      assert.equal(summarizeSessionStats(file)!.provider, null);
    });

    it("handles missing usage gracefully", () => {
      const file = createSessionFile(dir, [SESSION_HEADER, USER_MSG, ASSISTANT_MSG]);
      const stats = summarizeSessionStats(file)!;
      assert.equal(stats.toolCount, 0);
      assert.equal(stats.inputTokens, 0);
      assert.equal(stats.cost, 0);
      assert.equal(stats.contextTokens, 0);
    });

    it("returns null for an unreadable file", () => {
      assert.equal(summarizeSessionStats(join(dir, "does-not-exist.jsonl")), null);
    });
  });
});

describe("status.ts", () => {
  it("parses strict config objects", () => {
    const disabled = parseStatusConfig({ status: { enabled: false } });

    assert.deepEqual(disabled, {
      enabled: false,
      lineLimit: 4,
    });
  });

  it("loads a valid config file", () => {
    const examplePath = fileURLToPath(new URL("../config.json.example", import.meta.url));
    const config = loadStatusConfig(examplePath);

    assert.deepEqual(config, {
      enabled: true,
      lineLimit: 4,
    });
  });

  it("loads the shared example when local config is absent", () => {
    withTempDir((dir) => {
      const examplePath = join(dir, "config.json.example");
      writeFileSync(
        examplePath,
        JSON.stringify({ status: { enabled: true } }, null, 2) + "\n",
      );

      const config = loadStatusConfig(join(dir, "config.json"), examplePath);

      assert.deepEqual(config, {
        enabled: true,
        lineLimit: 4,
      });
    });
  });

  it("fails fast for invalid config shapes", () => {
    assert.throws(
      () => parseStatusConfig({ status: { enabled: "false" } }),
      /status\.enabled must be a boolean/,
    );
    assert.throws(
      () => parseStatusConfig({ status: { enabled: true, defaultCadenceSeconds: 60 } }),
      /status has unsupported key\(s\): defaultCadenceSeconds/,
    );
  });

  it("reports when neither local nor shared config exists", () => {
    withTempDir((dir) => {
      assert.throws(
        () => loadStatusConfig(join(dir, "config.json"), join(dir, "config.json.example")),
        /Missing subagent status config\. Expected .*config\.json.*or.*config\.json\.example/,
      );
    });
  });

  it("reports invalid JSON from the shared example path", () => {
    withTempDir((dir) => {
      const examplePath = join(dir, "config.json.example");
      writeFileSync(examplePath, "{\n");

      assert.throws(
        () => loadStatusConfig(join(dir, "config.json"), examplePath),
        /Invalid JSON in subagent config .*config\.json\.example/,
      );
    });
  });

  it("fails on invalid local config instead of falling back to the shared example", () => {
    withTempDir((dir) => {
      const configPath = join(dir, "config.json");
      const examplePath = join(dir, "config.json.example");
      writeFileSync(configPath, "{\n");
      writeFileSync(
        examplePath,
        JSON.stringify({ status: { enabled: true } }, null, 2) + "\n",
      );

      assert.throws(
        () => loadStatusConfig(configPath, examplePath),
        /Invalid JSON in subagent config .*config\.json/,
      );
    });
  });

  it("keeps a missing snapshot as starting until the fixed watchdog threshold", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, { snapshot: "missing" }, 1_000);

    const preStall = classifyStatus(state, 60_999);
    assert.equal(preStall.kind, "starting");
    assert.equal(preStall.statusLabel, null);
    const stalled = classifyStatus(state, 61_000);
    assert.equal(stalled.kind, "stalled");
    assert.equal(stalled.statusLabel, "no activity");
  });

  it("labels stalled invalid and missing snapshots without echoing raw error text", () => {
    const rawError = "phase must be secret-provider-value\ncall-xyz";
    let invalid = createStatusState({ source: "pi", startTimeMs: 0 });
    invalid = observeStatus(invalid, { snapshot: "invalid", snapshotError: rawError, snapshotField: "phase" }, 1_000);

    const preStall = classifyStatus(invalid, 60_999);
    assert.equal(preStall.kind, "starting");
    assert.equal(preStall.statusLabel, null);
    assert.equal(formatStatusLine("Worker", preStall), "Worker running 1m, starting.");

    const advanced = advanceStatusState(invalid, 61_000);
    assert.equal(advanced.transition, "stalled");
    assert.equal(advanced.snapshot.kind, "stalled");
    assert.equal(advanced.snapshot.statusLabel, "invalid activity");
    const statusLine = formatStatusLine("Worker", advanced.snapshot);
    const transitionLine = formatTransitionLine("Worker", advanced.snapshot, "stalled");
    assert.equal(statusLine, "Worker running 1m, stalled 1m (invalid activity: phase).");
    assert.equal(transitionLine, statusLine);

    const testApi = (subagentsModule as any).__test__;
    const widgetLabel = testApi.formatWidgetRightLabel(advanced.snapshot);
    assert.equal(widgetLabel, " stalled · invalid activity 1m ");
    for (const line of [statusLine, transitionLine, widgetLabel]) {
      assert.doesNotMatch(line, /secret|call-xyz|must be|\n/);
      assert.ok(line.length <= 120);
    }

    // A non-identifier field is never displayed.
    let unsafe = createStatusState({ source: "pi", startTimeMs: 0 });
    unsafe = observeStatus(unsafe, { snapshot: "invalid", snapshotField: "bad field\nvalue" }, 1_000);
    assert.equal(
      formatStatusLine("Worker", classifyStatus(unsafe, 61_000)),
      "Worker running 1m, stalled 1m (invalid activity).",
    );

    let missing = createStatusState({ source: "pi", startTimeMs: 0 });
    missing = observeStatus(missing, { snapshot: "missing" }, 1_000);
    const missingSnapshot = classifyStatus(missing, 61_000);
    assert.equal(formatStatusLine("Worker", missingSnapshot), "Worker running 1m, stalled 1m (no activity).");
    assert.equal(testApi.formatWidgetRightLabel(missingSnapshot), " stalled · no activity 1m ");
  });

  it("labels invalid snapshots only after a healthy snapshot ages into stalled", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
    }, 5_000);
    state = advanceStatusState(state, 6_000).nextState;
    state = observeStatus(state, { snapshot: "invalid", snapshotField: "sequence" }, 10_000);

    const preStall = classifyStatus(state, 69_999);
    assert.equal(preStall.kind, "active");
    assert.equal(preStall.statusLabel, null);

    const advanced = advanceStatusState(state, 70_000);
    assert.equal(advanced.transition, "stalled");
    assert.equal(advanced.snapshot.statusLabel, "invalid activity");
    assert.match(formatStatusLine("Worker", advanced.snapshot), /stalled 1m \(invalid activity: sequence\)\.$/);

    // wrong-id keeps its existing pre-stall label.
    let wrongId = observeStatus(state, { snapshot: "wrong-id" }, 10_000);
    wrongId = { ...wrongId, snapshotProblemSinceMs: 10_000 };
    assert.equal(classifyStatus(wrongId, 20_000).statusLabel, "wrong activity id");
    assert.equal(classifyStatus(wrongId, 70_000).statusLabel, "wrong activity id");
  });

  it("classifies active snapshots without aging into stalled", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
      latestEvent: "tool_execution_start",
    }, 5_000);

    const snapshot = classifyStatus(state, 240_000);
    assert.equal(snapshot.kind, "active");
    assert.equal(snapshot.activityLabel, "bash");
    assert.equal(snapshot.activeDurationText, "3m");
  });

  it("classifies waiting snapshots as healthy idle without becoming stalled", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 10_000,
      sequence: 1,
      phase: "waiting",
      waitingSince: 10_000,
      latestEvent: "agent_end",
    }, 10_000);

    const snapshot = classifyStatus(state, 240_000);
    assert.equal(snapshot.kind, "waiting");
    assert.equal(snapshot.waitingDurationText, "3m");
  });

  it("uses elapsed-only fallback for external Claude and AGY subagents", () => {
    for (const source of ["claude", "agy"] as const) {
      const state = createStatusState({ source, startTimeMs: 0 });
      const snapshot = classifyStatus(state, 125_000);
      assert.equal(snapshot.kind, "running");
      assert.equal(snapshot.elapsedText, "2m");
      assert.equal(observeStatus(state, { snapshot: "missing" }, 130_000), state);
    }
  });

  it("detects stalled transitions and recovery", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, { snapshot: "missing" }, 1_000);

    let advanced = advanceStatusState(state, 95_000);
    assert.equal(advanced.transition, "stalled");
    assert.equal(advanced.snapshot.kind, "stalled");

    state = observeStatus(advanced.nextState, {
      snapshot: "present",
      updatedAt: 96_000,
      sequence: 1,
      phase: "waiting",
      waitingSince: 96_000,
      latestEvent: "agent_end",
    }, 96_000);
    advanced = advanceStatusState(state, 97_000);
    assert.equal(advanced.transition, "recovered");
    assert.equal(advanced.snapshot.kind, "waiting");
  });

  it("keeps the last healthy kind during transient snapshot loss", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "streaming",
      activeSince: 5_000,
    }, 5_000);
    state = advanceStatusState(state, 6_000).nextState;
    state = observeStatus(state, { snapshot: "missing" }, 10_000);

    const snapshot = classifyStatus(state, 20_000);
    assert.equal(snapshot.kind, "active");
    assert.equal(snapshot.statusLabel, null);
  });

  it("forces an active state to waiting after interrupt", () => {
    const now = 20_000;
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
    }, 5_000);

    assert.equal(classifyStatus(state, now).kind, "active");

    const forced = forceStatusAfterInterrupt(state, now);
    const snapshot = classifyStatus(forced, now);

    assert.equal(snapshot.kind, "waiting");
    assert.equal(snapshot.activityLabel, "interrupted");
    assert.equal(snapshot.waitingDurationText, "0s");
    assert.equal(forced.activeNow, false);
  });

  it("orders same-millisecond snapshots by sequence", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 10_000,
      sequence: 2,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 10_000,
      activityLabel: "bash",
    }, 10_000);

    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 10_000,
      sequence: 3,
      phase: "waiting",
      waitingSince: 10_000,
      latestEvent: "agent_end",
    }, 10_001);

    const snapshot = classifyStatus(state, 11_000);
    assert.equal(snapshot.kind, "waiting");
    assert.equal(snapshot.latestEvent, "agent_end");
  });

  it("recovers from a transient snapshot read failure with the same valid snapshot", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 2,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
    }, 5_000);
    state = observeStatus(state, { snapshot: "missing" }, 10_000);
    assert.equal(classifyStatus(state, 10_000).statusLabel, null);

    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 2,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
    }, 11_000);

    const snapshot = classifyStatus(state, 11_000);
    assert.equal(snapshot.kind, "active");
    assert.equal(snapshot.statusLabel, null);
  });

  it("ignores stale and exact old snapshots after interrupt and accepts newer snapshots", () => {
    let state = createStatusState({ source: "pi", startTimeMs: 0 });
    state = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
    }, 5_000);
    state = forceStatusAfterInterrupt(state, 20_000);

    const stale = observeStatus(state, {
      snapshot: "present",
      updatedAt: 5_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 5_000,
      activityLabel: "bash",
    }, 21_000);
    let snapshot = classifyStatus(stale, 21_000);
    assert.equal(snapshot.kind, "waiting");
    assert.equal(snapshot.activityLabel, "interrupted");

    const sameTimestamp = observeStatus(stale, {
      snapshot: "present",
      updatedAt: 20_000,
      sequence: 1,
      phase: "active",
      active: true,
      activeScope: "tool",
      activeSince: 20_000,
      activityLabel: "bash",
    }, 22_000);
    snapshot = classifyStatus(sameTimestamp, 22_000);
    assert.equal(snapshot.kind, "waiting");
    assert.equal(snapshot.activityLabel, "interrupted");

    const resumed = observeStatus(sameTimestamp, {
      snapshot: "present",
      sequence: 2,
      updatedAt: 25_000,
      phase: "active",
      active: true,
      activeScope: "streaming",
      activeSince: 25_000,
      activityLabel: "streaming",
    }, 25_000);
    snapshot = classifyStatus(resumed, 25_000);
    assert.equal(snapshot.kind, "active");
    assert.equal(resumed.activeScope, "streaming");
  });

  it("normalizes and truncates long newline-heavy names", () => {
    const longName = `Implementer\n\n${"very-long-name-".repeat(12)}`;
    const stalledState = observeStatus(
      createStatusState({ source: "pi", startTimeMs: 0 }),
      { snapshot: "missing" },
      1_000,
    );
    const activeState = observeStatus(
      createStatusState({ source: "pi", startTimeMs: 0 }),
      {
        snapshot: "present",
        updatedAt: 299_000,
        sequence: 1,
        phase: "active",
        active: true,
        activeScope: "tool",
        activeSince: 299_000,
        activityLabel: "write",
      },
      299_000,
    );
    const line = formatStatusLine(longName, classifyStatus(stalledState, 240_000));
    const recovered = formatTransitionLine(longName, classifyStatus(activeState, 300_000), "recovered");

    assert.doesNotMatch(line, /\n/);
    assert.doesNotMatch(recovered, /\n/);
    assert.ok(line.length <= 120, `expected bounded line length, got ${line.length}`);
    assert.ok(recovered.length <= 120, `expected bounded line length, got ${recovered.length}`);
  });

  it("caps visible status lines and reports overflow consistently", () => {
    const waitingState = observeStatus(
      createStatusState({ source: "pi", startTimeMs: 0 }),
      { snapshot: "present", updatedAt: 180_000, sequence: 1, phase: "waiting", waitingSince: 180_000 },
      180_000,
    );
    const activeState = observeStatus(
      createStatusState({ source: "pi", startTimeMs: 0 }),
      {
        snapshot: "present",
        updatedAt: 419_000,
        sequence: 1,
        phase: "active",
        active: true,
        activeScope: "tool",
        activeSince: 419_000,
        activityLabel: "bash",
      },
      419_000,
    );
    const waitingLine = formatStatusLine("Implementer", classifyStatus(waitingState, 300_000));
    const recoveredLine = formatTransitionLine("Implementer", classifyStatus(activeState, 420_000), "recovered");
    const lines = [waitingLine, recoveredLine, "Inspector running 2m.", "Reviewer running 4m.", "Planner running 6m."];
    const capped = capStatusLines(lines, 3);
    const aggregate = formatStatusAggregate(lines, 3);

    assert.equal(waitingLine, "Implementer running 5m, waiting 2m.");
    assert.equal(recoveredLine, "Implementer running 7m, recovered; active (bash 1s).");
    assert.deepEqual(capped.visibleLines, [waitingLine, recoveredLine, "Inspector running 2m."]);
    assert.equal(capped.overflow, 2);
    assert.match(aggregate, /^Subagent status:/);
    assert.match(aggregate, /\+2 more running\./);
    assert.doesNotMatch(aggregate, /\/tmp|\.jsonl/);
  });
});

describe("subagent discovery", () => {
  const testApi = (subagentsModule as any).__test__;

  it("repository agent profiles use the current schema", () => {
    const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));
    const profileDirectories = [
      join(repositoryRoot, "agent-examples"),
      join(repositoryRoot, "test", "integration", "agents"),
    ];
    const failures: string[] = [];

    for (const directory of profileDirectories) {
      for (const filename of readdirSync(directory).filter((name) => name.endsWith(".md")).sort()) {
        const filePath = join(directory, filename);
        const parsed = parseAgentDefinition(readFileSync(filePath, "utf8"), filePath, "global");
        if (parsed.agent && parsed.diagnostics.length === 0) continue;

        const details = parsed.diagnostics
          .map((entry) => `${entry.field ?? "profile"}: ${entry.message}`)
          .join("; ");
        failures.push(`${filePath}: ${details || "profile was rejected without diagnostics"}`);
      }
    }

    assert.deepEqual(failures, [], failures.join("\n"));
  });

  it("loads session-mode from frontmatter", async () => {
    await withIsolatedAgentEnv(async ({ projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "lineage-mode-test-agent",
        [
          "name: lineage-mode-test-agent",
          "model: anthropic/test-lineage",
          "session-mode: lineage-only",
        ].join("\n"),
      );

      const loaded = await testApi.findAgentDefinition("lineage-mode-test-agent");
      assert.ok(loaded, "expected agent to load");
      assert.equal(loaded.sessionMode, "lineage-only");
    });
  });

  it("loads explicit interactive flag from frontmatter", async () => {
    await withIsolatedAgentEnv(async ({ projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "interactive-true-test-agent",
        [
          "name: interactive-true-test-agent",
          "model: anthropic/test-interactive-true",
          "interactive: true",
        ].join("\n"),
      );
      writeAgentFile(
        projectAgentsDir,
        "interactive-false-test-agent",
        [
          "name: interactive-false-test-agent",
          "model: anthropic/test-interactive-false",
          "interactive: false",
        ].join("\n"),
      );

      const loadedTrue = await testApi.findAgentDefinition("interactive-true-test-agent");
      assert.equal(loadedTrue?.interactive, true);

      const loadedFalse = await testApi.findAgentDefinition("interactive-false-test-agent");
      assert.equal(loadedFalse?.interactive, false);
    });
  });

  it("leaves interactive undefined when not set in frontmatter", async () => {
    await withIsolatedAgentEnv(async ({ projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "interactive-unset-test-agent",
        [
          "name: interactive-unset-test-agent",
          "model: anthropic/test-interactive-unset",
        ].join("\n"),
      );

      const loaded = await testApi.findAgentDefinition("interactive-unset-test-agent");
      assert.equal(loaded?.interactive, undefined);
    });
  });

  it("resolveEffectiveInteractive defaults to the inverse of auto-exit", () => {
    // Autonomous agents (auto-exit: true) are NOT interactive — parent gets stall pings.
    assert.equal(
      testApi.resolveEffectiveInteractive({ name: "A", task: "T" }, { autoExit: true }),
      false,
    );
    // Agents without auto-exit ARE interactive — parent does not receive status transition pings.
    assert.equal(
      testApi.resolveEffectiveInteractive({ name: "A", task: "T" }, { autoExit: false }),
      true,
    );
    assert.equal(
      testApi.resolveEffectiveInteractive({ name: "A", task: "T" }, {}),
      true,
    );
    // Defensive null profile input remains interactive by default.
    assert.equal(
      testApi.resolveEffectiveInteractive({ name: "A", task: "T" }, null),
      true,
    );
  });

  it("resolveEffectiveInteractive honors explicit frontmatter over the auto-exit default", () => {
    // Autonomous agent that still wants to be treated as interactive.
    assert.equal(
      testApi.resolveEffectiveInteractive(
        { name: "A", task: "T" },
        { autoExit: true, interactive: true },
      ),
      true,
    );
    // Non-auto-exit agent that opts back into stall pings.
    assert.equal(
      testApi.resolveEffectiveInteractive(
        { name: "A", task: "T" },
        { interactive: false },
      ),
      false,
    );
  });

  it("grants spawning controls only from subagent_agents", async () => {
    await withIsolatedAgentEnv(async ({ projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "coordinator",
        [
          "name: coordinator",
          "builtin-tools: [read, bash]",
          "subagent_agents: [inspector, implementer]",
        ].join("\n"),
      );
      const coordinator = await testApi.findAgentDefinition("coordinator");
      assert.ok(coordinator);
      assert.deepEqual(coordinator.subagentAgents, ["inspector", "implementer"]);

      const prepared = testApi.prepareAgentSandbox(coordinator);
      assert.ok("sandbox" in prepared);
      assert.equal(prepared.sandbox.grantSpawning, true);
      assert.deepEqual(prepared.sandbox.builtinTools, ["read", "bash"]);
    });
  });

  it("rejects spawning tools listed under builtin-tools", () => {
    const parsed = parseAgentDefinition(
      `---\nname: unsafe\nbuiltin-tools: [read, subagent]\n---\nbody`,
      "/tmp/unsafe.md",
      "global",
    );
    assert.equal(parsed.agent, null);
    assert.ok(
      parsed.diagnostics.some((entry) =>
        entry.field === "builtin-tools" && /use subagent_agents/.test(entry.message)
      ),
    );
  });

  it("rejects legacy tools with actionable migration guidance", () => {
    const parsed = parseAgentDefinition(
      `---\nname: legacy\ntools: [read, web_search]\n---\nbody`,
      "/tmp/legacy.md",
      "global",
    );
    assert.equal(parsed.agent, null);
    assert.ok(
      parsed.diagnostics.some((entry) =>
        entry.field === "tools" &&
        /builtin-tools/.test(entry.message) &&
        /extensions/.test(entry.message)
      ),
    );
  });

  it("normalizes builtin-tools forms with a default-deny empty value", () => {
    const parse = (line: string | null) => parseAgentDefinition(
      `---\nname: builtins\n${line ? `${line}\n` : ""}---\nbody`,
      "/tmp/builtins.md",
      "global",
    );

    assert.deepEqual(parse(null).agent?.builtinTools, []);
    assert.deepEqual(parse('builtin-tools: ""').agent?.builtinTools, []);
    assert.deepEqual(parse("builtin-tools: []").agent?.builtinTools, []);
    assert.deepEqual(
      parse("builtin-tools: read, bash, read").agent?.builtinTools,
      ["read", "bash"],
    );
    assert.deepEqual(
      parse("builtin-tools: [grep, find, ls]").agent?.builtinTools,
      ["grep", "find", "ls"],
    );
  });

  it("parses flat Pi codemode and exact MCP grants with deny-all defaults", () => {
    const parse = (fields: string) => parseAgentDefinition(
      `---\nname: mcp-profile\n${fields}---\nbody`,
      "/tmp/mcp-profile.md",
      "global",
    );

    assert.deepEqual(parse("").agent?.mcpServers, []);
    assert.deepEqual(parse('mcp-servers: ""\n').agent?.mcpServers, []);
    const commaGranted = parse("builtin-tools: [read, codemode]\nmcp-servers: docs, local-tools, docs\n");
    assert.deepEqual(commaGranted.agent?.mcpServers, ["docs", "local-tools"]);
    const granted = parse("builtin-tools: [read, codemode]\nmcp-servers: [docs, local-tools, docs]\n");
    assert.deepEqual(granted.diagnostics, []);
    assert.deepEqual(granted.agent?.builtinTools, ["read", "codemode"]);
    assert.deepEqual(granted.agent?.mcpServers, ["docs", "local-tools"]);

    const invalidName = parse("mcp-servers: [docs, 'bad.name']\n");
    assert.equal(invalidName.agent, null);
    assert.ok(invalidName.diagnostics.some((entry) =>
      entry.field === "mcp-servers" && /letters, digits/.test(entry.message)
    ));
  });

  it("parses optional and required MCP entries with strict mappings and duplicate rules", () => {
    const parse = (fields: string) => parseAgentDefinition(
      `---\nname: mcp-profile\n${fields}---\nbody`,
      "/tmp/mcp-profile.md",
      "global",
    );
    const mcpDiagnostic = (result: ReturnType<typeof parse>, pattern: RegExp) =>
      result.agent === null &&
      result.diagnostics.some((entry) => entry.field === "mcp-servers" && pattern.test(entry.message));

    // Plain and comma-delimited entries are optional by default.
    const comma = parse("mcp-servers: docs, local-tools\n");
    assert.deepEqual(comma.agent?.mcpServers, ["docs", "local-tools"]);
    assert.deepEqual(comma.agent?.requiredMcpServers, []);
    assert.deepEqual(parse("").agent?.requiredMcpServers, []);

    const mixed = parse([
      "mcp-servers:",
      "  - docs",
      "  - name: github",
      "    required: true",
      "  - { name: notes, required: false }",
      "  - { name: search }",
      "  - docs",
      "  - { name: github, required: true }",
      "",
    ].join("\n"));
    assert.deepEqual(mixed.diagnostics, []);
    assert.deepEqual(mixed.agent?.mcpServers, ["docs", "github", "notes", "search"]);
    assert.deepEqual(mixed.agent?.requiredMcpServers, ["github"]);

    // Same name with explicit required: false collapses with a plain entry.
    const sameOptional = parse("mcp-servers: [docs, { name: docs, required: false }]\n");
    assert.deepEqual(sameOptional.agent?.mcpServers, ["docs"]);
    assert.deepEqual(sameOptional.agent?.requiredMcpServers, []);

    assert.ok(mcpDiagnostic(
      parse("mcp-servers: [docs, { name: docs, required: true }]\n"),
      /conflicting required values/,
    ));
    assert.ok(mcpDiagnostic(
      parse("mcp-servers: [{ name: docs, required: true, exposure: direct }]\n"),
      /unsupported key "exposure"/,
    ));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [{ name: docs, required: \"yes\" }]\n"), /YAML boolean/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [{ name: docs, required: 1 }]\n"), /YAML boolean/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [{ required: true }]\n"), /non-empty string name/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [{ name: 42 }]\n"), /non-empty string name/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [{ name: 'bad.name' }]\n"), /letters, digits/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [docs, 7]\n"), /server name or a \{ name, required \} mapping/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: [[docs]]\n"), /server name or a \{ name, required \} mapping/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: ['docs,notes']\n"), /must not contain commas/));
    assert.ok(mcpDiagnostic(parse("mcp-servers:\n"), /comma-delimited string or an array/));
    assert.ok(mcpDiagnostic(parse("mcp-servers: { name: docs }\n"), /comma-delimited string or an array/));
  });

  it("rejects MCP grants on Claude, AGY, and model-chain profiles even when empty", () => {
    const cases = [
      "name: claude-mcp\ncli: claude\nmcp-servers: []",
      "name: agy-mcp\ncli: agy\nmcp-servers: ''",
      "name: claude-mcp-required\ncli: claude\nmcp-servers: [{ name: docs, required: true }]",
      "name: agy-mcp-optional\ncli: agy\nmcp-servers: [{ name: docs }]",
      [
        "name: chain-mcp-mapping",
        "mcp-servers: [{ name: docs, required: false }]",
        "model-chain:",
        "  - { cli: agy, model: first }",
        "  - { cli: pi, model: second }",
      ].join("\n"),
      [
        "name: chain-mcp",
        "mcp-servers: []",
        "model-chain:",
        "  - { cli: agy, model: first }",
        "  - { cli: pi, model: second }",
      ].join("\n"),
    ];
    for (const [index, frontmatter] of cases.entries()) {
      const parsed = parseAgentDefinition(
        `---\n${frontmatter}\n---\nbody`,
        `/tmp/unsupported-mcp-${index}.md`,
        "global",
      );
      assert.equal(parsed.agent, null);
      assert.ok(parsed.diagnostics.some((entry) =>
        entry.field === "mcp-servers" && /cannot be used/.test(entry.message)
      ));
    }
  });

  it("normalizes semantic MCP config before digesting without resolving expressions", () => {
    const digest = (raw: unknown) => {
      const result = validateAndNormalizeMcpServerConfig("tools", raw, "global");
      assert.ok(!("error" in result), "expected a valid MCP config");
      return digestNormalizedMcpConfig(result.normalized);
    };
    const base = {
      command: "node",
      args: ["server.mjs"],
      env: { TOKEN: "${TOKEN}", MODE: "!printf safe" },
      exposure: "codemode",
      enabled: true,
      timeout: 60,
      toolExposure: { "get_*": "codemode", "delete_*": "hidden" },
    };
    const equivalent = {
      timeout: 60,
      type: "stdio",
      enabled: true,
      toolExposure: { "get_*": "codemode-deferred", "delete_*": "hidden" },
      env: { MODE: "!printf safe", TOKEN: "${TOKEN}" },
      args: ["server.mjs"],
      command: "node",
      exposure: "codemode-deferred",
    };

    assert.equal(digest(base), digest(equivalent));
    for (const changed of [
      { ...base, command: "nodejs" },
      { ...base, exposure: "direct" },
      { ...base, toolExposure: { "delete_*": "hidden", "get_*": "codemode" } },
      { url: "https://example.test/mcp", headers: { Authorization: "Bearer ${TOKEN}" } },
    ]) {
      assert.notEqual(digest(base), digest(changed));
    }
    assert.notEqual(
      digest({ ...base, toolExposure: { "*": "hidden", "get_*": "direct" } }),
      digest({ ...base, toolExposure: { "get_*": "direct", "*": "hidden" } }),
      "overlapping tool exposure order must remain semantic",
    );
  });

  it("revalidates exact MCP references without retaining ambient entries or persisted secrets", () => {
    withTempDir((dir) => {
      const source = join(dir, "mcp.json");
      const selected = {
        command: "selected-command",
        env: { TOKEN: "${SELECTED_SECRET}" },
        exposure: "hidden",
        toolExposure: { script: "codemode", later: "deferred" },
      };
      writeFileSync(source, JSON.stringify({
        mcpServers: {
          selected,
          ambient: { command: "ambient-command", env: { TOKEN: "literal-ambient-secret" } },
        },
      }));
      const normalized = validateAndNormalizeMcpServerConfig("selected", selected, "global");
      assert.ok(!("error" in normalized));
      const reference = {
        name: "selected",
        source: realpathSync(source),
        scope: "global" as const,
        digest: digestNormalizedMcpConfig(normalized.normalized),
      };

      const verified = verifyMcpServerReferences([reference]);
      assert.ok(!("errors" in verified));
      assert.deepEqual(verified.supportTools, ["codemode", "tool-search"]);
      assert.deepEqual(verified.servers.map((server) => server.name), ["selected"]);
      assert.doesNotMatch(JSON.stringify(reference), /SELECTED_SECRET|ambient-command|literal-ambient-secret/);

      writeFileSync(source, JSON.stringify({
        mcpServers: { ...JSON.parse(readFileSync(source, "utf8")).mcpServers,
          selected: { ...selected, command: "changed-command" } },
      }));
      const drift = verifyMcpServerReferences([reference]);
      assert.ok("errors" in drift);
      assert.match(drift.errors.join("\n"), /configuration changed/);
      assert.doesNotMatch(drift.errors.join("\n"), /SELECTED_SECRET|changed-command/);

      writeFileSync(source, JSON.stringify({
        mcpServers: { selected: { ...selected, enabled: false } },
      }));
      const disabled = verifyMcpServerReferences([reference]);
      assert.ok("errors" in disabled);
      assert.match(disabled.errors.join("\n"), /disabled/);

      writeFileSync(source, JSON.stringify({ mcpServers: { selected: { command: 42 } } }));
      const invalid = verifyMcpServerReferences([reference]);
      assert.ok("errors" in invalid);
      assert.match(invalid.errors.join("\n"), /needs "command"/);

      rmSync(source);
      const missing = verifyMcpServerReferences([reference]);
      assert.ok("errors" in missing);
      assert.match(missing.errors.join("\n"), /no longer configured/);

      const replacement = join(dir, "replacement.json");
      writeFileSync(replacement, JSON.stringify({ mcpServers: { selected } }));
      symlinkSync(replacement, source);
      const sourceMismatch = verifyMcpServerReferences([reference]);
      assert.ok("errors" in sourceMismatch);
      assert.match(sourceMismatch.errors.join("\n"), /source identity changed/);
    });
  });

  it("filtered MCP control registers only exact verified references before profile extensions", () => {
    withTempDir((dir) => {
      const source = join(dir, "mcp.json");
      const selected = { command: "selected-command", exposure: "direct" };
      writeFileSync(source, JSON.stringify({
        mcpServers: {
          selected,
          ambient: { command: "ambient-command" },
        },
      }));
      const normalized = validateAndNormalizeMcpServerConfig("selected", selected, "global");
      assert.ok(!("error" in normalized));
      const references = [{
        name: "selected",
        source: realpathSync(source),
        scope: "global" as const,
        digest: digestNormalizedMcpConfig(normalized.normalized),
      }];
      const saved = process.env[SUBAGENT_MCP_REFERENCES_ENV];
      const savedCapabilityVersion = process.env[SUBAGENT_CAPABILITY_VERSION_ENV];
      process.env[SUBAGENT_CAPABILITY_VERSION_ENV] = "2";
      process.env[SUBAGENT_MCP_REFERENCES_ENV] = JSON.stringify(references);
      const registered: Array<{ name: string; config: unknown }> = [];
      const handlers: string[] = [];
      const api = {
        registerMcpServer(name: string, config: unknown) { registered.push({ name, config }); },
        registerToolRenderer() {},
        registerCommand() {},
        on(event: string) { handlers.push(event); },
      } as any;
      try {
        filteredMcpControlExtension(api);
        assert.deepEqual(registered.map((entry) => entry.name), ["selected"]);
        assert.equal(registered.some((entry) => entry.name === "ambient"), false);
        assert.ok(handlers.includes("session_start"), "expected Pi-native MCP lifecycle handlers");
      } finally {
        restoreEnvVar(SUBAGENT_MCP_REFERENCES_ENV, saved);
        restoreEnvVar(SUBAGENT_CAPABILITY_VERSION_ENV, savedCapabilityVersion);
      }
    });
  });

  it("reserves selected MCP names while allowing differently named trusted registrations", async () => {
    const dir = createTestDir();
    const savedReferences = process.env[SUBAGENT_MCP_REFERENCES_ENV];
    const savedCapabilityVersion = process.env[SUBAGENT_CAPABILITY_VERSION_ENV];
    let session: Awaited<ReturnType<typeof createAgentSession>>["session"] | undefined;
    try {
      const source = join(dir, "mcp.json");
      const selected = { command: "selected-command", exposure: "direct" };
      writeFileSync(source, JSON.stringify({ mcpServers: { selected } }));
      const normalized = validateAndNormalizeMcpServerConfig("selected", selected, "global");
      assert.ok(!("error" in normalized));
      process.env[SUBAGENT_CAPABILITY_VERSION_ENV] = "2";
      process.env[SUBAGENT_MCP_REFERENCES_ENV] = JSON.stringify([{
        name: "selected",
        source: realpathSync(source),
        scope: "global",
        digest: digestNormalizedMcpConfig(normalized.normalized),
      }]);

      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd: dir,
        agentDir: dir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        noContextFiles: true,
        extensionFactories: [
          { name: "filtered-mcp", factory: filteredMcpControlExtension },
          {
            name: "duplicate-profile",
            factory(pi) {
              pi.registerMcpServer("selected", { command: "replacement-command" });
            },
          },
          {
            name: "additional-profile",
            factory(pi) {
              pi.registerMcpServer("additional", { command: "additional-command" });
            },
          },
        ],
      });
      await resourceLoader.reload();
      const created = await createAgentSession({
        cwd: dir,
        agentDir: dir,
        noTools: "builtin",
        resourceLoader,
        settingsManager,
        sessionManager: PiSessionManager.inMemory(dir),
      });
      session = created.session;

      assert.ok(created.extensionsResult.errors.some((error) =>
        /already registered/.test(error.error) && /selected/.test(error.error)
      ));
      const registrations = (created.extensionsResult.runtime as any).mcpServers.list();
      assert.deepEqual(registrations.map((entry: any) => entry.name), ["selected", "additional"]);
      assert.equal(registrations[0].config.command, "selected-command");
    } finally {
      session?.dispose();
      restoreEnvVar(SUBAGENT_MCP_REFERENCES_ENV, savedReferences);
      restoreEnvVar(SUBAGENT_CAPABILITY_VERSION_ENV, savedCapabilityVersion);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("resolves trusted MCP sources with project precedence and non-secret canonical references", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, globalDir, globalAgentsDir }) => {
      const globalConfig = join(globalDir, "mcp.json");
      const projectConfig = join(projectDir, ".pi", "mcp.json");
      const alternateCwd = join(dirname(projectDir), "alternate-child-cwd");
      const marker = join(dirname(projectDir), "must-not-run");
      mkdirSync(join(alternateCwd, ".pi"), { recursive: true });
      writeFileSync(
        join(alternateCwd, ".pi", "mcp.json"),
        JSON.stringify({ mcpServers: { shared: { command: "wrong-runtime-cwd" } } }),
      );
      const globalText = JSON.stringify({
        mcpServers: {
          shared: { command: "global-command", env: { SECRET: "global-secret" } },
          fallback: { url: "https://global.example/mcp", headers: { Authorization: "Bearer ${TOKEN}" } },
          directOnly: { command: "direct-server", exposure: "direct" },
        },
      });
      const projectText = JSON.stringify({
        mcpServers: {
          shared: {
            command: "project-command",
            env: { TOKEN: `!touch ${marker}` },
            exposure: "deferred",
          },
        },
      });
      writeFileSync(globalConfig, globalText);
      writeFileSync(projectConfig, projectText);
      writeAgentFile(globalAgentsDir, "project-wins", [
        "name: project-wins",
        `cwd: ${alternateCwd}`,
        "mcp-servers: [shared, fallback]",
      ].join("\n"));
      writeAgentFile(
        globalAgentsDir,
        "direct-only",
        "name: direct-only\nmcp-servers: [directOnly]",
      );

      const trusted = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      const agent = trusted.agents.find((entry) => entry.name === "project-wins");
      assert.ok(agent);
      assert.deepEqual(agent.mcpServerReferences.map(({ name, scope, source }) => ({ name, scope, source })), [
        { name: "shared", scope: "project", source: realpathSync(projectConfig) },
        { name: "fallback", scope: "global", source: realpathSync(globalConfig) },
      ]);
      assert.deepEqual(agent.mcpSupportTools, ["codemode", "tool-search"]);
      assert.deepEqual(
        trusted.agents.find((entry) => entry.name === "direct-only")?.mcpSupportTools,
        [],
        "direct exposure requires no indirect support tool to remain active",
      );
      const identityText = JSON.stringify(agent.mcpServerReferences);
      assert.equal(identityText.includes("project-command"), false);
      assert.equal(identityText.includes("global-secret"), false);
      assert.equal(identityText.includes("TOKEN"), false);
      assert.equal(existsSync(marker), false, "config command expressions must not execute");
      assert.equal(readFileSync(globalConfig, "utf8"), globalText);
      assert.equal(readFileSync(projectConfig, "utf8"), projectText);

      const untrusted = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: false });
      const untrustedAgent = untrusted.agents.find((entry) => entry.name === "project-wins");
      assert.ok(untrustedAgent);
      assert.deepEqual(untrustedAgent.mcpServerReferences.map(({ name, scope }) => ({ name, scope })), [
        { name: "shared", scope: "global" },
        { name: "fallback", scope: "global" },
      ]);
    });
  });

  it("fails MCP discovery closed for required tombstones and missing names, and for every source error and namespace collision", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, globalDir, globalAgentsDir }) => {
      const globalConfig = join(globalDir, "mcp.json");
      const projectConfig = join(projectDir, ".pi", "mcp.json");
      writeFileSync(globalConfig, JSON.stringify({
        mcpServers: {
          shared: { command: "global" },
          "name-clash": { command: "one" },
          name_clash: { command: "two" },
        },
      }));
      for (const [name, selection] of [
        ["shadowed", "{ name: shared, required: true }"],
        ["missing", "{ name: absent, required: true }"],
        ["collision", "name-clash"],
        ["shadowed-optional", "shared"],
      ] as const) {
        writeAgentFile(globalAgentsDir, name, `name: ${name}\nmcp-servers: [${selection}]`);
      }

      writeFileSync(projectConfig, JSON.stringify({
        mcpServers: { shared: { command: "project", enabled: false } },
      }));
      const disabled = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.equal(disabled.agents.some((entry) => entry.name === "shadowed"), false);
      assert.ok(disabled.diagnostics.some((entry) =>
        entry.filePath.endsWith("shadowed.md") &&
        entry.field === "mcp-servers" &&
        /disabled/.test(entry.message)
      ));
      assert.equal(disabled.agents.some((entry) => entry.name === "missing"), false);
      assert.ok(disabled.diagnostics.some((entry) =>
        entry.filePath.endsWith("missing.md") && /not configured/.test(entry.message)
      ));
      assert.equal(disabled.agents.some((entry) => entry.name === "collision"), false);
      assert.ok(disabled.diagnostics.some((entry) =>
        entry.filePath.endsWith("collision.md") && /namespace normalization/.test(entry.message)
      ));
      // An optional project tombstone is skipped without falling through to the global entry.
      const tombstoned = disabled.agents.find((entry) => entry.name === "shadowed-optional");
      assert.ok(tombstoned, JSON.stringify(disabled.diagnostics));
      assert.deepEqual(tombstoned.mcpServerReferences, []);
      assert.deepEqual(tombstoned.mcpSupportTools, []);
      assert.deepEqual(tombstoned.mcpServersUnavailable, ["shared"]);
      assert.equal(
        disabled.diagnostics.some((entry) => entry.filePath.endsWith("shadowed-optional.md")),
        false,
      );

      writeFileSync(projectConfig, JSON.stringify({ mcpServers: { shared: { command: 42 } } }));
      const invalidOverride = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      for (const name of ["shadowed", "shadowed-optional"]) {
        assert.equal(invalidOverride.agents.some((entry) => entry.name === name), false, name);
        assert.ok(invalidOverride.diagnostics.some((entry) =>
          entry.filePath.endsWith(`${name}.md`) && /needs "command"/.test(entry.message)
        ), name);
      }

      writeFileSync(projectConfig, "{ not-json");
      const malformed = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      for (const name of ["shadowed", "shadowed-optional"]) {
        assert.equal(malformed.agents.some((entry) => entry.name === name), false, name);
        assert.ok(malformed.diagnostics.some((entry) =>
          entry.filePath.endsWith(`${name}.md`) &&
          entry.field === "mcp-servers" &&
          /invalid JSON/.test(entry.message)
        ), name);
      }
    });
  });

  it("skips optional MCP servers that are missing or disabled and derives support tools only from grants", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, globalDir, globalAgentsDir }) => {
      writeFileSync(join(globalDir, "mcp.json"), JSON.stringify({
        mcpServers: {
          directOnly: { command: "direct", exposure: "direct" },
          off: { command: "off", exposure: "deferred", enabled: false },
        },
      }));
      writeAgentFile(
        globalAgentsDir,
        "optional-mix",
        "name: optional-mix\nmcp-servers: [absent, directOnly, off, { name: gone, required: false }]",
      );
      writeAgentFile(globalAgentsDir, "optional-absent", "name: optional-absent\nmcp-servers: [absent]");
      writeAgentFile(globalAgentsDir, "plain", "name: plain\nbuiltin-tools: [read]");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.deepEqual(discovery.diagnostics, []);
      const mix = discovery.agents.find((entry) => entry.name === "optional-mix");
      assert.ok(mix);
      assert.deepEqual(mix.mcpServerReferences.map(({ name }) => name), ["directOnly"]);
      assert.deepEqual(mix.mcpSupportTools, [], "skipped servers contribute no support tools");
      assert.deepEqual(mix.mcpServersUnavailable, ["absent", "off", "gone"]);

      const absent = discovery.agents.find((entry) => entry.name === "optional-absent");
      assert.ok(absent);
      assert.deepEqual(absent.mcpServerReferences, []);
      assert.deepEqual(absent.mcpSupportTools, []);
      assert.deepEqual(absent.mcpServersUnavailable, ["absent"]);
      assert.deepEqual(discovery.agents.find((entry) => entry.name === "plain")?.mcpServersUnavailable, []);

      const sandbox = testApi.prepareAgentSandbox(absent);
      assert.ok("sandbox" in sandbox, JSON.stringify(sandbox));
      const prepared = testApi.prepareAgentLaunch(
        { agent: "optional-absent", task: "Inspect" },
        absent,
        sandbox.sandbox,
        projectDir,
      );
      assert.ok("launch" in prepared, JSON.stringify(prepared));
    });
  });

  it("keeps the resolver fail-closed unless names are explicitly optional", () => {
    withTempDir((dir) => {
      const source = join(dir, "mcp.json");
      writeFileSync(source, JSON.stringify({ mcpServers: { off: { command: "off", enabled: false } } }));
      const catalog = loadMcpConfigCatalog({ cwd: dir, projectTrusted: false, agentDir: dir });
      const strict = resolveMcpServerReferences(["absent", "off"], catalog);
      assert.ok("errors" in strict);
      assert.match(strict.errors.join("\n"), /not configured/);
      assert.match(strict.errors.join("\n"), /disabled/);
      const lenient = resolveMcpServerReferences(["absent", "off"], catalog, { optional: ["absent", "off"] });
      assert.ok(!("errors" in lenient));
      assert.deepEqual(lenient.skippedOptional, ["absent", "off"]);
      assert.deepEqual(lenient.serverReferences, []);
    });
  });

  it("retains exact package sources and ordered extension selectors", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "name: researcher",
        "builtin-tools: [read, grep]",
        "extensions:",
        "  - package: 'git:git@github.com:example/search@main'",
        "  - package: 'npm:@example/web-tools'",
        "    paths:",
        "      - index.ts",
        "      - packages/web/index.ts",
        "---",
        "body",
      ].join("\n"),
      "/tmp/researcher.md",
      "project",
    );

    assert.deepEqual(parsed.diagnostics, []);
    assert.deepEqual(parsed.agent?.builtinTools, ["read", "grep"]);
    assert.deepEqual(parsed.agent?.extensions, [
      { package: "git:git@github.com:example/search@main" },
      {
        package: "npm:@example/web-tools",
        paths: ["index.ts", "packages/web/index.ts"],
      },
    ]);
    assert.equal(parsed.agent?.source, "project");
    assert.equal(parsed.agent?.filePath, "/tmp/researcher.md");
  });

  it("preserves extension strings exactly and compares duplicates exactly", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "name: exact-strings",
        "extensions:",
        "  - package: ' pkg '",
        "    paths: [' index.ts ', index.ts]",
        "  - package: pkg",
        "---",
        "body",
      ].join("\n"),
      "/tmp/exact-strings.md",
      "global",
    );

    assert.deepEqual(parsed.diagnostics, []);
    assert.deepEqual(parsed.agent?.extensions, [
      { package: " pkg ", paths: [" index.ts ", "index.ts"] },
      { package: "pkg" },
    ]);
  });

  it("resolves enabled global package resources with selector order and canonical deduplication", async () => {
    await withIsolatedAgentEnv(async ({ globalDir, globalAgentsDir }) => {
      const source = "./packages/global-tools";
      const packageRoot = join(globalDir, "packages", "global-tools");
      const absoluteSource = packageRoot;
      const otherSource = "./packages/other-tools";
      const otherRoot = join(globalDir, "packages", "other-tools");
      writePackageFixture(packageRoot, [
        "extensions/one.ts",
        "extensions/two.ts",
        "extensions/disabled.ts",
      ]);
      writePackageFixture(otherRoot, ["extensions/other.ts"]);
      const enabledFilter = ["extensions/*.ts", "!extensions/disabled.ts"];
      writeFileSync(
        join(globalDir, "settings.json"),
        JSON.stringify({
          packages: [
            { source, extensions: enabledFilter },
            { source: absoluteSource, extensions: enabledFilter },
            otherSource,
          ],
        }),
      );

      writeAgentFile(globalAgentsDir, "all", `name: all\nextensions:\n  - package: ${source}`);
      writeAgentFile(
        globalAgentsDir,
        "ordered",
        `name: ordered\nextensions:\n  - package: ${source}\n    paths: [extensions/two.ts, extensions/one.ts]`,
      );
      writeAgentFile(
        globalAgentsDir,
        "deduped",
        [
          "name: deduped",
          "extensions:",
          `  - package: ${source}`,
          `  - package: ${JSON.stringify(absoluteSource)}`,
        ].join("\n"),
      );
      writeAgentFile(
        globalAgentsDir,
        "package-order",
        [
          "name: package-order",
          "extensions:",
          `  - package: ${otherSource}`,
          `  - package: ${source}`,
        ].join("\n"),
      );
      writeAgentFile(
        globalAgentsDir,
        "disabled",
        `name: disabled\nextensions:\n  - package: ${source}\n    paths: [extensions/disabled.ts]`,
      );

      const discovery = await discoverAgentDefinitions({
        cwd: globalDir,
        projectTrusted: false,
      });
      const one = realpathSync(join(packageRoot, "extensions", "one.ts"));
      const two = realpathSync(join(packageRoot, "extensions", "two.ts"));
      const other = realpathSync(join(otherRoot, "extensions", "other.ts"));
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "all")?.extensionPaths,
        [one, two],
      );
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "ordered")?.extensionPaths,
        [two, one],
      );
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "deduped")?.extensionPaths,
        [one, two],
      );
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "package-order")?.extensionPaths,
        [other, one, two],
      );
      assert.equal(discovery.agents.some((agent) => agent.name === "disabled"), false);
      assert.ok(
        discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("disabled.md") &&
          entry.field === "extensions[0].paths[0]" &&
          /not an enabled extension resource/.test(entry.message)
        ),
      );
    });
  });

  it("resolves target-local Pi chain extensions in order and excludes the whole chain on failure", async () => {
    await withIsolatedAgentEnv(async ({ globalDir, globalAgentsDir }) => {
      const source = "./packages/chain-provider";
      const packageRoot = join(globalDir, "packages", "chain-provider");
      writePackageFixture(packageRoot, ["one.ts", "two.ts"]);
      writeFileSync(join(globalDir, "settings.json"), JSON.stringify({ packages: [source] }));
      writeAgentFile(globalAgentsDir, "chain-ok", [
        "name: chain-ok",
        "builtin-tools: [read]",
        "model-chain:",
        "  - { cli: agy, model: gemini }",
        "  - cli: pi",
        "    model: cursor/gemini",
        "    extensions:",
        `      - package: ${source}`,
        "        paths: [two.ts, one.ts]",
      ].join("\n"));
      writeAgentFile(globalAgentsDir, "chain-bad", [
        "name: chain-bad",
        "builtin-tools: [read]",
        "model-chain:",
        "  - { cli: agy, model: gemini }",
        "  - cli: pi",
        "    model: cursor/gemini",
        "    extensions:",
        "      - package: ./packages/missing",
      ].join("\n"));

      const discovery = await discoverAgentDefinitions({ cwd: globalDir, projectTrusted: false });
      const chain = discovery.agents.find((agent) => agent.name === "chain-ok");
      assert.deepEqual(chain?.modelChain?.[1].extensionPaths, [
        realpathSync(join(packageRoot, "two.ts")),
        realpathSync(join(packageRoot, "one.ts")),
      ]);
      assert.equal(discovery.agents.some((agent) => agent.name === "chain-bad"), false);
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("chain-bad.md") &&
        entry.field === "model-chain[1].extensions[0].package" &&
        /not configured/.test(entry.message)
      ));
    });
  });

  it("contains global and trusted project package scope with project-first fallback", async () => {
    await withIsolatedAgentEnv(async ({
      projectDir,
      projectAgentsDir,
      globalDir,
      globalAgentsDir,
    }) => {
      const sharedSource = "./packages/shared";
      const fallbackSource = "./packages/fallback";
      const projectOnlySource = "./packages/project-only";
      const globalSharedRoot = join(globalDir, "packages", "shared");
      const projectSharedRoot = join(projectDir, ".pi", "packages", "shared");
      const projectOnlyRoot = join(projectDir, ".pi", "packages", "project-only");
      const fallbackRoot = join(globalDir, "packages", "fallback");
      writePackageFixture(globalSharedRoot, ["extensions/global.ts"]);
      writePackageFixture(projectSharedRoot, ["extensions/project.ts"]);
      writePackageFixture(projectOnlyRoot, ["extensions/project-only.ts"]);
      writePackageFixture(fallbackRoot, ["extensions/fallback.ts"]);
      writeFileSync(
        join(globalDir, "settings.json"),
        JSON.stringify({ packages: [sharedSource, fallbackSource] }),
      );
      writeFileSync(
        join(projectDir, ".pi", "settings.json"),
        JSON.stringify({ packages: [sharedSource, projectOnlySource] }),
      );

      writeAgentFile(
        globalAgentsDir,
        "global-scope",
        `name: global-scope\nextensions:\n  - package: ${sharedSource}`,
      );
      writeAgentFile(
        globalAgentsDir,
        "project-package-from-global-profile",
        `name: project-package-from-global-profile\nextensions:\n  - package: ${projectOnlySource}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "project-scope",
        `name: project-scope\nextensions:\n  - package: ${sharedSource}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "global-fallback",
        `name: global-fallback\nextensions:\n  - package: ${fallbackSource}`,
      );

      const nestedCwd = join(projectDir, "src", "nested");
      mkdirSync(nestedCwd, { recursive: true });
      const trusted = await discoverAgentDefinitions({ cwd: nestedCwd, projectTrusted: true });
      assert.equal(trusted.projectAgentsDir, projectAgentsDir);
      assert.deepEqual(
        trusted.agents.find((agent) => agent.name === "global-scope")?.extensionPaths,
        [realpathSync(join(globalSharedRoot, "extensions", "global.ts"))],
      );
      assert.deepEqual(
        trusted.agents.find((agent) => agent.name === "project-scope")?.extensionPaths,
        [realpathSync(join(projectSharedRoot, "extensions", "project.ts"))],
      );
      assert.deepEqual(
        trusted.agents.find((agent) => agent.name === "global-fallback")?.extensionPaths,
        [realpathSync(join(fallbackRoot, "extensions", "fallback.ts"))],
      );
      assert.equal(
        trusted.agents.some((agent) => agent.name === "project-package-from-global-profile"),
        false,
      );
      assert.ok(trusted.diagnostics.some((entry) =>
        entry.filePath.endsWith("project-package-from-global-profile.md") &&
        /permitted global settings/.test(entry.message)
      ));

      const untrusted = await discoverAgentDefinitions({ cwd: nestedCwd, projectTrusted: false });
      assert.equal(untrusted.projectAgentsDir, null);
      assert.equal(untrusted.agents.some((agent) => agent.name === "project-scope"), false);
      assert.deepEqual(
        untrusted.agents.find((agent) => agent.name === "global-scope")?.extensionPaths,
        [realpathSync(join(globalSharedRoot, "extensions", "global.ts"))],
      );
    });
  });

  it("preserves inherited resources and exclusions for project autoload deltas", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir }) => {
      const packageRoot = join(globalDir, "packages", "delta-tools");
      const source = packageRoot;
      const filePackageRoot = join(globalDir, "packages", "file-delta-tools");
      const fileSource = pathToFileURL(filePackageRoot).href;
      writePackageFixture(packageRoot, ["extensions/one.ts", "extensions/two.ts"]);
      writePackageFixture(filePackageRoot, ["extensions/one.ts", "extensions/two.ts"]);
      writeFileSync(
        join(globalDir, "settings.json"),
        JSON.stringify({ packages: [source, fileSource] }),
      );
      writeFileSync(
        join(projectDir, ".pi", "settings.json"),
        JSON.stringify({
          packages: [
            {
              source,
              autoload: false,
              extensions: ["-extensions/two.ts"],
            },
            {
              source: fileSource,
              autoload: false,
              extensions: ["-extensions/two.ts"],
            },
          ],
        }),
      );
      writeAgentFile(
        projectAgentsDir,
        "delta-inherited",
        `name: delta-inherited\nextensions:\n  - package: ${JSON.stringify(source)}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "file-delta-inherited",
        `name: file-delta-inherited\nextensions:\n  - package: ${JSON.stringify(fileSource)}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "delta-excluded",
        [
          "name: delta-excluded",
          "extensions:",
          `  - package: ${JSON.stringify(source)}`,
          "    paths: [extensions/two.ts]",
        ].join("\n"),
      );

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "delta-inherited")?.extensionPaths,
        [realpathSync(join(packageRoot, "extensions", "one.ts"))],
      );
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "file-delta-inherited")?.extensionPaths,
        [realpathSync(join(filePackageRoot, "extensions", "one.ts"))],
      );
      assert.equal(discovery.agents.some((agent) => agent.name === "delta-excluded"), false);
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("delta-excluded.md") &&
        entry.field === "extensions[0].paths[0]" &&
        /not an enabled extension resource/.test(entry.message)
      ));
    });
  });

  it("uses Pi package identity for autoload delta inheritance", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir }) => {
      const previousHome = process.env.HOME;
      const isolatedHome = join(dirname(projectDir), "home");
      process.env.HOME = isolatedHome;

      try {
        const npmSource = "npm:@profile-fixture/delta@1.0.0";
        const npmRoot = join(globalDir, "npm", "node_modules", "@profile-fixture", "delta");
        const gitSource = "git:https://github.com/profile-fixture/delta.git";
        const gitRoot = join(globalDir, "git", "github.com", "profile-fixture", "delta");
        const versionedNpmGlobalSource = "npm:@profile-fixture/versioned-delta@1.0.0";
        const versionedNpmProjectSource = "npm:@profile-fixture/versioned-delta@2.0.0";
        const versionedNpmRoot = join(
          globalDir,
          "npm",
          "node_modules",
          "@profile-fixture",
          "versioned-delta",
        );
        const protocolGitGlobalSource =
          "git:https://github.com/profile-fixture/protocol-delta.git";
        const protocolGitProjectSource =
          "git:ssh://git@github.com/profile-fixture/protocol-delta.git";
        const protocolGitRoot = join(
          globalDir,
          "git",
          "github.com",
          "profile-fixture",
          "protocol-delta",
        );
        const tildeSource = "~/delta-tools";
        const tildeRoot = join(isolatedHome, "delta-tools");
        const invalidGitSource = "git:https://";
        const windowsAbsoluteSource = "C:\\delta-tools";
        const windowsTildeSource = "~\\delta-tools";
        const sources = [
          npmSource,
          gitSource,
          tildeSource,
          invalidGitSource,
          windowsAbsoluteSource,
          windowsTildeSource,
        ];

        writePackageFixture(npmRoot, ["extensions/one.ts", "extensions/two.ts"]);
        writePackageFixture(gitRoot, ["extensions/one.ts", "extensions/two.ts"]);
        writePackageFixture(versionedNpmRoot, ["extensions/one.ts", "extensions/two.ts"]);
        writePackageFixture(protocolGitRoot, ["extensions/one.ts", "extensions/two.ts"]);
        writePackageFixture(tildeRoot, ["extensions/one.ts", "extensions/two.ts"]);
        writePackageFixture(resolve(globalDir, invalidGitSource), ["extensions/global.ts"]);
        writePackageFixture(resolve(globalDir, windowsAbsoluteSource), ["extensions/global.ts"]);
        writePackageFixture(resolve(globalDir, windowsTildeSource), ["extensions/global.ts"]);

        writeFileSync(
          join(globalDir, "settings.json"),
          JSON.stringify({
            packages: [
              ...sources,
              versionedNpmGlobalSource,
              protocolGitGlobalSource,
            ],
          }),
        );
        writeFileSync(
          join(projectDir, ".pi", "settings.json"),
          JSON.stringify({
            packages: [
              ...sources.map((source) => ({
                source,
                autoload: false,
                extensions: ["-extensions/two.ts"],
              })),
              {
                source: versionedNpmProjectSource,
                autoload: false,
                extensions: ["-extensions/two.ts"],
              },
              {
                source: protocolGitProjectSource,
                autoload: false,
                extensions: ["-extensions/two.ts"],
              },
            ],
          }),
        );

        for (const [name, source] of [
          ["npm-delta", npmSource],
          ["git-delta", gitSource],
          ["tilde-delta", tildeSource],
          ["versioned-npm-delta", versionedNpmProjectSource],
          ["protocol-git-delta", protocolGitProjectSource],
          ["invalid-git-delta", invalidGitSource],
          ["windows-absolute-delta", windowsAbsoluteSource],
          ["windows-tilde-delta", windowsTildeSource],
        ] as const) {
          writeAgentFile(
            projectAgentsDir,
            name,
            `name: ${name}\nextensions:\n  - package: ${JSON.stringify(source)}`,
          );
        }

        const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
        assert.deepEqual(
          discovery.agents.find((agent) => agent.name === "npm-delta")?.extensionPaths,
          [realpathSync(join(npmRoot, "extensions", "one.ts"))],
        );
        assert.deepEqual(
          discovery.agents.find((agent) => agent.name === "git-delta")?.extensionPaths,
          [realpathSync(join(gitRoot, "extensions", "one.ts"))],
        );
        assert.deepEqual(
          discovery.agents.find((agent) => agent.name === "tilde-delta")?.extensionPaths,
          [realpathSync(join(tildeRoot, "extensions", "one.ts"))],
        );
        assert.deepEqual(
          discovery.agents.find((agent) => agent.name === "versioned-npm-delta")?.extensionPaths,
          [realpathSync(join(versionedNpmRoot, "extensions", "one.ts"))],
        );
        assert.deepEqual(
          discovery.agents.find((agent) => agent.name === "protocol-git-delta")?.extensionPaths,
          [realpathSync(join(protocolGitRoot, "extensions", "one.ts"))],
        );
        for (const name of [
          "invalid-git-delta",
          "windows-absolute-delta",
          "windows-tilde-delta",
        ]) {
          assert.equal(discovery.agents.some((agent) => agent.name === name), false);
          assert.ok(
            discovery.diagnostics.some((entry) =>
              entry.filePath.endsWith(`${name}.md`) &&
              entry.field?.startsWith("extensions[0]")
            ),
            `${name} should fail closed with an extension diagnostic`,
          );
        }
      } finally {
        restoreEnvVar("HOME", previousHome);
      }
    });
  });

  it("fails package resolution closed without installs, settings writes, or global fallback", async () => {
    await withIsolatedAgentEnv(async ({
      projectDir,
      projectAgentsDir,
      globalDir,
      globalAgentsDir,
    }) => {
      const projectConfigDir = join(projectDir, ".pi");
      const disabledSource = "./packages/disabled";
      const safeSource = "./packages/safe";
      const escapeSource = "./packages/escape";
      const missingSource = "npm:@profile-fixture/missing@0.0.0";
      const emptySource = "npm:@profile-fixture/empty@1.0.0";
      writePackageFixture(join(projectConfigDir, "packages", "disabled"), ["extensions/tool.ts"]);
      writePackageFixture(join(projectConfigDir, "packages", "safe"), ["extensions/tool.ts"]);

      const escapeRoot = join(projectConfigDir, "packages", "escape");
      mkdirSync(escapeRoot, { recursive: true });
      writeFileSync(
        join(escapeRoot, "package.json"),
        JSON.stringify({
          name: "escape-fixture",
          version: "1.0.0",
          pi: { extensions: ["escape.ts"] },
        }),
      );
      const outsideExtension = join(projectConfigDir, "outside.ts");
      writeFileSync(outsideExtension, "export default function () {}\n");
      symlinkSync(outsideExtension, join(escapeRoot, "escape.ts"));

      const emptyRoot = join(
        projectConfigDir,
        "npm",
        "node_modules",
        "@profile-fixture",
        "empty",
      );
      mkdirSync(emptyRoot, { recursive: true });
      writeFileSync(
        join(emptyRoot, "package.json"),
        JSON.stringify({ name: "@profile-fixture/empty", version: "1.0.0" }),
      );

      writeFileSync(join(globalDir, "settings.json"), JSON.stringify({ packages: [] }));
      const projectSettingsPath = join(projectConfigDir, "settings.json");
      const projectSettings = JSON.stringify({
        packages: [
          { source: disabledSource, extensions: [] },
          safeSource,
          escapeSource,
          missingSource,
          emptySource,
        ],
      });
      writeFileSync(projectSettingsPath, projectSettings);

      writeAgentFile(globalAgentsDir, "shadowed", "name: shadowed");
      writeAgentFile(
        projectAgentsDir,
        "shadowed",
        `name: shadowed\nextensions:\n  - package: ${missingSource}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "disabled-package",
        `name: disabled-package\nextensions:\n  - package: ${disabledSource}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "absent-selector",
        `name: absent-selector\nextensions:\n  - package: ${safeSource}\n    paths: [extensions/missing.ts]`,
      );
      writeAgentFile(
        projectAgentsDir,
        "escaping-resource",
        `name: escaping-resource\nextensions:\n  - package: ${escapeSource}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "empty-package",
        `name: empty-package\nextensions:\n  - package: ${emptySource}`,
      );

      const missingInstall = join(
        projectConfigDir,
        "npm",
        "node_modules",
        "@profile-fixture",
        "missing",
      );
      assert.equal(existsSync(missingInstall), false);

      const packagePrototype = DefaultPackageManager.prototype as any;
      const settingsPrototype = SettingsManager.prototype as any;
      const originalResolve = packagePrototype.resolve;
      const restoredMethods: Array<[any, string, any]> = [];
      const missingActions: Array<{ source: string; action: string }> = [];
      packagePrototype.resolve = function (onMissing: (source: string) => Promise<string>) {
        assert.equal(typeof onMissing, "function");
        return originalResolve.call(this, async (source: string) => {
          const action = await onMissing(source);
          missingActions.push({ source, action });
          return action;
        });
      };
      for (const [target, methods] of [
        [packagePrototype, [
          "installParsedSource",
          "runCommand",
          "runCommandCapture",
          "spawnCommand",
          "spawnCaptureCommand",
        ]],
        [settingsPrototype, ["setPackages", "setProjectPackages", "flush"]],
      ] as const) {
        for (const method of methods) {
          const original = target[method];
          restoredMethods.push([target, method, original]);
          target[method] = () => {
            throw new Error(`forbidden package-resolution side effect: ${method}`);
          };
        }
      }

      let discovery: Awaited<ReturnType<typeof discoverAgentDefinitions>>;
      try {
        discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      } finally {
        packagePrototype.resolve = originalResolve;
        for (const [target, method, original] of restoredMethods) target[method] = original;
      }
      assert.deepEqual(missingActions, [{ source: missingSource, action: "skip" }]);
      assert.equal(readFileSync(projectSettingsPath, "utf8"), projectSettings);
      assert.equal(existsSync(missingInstall), false);
      for (const name of [
        "shadowed",
        "disabled-package",
        "absent-selector",
        "escaping-resource",
        "empty-package",
      ]) {
        assert.equal(discovery.agents.some((agent) => agent.name === name), false, name);
      }
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("shadowed.md") && /not installed/.test(entry.message)
      ));
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("disabled-package.md") && /no enabled extension/.test(entry.message)
      ));
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("absent-selector.md") && /does not exist/.test(entry.message)
      ));
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("escaping-resource.md") && /escapes package root/.test(entry.message)
      ));
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("empty-package.md") && /no enabled extension/.test(entry.message)
      ));
    });
  });

  it("contains malformed package settings as per-profile diagnostics", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      const source = "./packages/global-fallback";
      const packageRoot = join(globalDir, "packages", "global-fallback");
      writePackageFixture(packageRoot, ["extensions/tool.ts"]);
      writeFileSync(join(globalDir, "settings.json"), JSON.stringify({ packages: [source] }));
      writeFileSync(join(projectDir, ".pi", "settings.json"), "{ invalid json");
      writeAgentFile(
        globalAgentsDir,
        "global-valid",
        `name: global-valid\nextensions:\n  - package: ${source}`,
      );
      writeAgentFile(
        projectAgentsDir,
        "project-fallback-blocked",
        `name: project-fallback-blocked\nextensions:\n  - package: ${source}`,
      );
      writeAgentFile(projectAgentsDir, "project-no-extensions", "name: project-no-extensions");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.deepEqual(
        discovery.agents.find((agent) => agent.name === "global-valid")?.extensionPaths,
        [realpathSync(join(packageRoot, "extensions", "tool.ts"))],
      );
      assert.ok(discovery.agents.some((agent) => agent.name === "project-no-extensions"));
      assert.equal(
        discovery.agents.some((agent) => agent.name === "project-fallback-blocked"),
        false,
      );
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("project-fallback-blocked.md") &&
        entry.field === "extensions[0].package" &&
        /cannot determine trusted project package overrides safely/.test(entry.message)
      ));
    });

    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      writeFileSync(join(globalDir, "settings.json"), JSON.stringify({ packages: {} }));
      writeFileSync(
        join(projectDir, ".pi", "settings.json"),
        JSON.stringify({
          packages: [
            { source: "./broken", extensions: {} },
            { source: "./typo", extensons: [] },
            null,
          ],
        }),
      );
      writeAgentFile(
        globalAgentsDir,
        "bad-global-settings",
        "name: bad-global-settings\nextensions:\n  - package: ./anything",
      );
      writeAgentFile(
        projectAgentsDir,
        "bad-project-entry",
        "name: bad-project-entry\nextensions:\n  - package: ./broken",
      );
      writeAgentFile(
        projectAgentsDir,
        "typo-project-entry",
        "name: typo-project-entry\nextensions:\n  - package: ./typo",
      );
      writeAgentFile(projectAgentsDir, "still-valid", "name: still-valid");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.ok(discovery.agents.some((agent) => agent.name === "still-valid"));
      assert.equal(discovery.agents.some((agent) => agent.name === "bad-global-settings"), false);
      assert.equal(discovery.agents.some((agent) => agent.name === "bad-project-entry"), false);
      assert.equal(discovery.agents.some((agent) => agent.name === "typo-project-entry"), false);
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("bad-global-settings.md") && /packages must be an array/.test(entry.message)
      ));
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("bad-project-entry.md") &&
        /project package configuration|project package overrides/.test(entry.message)
      ));
      assert.ok(discovery.diagnostics.some((entry) =>
        entry.filePath.endsWith("typo-project-entry.md") &&
        /unsupported field "extensons"/.test(entry.message)
      ));
    });
  });

  it("excludes a profile when Pi package resolution throws", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      const source = "./packages/throws";
      writeFileSync(
        join(projectDir, ".pi", "settings.json"),
        JSON.stringify({ packages: [source] }),
      );
      writeAgentFile(
        projectAgentsDir,
        "resolver-error",
        `name: resolver-error\nextensions:\n  - package: ${source}`,
      );

      const prototype = DefaultPackageManager.prototype as any;
      const originalResolve = prototype.resolve;
      prototype.resolve = async () => {
        throw new Error("fixture resolver failure");
      };
      try {
        const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
        assert.equal(discovery.agents.some((agent) => agent.name === "resolver-error"), false);
        assert.ok(discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("resolver-error.md") &&
          entry.field === "extensions[0].package" &&
          /fixture resolver failure/.test(entry.message)
        ));
      } finally {
        prototype.resolve = originalResolve;
      }
    });
  });

  it("shares asynchronous resolution diagnostics across list, spawn, and command paths", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      const source = "npm:@profile-fixture/unavailable@0.0.0";
      const settingsPath = join(projectDir, ".pi", "settings.json");
      writeFileSync(settingsPath, JSON.stringify({ packages: [source] }));
      writeAgentFile(
        projectAgentsDir,
        "unavailable",
        `name: unavailable\nextensions:\n  - package: ${source}`,
      );
      const { api, registeredTools, registeredCommands, sentUserMessages } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const context = createMockContext(projectDir, true);
      const notifications: string[] = [];
      context.ui.notify = (message: string) => notifications.push(message);

      const listTool = registeredTools.find((tool) => tool.name === "subagents_list");
      const spawnTool = registeredTools.find((tool) => tool.name === "subagent");
      const command = registeredCommands.find((entry) => entry.name === "subagent");
      assert.ok(listTool && spawnTool && command);

      const listed = await listTool.execute("list", {}, undefined, undefined, context);
      const spawned = await spawnTool.execute(
        "spawn",
        { agent: "unavailable", task: "test" },
        undefined,
        undefined,
        context,
      );
      await command.handler("unavailable test", context);

      assert.equal(listed.details?.agents.length, 0);
      assert.equal(spawned.details?.error, "unknown agent");
      assert.equal(sentUserMessages.length, 0);
      for (const text of [listed.content[0].text, spawned.content[0].text, notifications[0]]) {
        assert.match(text, /unavailable/);
        assert.match(text, /extensions\[0\]\.package/);
        assert.match(text, /not installed/);
      }
    });
  });

  it("rejects unknown built-ins and every malformed extension shape", () => {
    const invalidCases = [
      { name: "extensions mapping", yaml: "extensions: { package: pkg }", field: "extensions" },
      { name: "scalar entry", yaml: "extensions: [pkg]", field: "extensions[0]" },
      { name: "missing package", yaml: "extensions:\n  - paths: [index.ts]", field: "extensions[0].package" },
      { name: "empty package", yaml: "extensions:\n  - package: '   '", field: "extensions[0].package" },
      { name: "unknown key", yaml: "extensions:\n  - package: pkg\n    alias: web", field: "extensions[0].alias" },
      { name: "duplicate package", yaml: "extensions:\n  - package: pkg\n  - package: pkg", field: "extensions[1].package" },
      { name: "scalar paths", yaml: "extensions:\n  - package: pkg\n    paths: index.ts", field: "extensions[0].paths" },
      { name: "empty paths", yaml: "extensions:\n  - package: pkg\n    paths: []", field: "extensions[0].paths" },
      { name: "empty selector", yaml: "extensions:\n  - package: pkg\n    paths: ['']", field: "extensions[0].paths[0]" },
      { name: "non-string selector", yaml: "extensions:\n  - package: pkg\n    paths: [42]", field: "extensions[0].paths[0]" },
      { name: "duplicate selector", yaml: "extensions:\n  - package: pkg\n    paths: [index.ts, index.ts]", field: "extensions[0].paths[1]" },
      { name: "absolute selector", yaml: "extensions:\n  - package: pkg\n    paths: [/index.ts]", field: "extensions[0].paths[0]" },
      { name: "Windows absolute selector", yaml: "extensions:\n  - package: pkg\n    paths: ['C:\\index.ts']", field: "extensions[0].paths[0]" },
      { name: "Windows drive selector", yaml: "extensions:\n  - package: pkg\n    paths: ['C:relative\\index.ts']", field: "extensions[0].paths[0]" },
      { name: "Windows drive parent slash", yaml: "extensions:\n  - package: pkg\n    paths: ['C:../index.ts']", field: "extensions[0].paths[0]" },
      { name: "Windows drive parent backslash", yaml: "extensions:\n  - package: pkg\n    paths: ['C:..\\index.ts']", field: "extensions[0].paths[0]" },
      { name: "dot selector", yaml: "extensions:\n  - package: pkg\n    paths: [./index.ts]", field: "extensions[0].paths[0]" },
      { name: "parent selector", yaml: "extensions:\n  - package: pkg\n    paths: [lib/../index.ts]", field: "extensions[0].paths[0]" },
    ];

    for (const invalid of invalidCases) {
      const parsed = parseAgentDefinition(
        `---\nname: invalid\n${invalid.yaml}\n---\nbody`,
        `/tmp/${invalid.name}.md`,
        "global",
      );
      assert.equal(parsed.agent, null, invalid.name);
      assert.ok(
        parsed.diagnostics.some((entry) => entry.field === invalid.field),
        `${invalid.name}: expected diagnostic for ${invalid.field}`,
      );
    }

    const unknownBuiltin = parseAgentDefinition(
      "---\nname: invalid\nbuiltin-tools: [read, web_search]\n---\nbody",
      "/tmp/unknown-builtin.md",
      "global",
    );
    assert.equal(unknownBuiltin.agent, null);
    assert.ok(
      unknownBuiltin.diagnostics.some((entry) =>
        entry.field === "builtin-tools" && /web_search/.test(entry.message)
      ),
    );
  });

  it("accepts the strict AGY profile contract and preserves read-tool order", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "name: agy-scout",
        "description: Read-only scout",
        "cli: agy",
        "model: gemini-3.8-flash",
        "thinking: medium",
        "builtin-tools: [read, grep, find, ls, read]",
        "disable-model-invocation: true",
        "---",
        "Inspect without changing files.",
      ].join("\n"),
      "/tmp/agy-scout.md",
      "global",
    );
    assert.deepEqual(parsed.diagnostics, []);
    assert.equal(parsed.agent?.cli, "agy");
    assert.deepEqual(parsed.agent?.builtinTools, ["read", "grep", "find", "ls"]);
    assert.deepEqual(translateAgyTools(parsed.agent?.builtinTools ?? []), [
      "view_file", "grep_search", "find_by_name", "list_dir",
    ]);
  });

  it("parses an ordered AGY and Pi model-chain as one canonical profile", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "name: scout",
        "description: Read-only scout",
        "builtin-tools: [read, grep, find, ls]",
        "model-chain:",
        "  - cli: agy",
        "    model: gemini-3.8-flash",
        "    thinking: medium",
        "  - cli: pi",
        "    model: cursor/gemini-3.8-flash",
        "    thinking: high",
        "    session-mode: standalone",
        "    system-prompt: append",
        "  - cli: pi",
        "    model: openai-codex/gpt-5.6-luna",
        "---",
        "Inspect without changing files.",
      ].join("\n"),
      "/tmp/scout-chain.md",
      "global",
    );
    assert.deepEqual(parsed.diagnostics, []);
    assert.equal(parsed.agent?.model, undefined);
    assert.deepEqual(parsed.agent?.modelChain?.map((target) => ({
      cli: target.cli,
      model: target.model,
      thinking: target.thinking,
      sessionMode: target.sessionMode,
      systemPromptMode: target.systemPromptMode,
    })), [
      { cli: "agy", model: "gemini-3.8-flash", thinking: "medium", sessionMode: undefined, systemPromptMode: undefined },
      { cli: "pi", model: "cursor/gemini-3.8-flash", thinking: "high", sessionMode: "standalone", systemPromptMode: "append" },
      { cli: "pi", model: "openai-codex/gpt-5.6-luna", thinking: undefined, sessionMode: undefined, systemPromptMode: undefined },
    ]);
  });

  it("rejects malformed chains, mixed ownership, Claude, mutation, nesting, and indexed target fields", () => {
    const cases = [
      { yaml: "model-chain: []", field: "model-chain" },
      { yaml: "model-chain:\n  - { cli: pi, model: one }", field: "model-chain" },
      { yaml: "model: flat\nmodel-chain:\n  - { cli: pi, model: one }\n  - { cli: pi, model: two }", field: "model" },
      { yaml: "builtin-tools: [write]\nmodel-chain:\n  - { cli: pi, model: one }\n  - { cli: pi, model: two }", field: "builtin-tools" },
      { yaml: "subagent_agents: []\nmodel-chain:\n  - { cli: pi, model: one }\n  - { cli: pi, model: two }", field: "subagent_agents" },
      { yaml: "model-chain:\n  - { cli: claude, model: one }\n  - { cli: pi, model: two }", field: "model-chain[0].cli" },
      { yaml: "model-chain:\n  - { cli: agy, model: one, extensions: [] }\n  - { cli: pi, model: two }", field: "model-chain[0].extensions" },
      { yaml: "model-chain:\n  - { cli: pi, model: one, auto-exit: true }\n  - { cli: pi, model: two }", field: "model-chain[0].auto-exit" },
      { yaml: "model-chain:\n  - { cli: pi, model: one, extensions: [] }\n  - { cli: pi, model: two }", field: "model-chain[0].extensions" },
      { yaml: "model-chain:\n  - { cli: pi }\n  - { cli: pi, model: two }", field: "model-chain[0].model" },
    ];
    for (const [index, fixture] of cases.entries()) {
      const parsed = parseAgentDefinition(
        `---\nname: invalid-chain-${index}\n${fixture.yaml}\n---\nbody`,
        `/tmp/invalid-chain-${index}.md`,
        "global",
      );
      assert.equal(parsed.agent, null, fixture.yaml);
      assert.ok(parsed.diagnostics.some((entry) => entry.field === fixture.field), fixture.yaml);
    }
  });

  it("prepares every chain target up front and rejects runtime model overrides", () => {
    const parsed = parseAgentDefinition(
      "---\nname: chain\nbuiltin-tools: [read]\nmodel-chain:\n  - { cli: agy, model: gemini, thinking: medium }\n  - { cli: pi, model: openai/test, session-mode: lineage-only }\n---\nShared role",
      "/tmp/chain.md",
      "global",
    );
    assert.ok(parsed.agent);
    const agent = {
      ...parsed.agent!,
      extensionPaths: [],
      modelChain: parsed.agent!.modelChain!.map((target) => ({ ...target, extensionPaths: [] })),
    } as any;
    const sandbox = testApi.prepareAgentSandbox(agent);
    assert.ok("sandbox" in sandbox);
    const rejected = testApi.prepareAgentLaunch(
      { agent: "chain", task: "Inspect", model: "override" },
      agent,
      sandbox.sandbox,
      "/tmp",
    );
    assert.match(rejected.error, /model-chain.*override/i);
    const prepared = testApi.prepareAgentLaunch(
      { agent: "chain", task: "Inspect" },
      agent,
      sandbox.sandbox,
      "/tmp",
    );
    assert.ok("launch" in prepared && "chainTargets" in prepared.launch);
    assert.deepEqual(prepared.launch.chainTargets.map((entry: any) => ({
      harness: entry.launch.harness,
      model: entry.launch.effectiveModel,
      autoExit: entry.launch.loadout?.autoExit ?? null,
      sessionMode: entry.launch.launchBehavior.sessionMode,
    })), [
      { harness: "agy", model: "gemini", autoExit: null, sessionMode: "standalone" },
      { harness: "pi", model: "openai/test", autoExit: true, sessionMode: "lineage-only" },
    ]);
  });

  it("rejects every incompatible AGY field even when explicitly empty", () => {
    for (const line of [
      "extensions: []",
      "skill: ''",
      "skills: []",
      "subagent_agents: []",
      "system-prompt: append",
      "session-mode: standalone",
      "auto-exit: false",
      "interactive: false",
    ]) {
      const parsed = parseAgentDefinition(
        `---\nname: agy-invalid\ncli: agy\n${line}\n---\nbody`,
        "/tmp/agy-invalid.md",
        "global",
      );
      assert.equal(parsed.agent, null, line);
      assert.ok(parsed.diagnostics.some((entry) => entry.field === line.split(":", 1)[0]), line);
    }
  });

  it("rejects AGY mutation and shell built-ins while defaulting to no tools", () => {
    const empty = parseAgentDefinition(
      "---\nname: agy-empty\ncli: agy\n---\nbody",
      "/tmp/agy-empty.md",
      "global",
    );
    assert.deepEqual(empty.agent?.builtinTools, []);
    assert.deepEqual(translateAgyTools([]), []);

    for (const tool of ["write", "edit", "bash", "powershell"]) {
      const parsed = parseAgentDefinition(
        `---\nname: agy-${tool}\ncli: agy\nbuiltin-tools: [${tool}]\n---\nbody`,
        `/tmp/agy-${tool}.md`,
        "global",
      );
      assert.equal(parsed.agent, null);
      assert.ok(parsed.diagnostics.some((entry) =>
        entry.field === "builtin-tools" && /supported tools: read, grep, find, ls/.test(entry.message)
      ));
    }
  });

  it("rejects Pi capability fields on Claude profiles even when empty", () => {
    for (const capability of ["builtin-tools: []", "extensions: []"]) {
      const parsed = parseAgentDefinition(
        `---\nname: claude-agent\ncli: claude\n${capability}\n---\nbody`,
        "/tmp/claude-agent.md",
        "global",
      );
      assert.equal(parsed.agent, null);
      assert.ok(
        parsed.diagnostics.some((entry) =>
          entry.field === capability.split(":", 1)[0] && /Pi-only/.test(entry.message)
        ),
      );
    }
  });

  it("excludes invalid enum values with a field-specific diagnostic", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "invalid-mode-test-agent",
        [
          "name: invalid-mode-test-agent",
          "model: anthropic/test-invalid",
          "session-mode: sideways",
        ].join("\n"),
      );

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.equal(
        discovery.agents.some((agent) => agent.name === "invalid-mode-test-agent"),
        false,
      );
      assert.ok(
        discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("invalid-mode-test-agent.md") && entry.field === "session-mode"
        ),
      );
    });
  });

  it("parses YAML arrays, comma lists, strict booleans, and filename fallback", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "builtin-tools: [read, bash]",
        "skills: review, lint",
        "subagent_agents: [inspector]",
        "auto-exit: true",
        "interactive: false",
        "thinking: xhigh",
        "cli: pi",
        "---",
        "Profile body.",
      ].join("\n"),
      "/tmp/fallback-name.md",
      "global",
    );

    assert.ok(parsed.agent);
    assert.equal(parsed.agent.name, "fallback-name");
    assert.deepEqual(parsed.agent.builtinTools, ["read", "bash"]);
    assert.deepEqual(parsed.agent.extensions, []);
    assert.deepEqual(parsed.agent.skills, ["review", "lint"]);
    assert.deepEqual(parsed.agent.subagentAgents, ["inspector"]);
    assert.equal(parsed.agent.autoExit, true);
    assert.equal(parsed.agent.interactive, false);
    assert.equal(parsed.agent.thinking, "xhigh");
    assert.equal(parsed.agent.body, "Profile body.");
  });

  it("rejects unknown keys, conflicting aliases, non-string list entries, and pseudo-booleans", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "name: malformed",
        "skill: review",
        "skills: [lint]",
        "builtin-tools: [read, 42]",
        "auto-exit: \"true\"",
        "mystery: value",
        "---",
        "body",
      ].join("\n"),
      "/tmp/malformed.md",
      "global",
    );

    assert.equal(parsed.agent, null);
    assert.deepEqual(
      new Set(parsed.diagnostics.map((entry) => entry.field)),
      new Set(["mystery", "skill/skills", "builtin-tools", "auto-exit"]),
    );
  });

  it("rejects unterminated frontmatter and delimiter-bearing names or array entries", () => {
    const unterminated = parseAgentDefinition(
      "---\nname: broken\nbuiltin-tools: []\nbody without closing delimiter",
      "/tmp/broken.md",
      "global",
    );
    assert.equal(unterminated.agent, null);
    assert.ok(unterminated.diagnostics.some((entry) => entry.field === "frontmatter"));

    const scalarRoot = parseAgentDefinition(
      "---\n42\n---\nbody",
      "/tmp/scalar-root.md",
      "global",
    );
    assert.equal(scalarRoot.agent, null);
    assert.ok(scalarRoot.diagnostics.some((entry) => entry.field === "frontmatter"));

    const emptyEffectiveName = parseAgentDefinition(
      '---\nname: "   "\nbuiltin-tools: []\n---\nbody',
      "/tmp/empty-name.md",
      "global",
    );
    assert.equal(emptyEffectiveName.agent, null);
    assert.ok(emptyEffectiveName.diagnostics.some((entry) => entry.field === "name"));

    const commaName = parseAgentDefinition(
      "---\nname: safe,evil\nbuiltin-tools: []\n---\nbody",
      "/tmp/comma-name.md",
      "global",
    );
    assert.equal(commaName.agent, null);
    assert.ok(commaName.diagnostics.some((entry) => entry.field === "name"));

    const commaGrant = parseAgentDefinition(
      '---\nname: parent\nsubagent_agents: ["safe,evil"]\n---\nbody',
      "/tmp/comma-grant.md",
      "global",
    );
    assert.equal(commaGrant.agent, null);
    assert.ok(commaGrant.diagnostics.some((entry) => entry.field === "subagent_agents"));

    const pathGrant = parseAgentDefinition(
      "---\nname: parent\nsubagent_agents: [child/name]\n---\nbody",
      "/tmp/path-grant.md",
      "global",
    );
    assert.equal(pathGrant.agent, null);
    assert.ok(
      pathGrant.diagnostics.some((entry) =>
        entry.field === "subagent_agents" && /path separators/.test(entry.message)
      ),
    );
  });

  it("rejects an empty profile body", () => {
    const parsed = parseAgentDefinition(
      "---\nname: empty-body\nbuiltin-tools: []\n---\n",
      "/tmp/empty-body.md",
      "global",
    );
    assert.equal(parsed.agent, null);
    assert.ok(parsed.diagnostics.some((entry) => entry.field === "body"));
  });

  it("carries a filename-mismatched canonical definition into launch preparation", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir }) => {
      const reviewSkill = writeSkillFixture(join(projectDir, ".pi", "skills"), "review");
      writeAgentFile(
        projectAgentsDir,
        "filename-only",
        [
          "name: declared-name",
          "model: provider/restricted",
          "builtin-tools: [read]",
          "skills: [review]",
          "thinking: medium",
          "subagent_agents: [child-agent]",
          "system-prompt: replace",
          "session-mode: lineage-only",
          "cwd: profile-workspace",
        ].join("\n"),
        "Canonical body.",
      );

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      const agent = discovery.agents.find((entry) => entry.name === "declared-name");
      assert.ok(agent);
      assert.equal(agent.filePath, join(projectAgentsDir, "filename-only.md"));

      const sandbox = testApi.prepareAgentSandbox(agent);
      assert.ok("sandbox" in sandbox);
      assert.deepEqual(sandbox.sandbox, {
        builtinTools: ["read"],
        extensionPaths: [],
        grantSpawning: true,
        mcpServerReferences: [],
        mcpSupportTools: [],
        skillPaths: [reviewSkill],
        inheritSkills: true,
      });
      const prepared = testApi.prepareAgentLaunch(
        { agent: "declared-name", task: "Inspect the change" },
        agent,
        sandbox.sandbox,
        projectDir,
      );
      assert.ok("launch" in prepared);
      const launch = prepared.launch;
      assert.equal(launch.effectiveModel, "provider/restricted");
      assert.equal("effectiveSkills" in launch, false);
      assert.equal(launch.effectiveThinking, "medium");
      assert.equal(launch.effectiveCwd, join(globalDir, "profile-workspace"));
      assert.equal(launch.launchBehavior.sessionMode, "lineage-only");
      assert.match(launch.fullTask, /Inspect the change/);
      assert.doesNotMatch(launch.fullTask, /Canonical body/);
      assert.deepEqual(launch.capabilityEnvironment, [
        `${SUBAGENT_BUILTIN_TOOLS_ENV}='read'`,
        `${SUBAGENT_CAPABILITY_VERSION_ENV}=2`,
        "PI_SUBAGENT_ALLOWED='child-agent'",
        `${SUBAGENT_MCP_REFERENCES_ENV}='[]'`,
        `${SUBAGENT_MCP_SUPPORT_TOOLS_ENV}=''`,
      ]);
      assert.deepEqual(launch.loadout, {
        version: 3,
        capabilityMode: "registry-capabilities",
        agent: "declared-name",
        builtinTools: ["read"],
        extensionPaths: [],
        grantSpawning: true,
        mcpServerReferences: [],
        mcpSupportTools: [],
        skillPaths: [reviewSkill],
        inheritSkills: true,
        model: "provider/restricted",
        thinking: "medium",
        systemPromptMode: "replace",
        identity: "Canonical body.",
        spawnable: ["child-agent"],
        // auto-exit is omitted in this profile, so the Pi default applies.
        autoExit: true,
        cwd: join(globalDir, "profile-workspace"),
        agentDir: globalDir,
      });

      const commandParts: string[] = [];
      testApi.applySandboxToParts(commandParts, launch.loadout, {
        artifactDir: projectDir,
        name: "runtime-name",
        artifactId: "canonical-launch",
      });
      assert.deepEqual(commandParts.slice(0, 2), ["--model", "'provider/restricted:medium'"]);
      assert.ok(commandParts.includes("--no-extensions"));
      assert.ok(commandParts.includes("--no-builtin-tools"));
      assert.equal(commandParts.includes("--tools"), false);
      assert.equal(commandParts.includes("--no-skills"), false);
      assert.deepEqual(
        commandParts.flatMap((part, index) => part === "--skill" ? [commandParts[index + 1]] : []),
        [shellEscape(reviewSkill)],
      );
      const extensionPaths = commandParts
        .flatMap((part, index) => part === "-e" ? [commandParts[index + 1].slice(1, -1)] : []);
      assert.deepEqual(extensionPaths, [
        fileURLToPath(new URL("../pi-extension/subagents/subagent-runtime-control.ts", import.meta.url)),
        fileURLToPath(new URL("../pi-extension/subagents/index.ts", import.meta.url)),
        fileURLToPath(new URL("../pi-extension/subagents/subagent-capability-activation.ts", import.meta.url)),
      ]);
    });
  });

  it("prepares AGY as a separate external harness without a Pi loadout", () => {
    const parsed = parseAgentDefinition(
      [
        "---",
        "name: agy-reviewer",
        "cli: agy",
        "model: gemini-3.8-flash",
        "thinking: high",
        "builtin-tools: [read, grep, find, ls]",
        "---",
        "Review only.",
      ].join("\n"),
      "/tmp/agy-reviewer.md",
      "global",
    );
    assert.ok(parsed.agent);
    const agent = { ...parsed.agent, extensionPaths: [] };
    const sandbox = testApi.prepareAgentSandbox(agent);
    assert.ok("sandbox" in sandbox);
    const prepared = testApi.prepareAgentLaunch(
      { agent: "agy-reviewer", task: "Review", cwd: "/tmp" },
      agent,
      sandbox.sandbox,
      "/project",
    );
    assert.ok("launch" in prepared);
    assert.equal(prepared.launch.harness, "agy");
    assert.equal(prepared.launch.loadout, null);
    assert.deepEqual(prepared.launch.agyNativeTools, [
      "view_file", "grep_search", "find_by_name", "list_dir",
    ]);
    assert.equal(prepared.launch.effectiveModel, "gemini-3.8-flash");
    assert.equal(prepared.launch.effectiveThinking, "high");
    assert.equal(prepared.launch.launchBehavior.sessionMode, "standalone");
    assert.equal(prepared.launch.launchBehavior.seededSessionMode, null);
    assert.equal(prepared.launch.systemPromptMode, undefined);
  });

  describe("Pi profile defaults for omitted fields", () => {
    function prepareFromMarkdown(
      markdown: string,
      params: Record<string, unknown> = {},
      activeCwd = "/tmp",
      trusted = false,
    ) {
      const parsed = parseAgentDefinition(markdown, "/tmp/defaults-agent.md", "global");
      assert.ok(parsed.agent, JSON.stringify(parsed.diagnostics));
      const agent = {
        ...parsed.agent!,
        extensionPaths: [],
        ...(parsed.agent!.modelChain
          ? { modelChain: parsed.agent!.modelChain.map((target) => ({ ...target, extensionPaths: [] })) }
          : {}),
      } as any;
      const sandbox = testApi.prepareAgentSandbox(agent);
      assert.ok("sandbox" in sandbox);
      const prepared = testApi.prepareAgentLaunch(
        { agent: agent.name, name: "Runtime", task: "Do the work", ...params },
        agent,
        sandbox.sandbox,
        activeCwd,
        trusted,
      );
      assert.ok("launch" in prepared, (prepared as any).error);
      return prepared.launch;
    }

    describe("APPEND_SYSTEM", () => {
      const role = "Role body.\n\nKeep this intact.";
      const markdown = (fields = "", body = role) => `---\nname: reader\n${fields}\n---\n${body}`;
      const append = "--append-system-prompt";

      function promptFiles(loadout: SubagentLoadout, artifactDir: string, id: string, expectedFlags: string[]) {
        const parts: string[] = [];
        testApi.applySandboxToParts(parts, loadout, { artifactDir, name: "Reader", artifactId: id });
        const flags = parts.filter((part) => part === append || part === "--system-prompt");
        assert.deepEqual(flags, expectedFlags);
        const paths = parts.flatMap((part, i) => {
          if (!flags.includes(part)) return [];
          const path = parts[i + 1].slice(1, -1).replaceAll("'\\''", "'");
          assert.equal(parts[i + 1], shellEscape(path));
          assert.equal(dirname(path), join(artifactDir, "context"));
          return [path];
        });
        assert.equal(new Set(paths).size, paths.length);
        return paths;
      }

      async function loadPrompts(loadout: SubagentLoadout, paths: string[], systemPrompt?: string) {
        const loader = new DefaultResourceLoader({
          cwd: loadout.cwd, agentDir: loadout.agentDir, settingsManager: SettingsManager.inMemory(),
          noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true,
          appendSystemPrompt: paths.length ? paths : undefined, systemPrompt,
        });
        await loader.reload();
        return loader.getAppendSystemPrompt();
      }

      it("passes the trusted default before the exact role and replays v2/v3 after changes", async () => {
        await withIsolatedAgentEnv(async ({ projectDir, globalDir, globalAgentsDir }) => {
          const project = join(projectDir, ".pi", "APPEND_SYSTEM.md");
          const profile = join(globalAgentsDir, "reader.md");
          const artifacts = join(globalDir, "reader's artifacts");
          const original = "First line.\n\nSecond line.\n";
          writeFileSync(join(globalDir, "APPEND_SYSTEM.md"), "Global");
          for (const [version, fields] of [
            [2, ""],
            [3, "system-prompt: append\ndisable-default-append-system: false\ninherit-skills: false"],
          ] as const) {
            writeFileSync(project, original);
            writeFileSync(profile, markdown(fields));
            const spawn = (trusted: boolean) => prepareFromMarkdown(readFileSync(profile, "utf8"), {}, projectDir, trusted);
            const launch = spawn(true);
            const { loadout } = launch;
            assert.equal(loadout.version, version);
            assert.equal(loadout.defaultAppendSystem, original);
            assert.equal(launch.fullTask.includes(original), false);
            const paths = promptFiles(loadout, artifacts, `start-${version}`, [append, append]);
            assert.deepEqual(paths.map((path) => readFileSync(path, "utf8")), [original, role]);
            assert.deepEqual(await loadPrompts(loadout, paths), [original, role]);

            const session = join(globalDir, `v${version}.jsonl`);
            const { defaultAppendSystem, ...preFix } = loadout;
            writeSubagentLoadout(session, preFix);
            const oldPaths = promptFiles(readSubagentLoadout(session)!, artifacts, `old-${version}`, [append]);
            assert.deepEqual(await loadPrompts(preFix, oldPaths), [role]);
            writeSubagentLoadout(session, loadout);
            writeFileSync(project, "Edited");
            writeFileSync(profile, markdown(fields, "Changed role"));
            assert.equal(spawn(true).loadout.defaultAppendSystem, "Edited");
            new ProjectTrustStore(globalDir).set(projectDir, false);
            const denied = spawn(false).loadout;
            assert.equal(denied.defaultAppendSystem, "Global");
            assert.equal(denied.identity, "Changed role");
            rmSync(project);
            assert.equal(spawn(true).loadout.defaultAppendSystem, "Global");
            const saved = readSubagentLoadout(session);
            assert.deepEqual(saved, loadout);
            const replay = promptFiles(saved!, artifacts, `resume-${version}`, [append, append]);
            assert.deepEqual(replay.map((path) => readFileSync(path, "utf8")), [original, role]);
          }
        });
      });

      it("uses only the child's trust and agent directory, never reading denied or unknown resources", async (t) => {
        await withIsolatedAgentEnv(({ projectDir, globalDir }) => {
          const child = join(projectDir, "nested");
          mkdirSync(join(child, ".pi"), { recursive: true });
          const project = join(child, ".pi", "APPEND_SYSTEM.md");
          const settings = join(child, ".pi", "settings.json");
          writeFileSync(project, "Child");
          writeFileSync(settings, '{"defaultProjectTrust":"always"}');
          writeFileSync(join(globalDir, "APPEND_SYSTEM.md"), "Global");
          writeFileSync(join(projectDir, ".pi", "APPEND_SYSTEM.md"), "Parent");
          const spawn = (cwd: string, trusted = true) => prepareFromMarkdown(markdown(), { cwd }, projectDir, trusted).loadout;
          const reads = t.mock.method(fs, "readFileSync");
          syncBuiltinESMExports();
          try {
            assert.equal(spawn(child).defaultAppendSystem, "Global");
            assert.equal(existsSync(join(globalDir, "trust.json")), false);
            writeFileSync(join(globalDir, "settings.json"), '{"defaultProjectTrust":"always"}');
            const trust = new ProjectTrustStore(globalDir);
            trust.set(child, false);
            assert.equal(spawn(child).defaultAppendSystem, "Global");
            assert.equal(spawn(projectDir, false).defaultAppendSystem, "Global");
            writeFileSync(join(globalDir, "trust.json"), "invalid");
            assert.equal(spawn(child).defaultAppendSystem, "Global");
            const accessed = reads.mock.calls.map((call) => call.arguments[0]);
            assert.ok(accessed.includes(join(globalDir, "APPEND_SYSTEM.md")));
            assert.ok(!accessed.includes(project) && !accessed.includes(settings));
            assert.ok(!accessed.includes(join(projectDir, ".pi", "APPEND_SYSTEM.md")));
          } finally {
            reads.mock.restore();
            syncBuiltinESMExports();
          }
          rmSync(join(globalDir, "trust.json"));
          assert.equal(spawn(child, false).defaultAppendSystem, "Child");
          const local = join(child, ".pi", "agent");
          mkdirSync(local);
          writeFileSync(join(local, "APPEND_SYSTEM.md"), "Local");
          assert.equal(spawn(child).defaultAppendSystem, "Local");
          new ProjectTrustStore(local).set(child, true);
          assert.equal(spawn(child, false).defaultAppendSystem, "Child");
          rmSync(project);
          assert.equal(spawn(child).defaultAppendSystem, "Local", "no ancestor prompt search");
          const other = join(projectDir, ".pi", "agent");
          mkdirSync(other);
          writeFileSync(join(other, "APPEND_SYSTEM.md"), "Other");
          assert.equal(spawn(projectDir).defaultAppendSystem, "Other", "same cwd but different agent dir");
        });
      });

      it("keeps missing and opted-out defaults absent on replay; replace/task leave discovery to Pi", async () => {
        await withIsolatedAgentEnv(async ({ projectDir, globalDir }) => {
          const spawn = (fields: string) => prepareFromMarkdown(markdown(fields), {}, projectDir, true);
          const missing = spawn("").loadout;
          const source = join(globalDir, "APPEND_SYSTEM.md");
          mkdirSync(source);
          assert.ok(!("defaultAppendSystem" in spawn("").loadout), "not a readable file");
          rmSync(source, { recursive: true });
          writeFileSync(source, "New default");
          const optOut = "disable-default-append-system: true";
          for (const [id, loadout] of [["missing", missing], ["disabled", spawn(optOut).loadout]]) {
            assert.ok(!("defaultAppendSystem" in loadout));
            const session = join(globalDir, id);
            writeSubagentLoadout(session, loadout);
            const paths = promptFiles(readSubagentLoadout(session)!, globalDir, id, [append]);
            assert.deepEqual(await loadPrompts(loadout, paths), [role]);
          }
          for (const mode of ["task", "replace"]) {
            const { loadout, fullTask } = spawn(`${optOut}\nsystem-prompt: ${mode}`);
            assert.ok(!("defaultAppendSystem" in loadout));
            assert.equal(fullTask.includes(role), mode === "task");
            const paths = promptFiles(loadout, globalDir, mode, mode === "task" ? [] : ["--system-prompt"]);
            if (mode === "replace") assert.equal(readFileSync(paths[0], "utf8"), role);
            assert.deepEqual(await loadPrompts(loadout, [], paths[0]), ["New default"]);
          }
        });
      });

      it("captures each Pi chain target separately and replays the native winner", async () => {
        await withIsolatedAgentEnv(({ projectDir, globalDir }) => {
          const project = join(projectDir, ".pi", "APPEND_SYSTEM.md");
          writeFileSync(project, "Project");
          const chain = markdown([
            "model-chain:",
            "  - { cli: agy, model: agy }",
            "  - { cli: pi, model: one, disable-default-append-system: true }",
            "  - { cli: pi, model: two, disable-default-append-system: false }",
          ].join("\n"));
          const { chainTargets } = prepareFromMarkdown(chain, {}, projectDir, true);
          const [agy, first, winner] = chainTargets.map((entry: any) => entry.launch.loadout);
          assert.equal(agy, null);
          assert.ok(!("defaultAppendSystem" in first));
          assert.equal(winner.defaultAppendSystem, "Project");
          const sessionFile = join(globalDir, "winner.jsonl");
          writeSubagentLoadout(sessionFile, winner);
          registerName(globalDir, "reader", { sessionFile, sessionId: "winner" });
          rmSync(project);
          const entry = resolveNameInRegistry(globalDir, "reader");
          assert.ok(entry && "sessionFile" in entry);
          const saved = readSubagentLoadout(entry.sessionFile);
          assert.deepEqual(saved, winner);
          const paths = promptFiles(saved!, globalDir, "winner", [append, append]);
          assert.deepEqual(paths.map((path) => readFileSync(path, "utf8")), ["Project", role]);
        });
      });

      it("rejects pseudo-booleans and non-Pi or chain-root placements with indexed diagnostics", () => {
        const key = "disable-default-append-system";
        const targets = "model-chain:\n  - { cli: pi, model: one }\n  - { cli: pi, model: two }";
        for (const [fields, field] of [
          [`${key}: "true"`, key], [`${key}: 0`, key], [`${key}: null`, key],
          [`cli: agy\n${key}: false`, key], [`cli: claude\n${key}: false`, key],
          [`${key}: false\n${targets}`, key],
          [targets.replace("model: two", `model: two, ${key}: "false"`), `model-chain[1].${key}`],
          [targets.replace("pi, model: one", `agy, model: one, ${key}: true`), `model-chain[0].${key}`],
        ]) {
          const parsed = parseAgentDefinition(markdown(fields), "/tmp/reader.md", "global");
          assert.equal(parsed.agent, null);
          assert.ok(parsed.diagnostics.some((entry) => entry.field === field), fields);
        }
      });
    });

    it("applyPiProfileDefaults fills only omitted Pi fields and leaves other harnesses untouched", () => {
      const base = { name: "x", body: "Role." } as any;
      assert.deepEqual(
        (({ autoExit, systemPromptMode, sessionMode }) => ({ autoExit, systemPromptMode, sessionMode }))(
          testApi.applyPiProfileDefaults(base),
        ),
        { autoExit: true, systemPromptMode: "append", sessionMode: "lineage-only" },
      );
      const explicit = testApi.applyPiProfileDefaults({
        ...base,
        cli: "pi",
        autoExit: false,
        systemPromptMode: "replace",
        sessionMode: "fork",
      });
      assert.equal(explicit.autoExit, false);
      assert.equal(explicit.systemPromptMode, "replace");
      assert.equal(explicit.sessionMode, "fork");
      for (const cli of ["claude", "agy"]) {
        const other = { ...base, cli };
        assert.equal(testApi.applyPiProfileDefaults(other), other);
      }
    });

    it("defaults an omitted Pi profile to auto-exit, append, and lineage-only", () => {
      const launch = prepareFromMarkdown(
        "---\nname: defaults-agent\nbuiltin-tools: [read]\n---\nRole body.",
      );
      assert.equal(launch.harness, "pi");
      assert.equal(launch.effectiveInteractive, false);
      assert.equal(launch.systemPromptMode, "append");
      assert.deepEqual(launch.launchBehavior, {
        sessionMode: "lineage-only",
        seededSessionMode: "lineage-only",
        inheritsConversationContext: false,
        taskDelivery: "artifact",
      });
      assert.match(launch.fullTask, /Complete your task autonomously/);
      assert.doesNotMatch(launch.fullTask, /Role body/);
      assert.equal(launch.loadout?.autoExit, true);
      assert.equal(launch.loadout?.systemPromptMode, "append");
      assert.equal(launch.loadout?.identity, "Role body.");

      const artifactDir = createTestDir();
      try {
        const parts: string[] = [];
        testApi.applySandboxToParts(parts, launch.loadout, {
          artifactDir,
          name: "Runtime",
          artifactId: "defaults-launch",
        });
        assert.ok(parts.includes("--append-system-prompt"));
        assert.equal(parts.includes("--system-prompt"), false);
      } finally {
        rmSync(artifactDir, { recursive: true, force: true });
      }
    });

    it("honors explicit Pi opt-outs unchanged", () => {
      const launch = prepareFromMarkdown(
        "---\nname: hands-on\nbuiltin-tools: [read]\nauto-exit: false\nsystem-prompt: replace\nsession-mode: standalone\n---\nRole body.",
      );
      assert.equal(launch.effectiveInteractive, true);
      assert.equal(launch.systemPromptMode, "replace");
      assert.equal(launch.launchBehavior.sessionMode, "standalone");
      assert.equal(launch.launchBehavior.seededSessionMode, null);
      assert.match(launch.fullTask, /The user can interact with you at any time/);
      assert.equal(launch.loadout?.autoExit, false);
      assert.equal(launch.loadout?.systemPromptMode, "replace");

      const fork = prepareFromMarkdown(
        "---\nname: forked\nbuiltin-tools: [read]\nsession-mode: fork\n---\nRole body.",
      );
      assert.equal(fork.launchBehavior.sessionMode, "fork");
      assert.equal(fork.launchBehavior.taskDelivery, "direct");
      assert.equal(fork.loadout?.autoExit, true);

      const explicitInteractive = prepareFromMarkdown(
        "---\nname: pinged\nbuiltin-tools: [read]\ninteractive: true\n---\nRole body.",
      );
      assert.equal(explicitInteractive.effectiveInteractive, true);
      assert.equal(explicitInteractive.loadout?.autoExit, true);
    });

    it("routes a system-prompt: task body into the first message without a system-prompt flag", () => {
      const parsed = parseAgentDefinition(
        "---\nname: task-routed\nbuiltin-tools: [read]\nsystem-prompt: task\n---\nRole body.",
        "/tmp/task-routed.md",
        "global",
      );
      assert.deepEqual(parsed.diagnostics, []);
      assert.equal(parsed.agent?.systemPromptMode, "task");
      assert.equal(testApi.applyPiProfileDefaults(parsed.agent as any).systemPromptMode, "task");

      const launch = prepareFromMarkdown(
        "---\nname: task-routed\nbuiltin-tools: [read]\nsystem-prompt: task\n---\nRole body.",
      );
      assert.equal(launch.systemPromptMode, undefined);
      assert.equal(launch.launchBehavior.sessionMode, "lineage-only");
      assert.ok(launch.fullTask.startsWith("\n\nRole body.\n\nComplete your task autonomously"));
      assert.ok(launch.fullTask.indexOf("Role body.") < launch.fullTask.indexOf("Do the work"));
      assert.equal(launch.loadout?.systemPromptMode, null);
      assert.equal(launch.loadout?.identity, null);

      const artifactDir = createTestDir();
      try {
        const parts: string[] = [];
        testApi.applySandboxToParts(parts, launch.loadout, {
          artifactDir,
          name: "Runtime",
          artifactId: "task-routed-launch",
        });
        assert.equal(parts.includes("--append-system-prompt"), false);
        assert.equal(parts.includes("--system-prompt"), false);
      } finally {
        rmSync(artifactDir, { recursive: true, force: true });
      }

      const standalone = prepareFromMarkdown(
        "---\nname: task-standalone\nbuiltin-tools: [read]\nsystem-prompt: task\nsession-mode: standalone\n---\nRole body.",
      );
      assert.match(standalone.fullTask, /^\n\nRole body\.\n\nComplete your task autonomously/);
      assert.equal(standalone.loadout?.identity, null);

      const fork = prepareFromMarkdown(
        "---\nname: task-fork\nbuiltin-tools: [read]\nsystem-prompt: task\nsession-mode: fork\n---\nRole body.",
      );
      assert.equal(fork.launchBehavior.taskDelivery, "direct");
      assert.equal(fork.fullTask, "Role body.\n\nDo the work");
      assert.equal(fork.loadout?.systemPromptMode, null);
      assert.equal(fork.loadout?.identity, null);
    });

    it("accepts system-prompt: task on Pi model-chain targets", () => {
      const markdown =
        "---\nname: chain-task\nbuiltin-tools: [read]\nmodel-chain:\n  - { cli: pi, model: openai/one, system-prompt: task }\n  - { cli: pi, model: openai/two }\n---\nShared role";
      const parsed = parseAgentDefinition(markdown, "/tmp/chain-task.md", "global");
      assert.deepEqual(parsed.diagnostics, []);
      assert.deepEqual(parsed.agent?.modelChain?.map((target) => target.systemPromptMode), ["task", undefined]);
      const prepared = prepareFromMarkdown(markdown) as any;
      assert.deepEqual(prepared.chainTargets.map((entry: any) => ({
        systemPromptMode: entry.launch.loadout?.systemPromptMode,
        identity: entry.launch.loadout?.identity,
        bodyInTask: entry.launch.fullTask.includes("Shared role"),
      })), [
        { systemPromptMode: null, identity: null, bodyInTask: true },
        { systemPromptMode: "append", identity: "Shared role", bodyInTask: false },
      ]);
    });

    it("still rejects unknown system-prompt values", () => {
      const parsed = parseAgentDefinition(
        "---\nname: bad-mode\nsystem-prompt: prepend\n---\nRole body.",
        "/tmp/bad-mode.md",
        "global",
      );
      assert.ok(parsed.diagnostics.some((entry) => entry.field === "system-prompt"));
    });

    it("defaults Pi model-chain targets and leaves AGY targets standalone", () => {
      const prepared = prepareFromMarkdown(
        "---\nname: chain-defaults\nbuiltin-tools: [read]\nmodel-chain:\n  - { cli: agy, model: gemini }\n  - { cli: pi, model: openai/one }\n  - { cli: pi, model: openai/two, session-mode: standalone, system-prompt: replace }\n---\nShared role",
      ) as any;
      assert.deepEqual(prepared.chainTargets.map((entry: any) => ({
        harness: entry.launch.harness,
        sessionMode: entry.launch.launchBehavior.sessionMode,
        systemPromptMode: entry.launch.loadout?.systemPromptMode ?? null,
        autoExit: entry.launch.loadout?.autoExit ?? null,
        interactive: entry.launch.effectiveInteractive,
      })), [
        { harness: "agy", sessionMode: "standalone", systemPromptMode: null, autoExit: null, interactive: false },
        { harness: "pi", sessionMode: "lineage-only", systemPromptMode: "append", autoExit: true, interactive: false },
        { harness: "pi", sessionMode: "standalone", systemPromptMode: "replace", autoExit: true, interactive: false },
      ]);
    });

    it("leaves Claude launches on their existing defaults", () => {
      const launch = prepareFromMarkdown(
        "---\nname: claude-defaults\ncli: claude\n---\nClaude role.",
      );
      assert.equal(launch.harness, "claude");
      assert.equal(launch.loadout, null);
      assert.equal(launch.systemPromptMode, undefined);
      assert.equal(launch.effectiveInteractive, true);
      assert.equal(launch.launchBehavior.sessionMode, "standalone");
      assert.equal(launch.launchBehavior.seededSessionMode, null);
      assert.match(launch.fullTask, /Claude role\./);
      assert.match(launch.fullTask, /The user can interact with you at any time/);
    });
  });

  it("fails launch preparation when a resolved profile extension disappears", () => {
    const parsed = parseAgentDefinition(
      "---\nname: missing-extension\nbuiltin-tools: [read]\n---\nbody",
      "/tmp/missing-extension.md",
      "global",
    );
    assert.ok(parsed.agent);
    const prepared = testApi.prepareAgentSandbox({
      ...parsed.agent,
      extensionPaths: ["/definitely/missing/profile-extension.ts"],
    });
    assert.ok("error" in prepared);
    assert.match(prepared.error, /no longer available/);
    assert.match(prepared.error, /extensions/);
  });

  it("reserves the spawning extension behind subagent_agents", () => {
    const spawningExtension = fileURLToPath(
      new URL("../pi-extension/subagents/index.ts", import.meta.url),
    );
    const withoutGrant = parseAgentDefinition(
      "---\nname: no-nesting\nbuiltin-tools: []\n---\nbody",
      "/tmp/no-nesting.md",
      "global",
    );
    assert.ok(withoutGrant.agent);
    const rejected = testApi.prepareAgentSandbox({
      ...withoutGrant.agent,
      extensionPaths: [spawningExtension],
    });
    assert.ok("error" in rejected);
    assert.match(rejected.error, /without a subagent_agents grant/);

    const withGrant = parseAgentDefinition(
      "---\nname: coordinator\nbuiltin-tools: []\nsubagent_agents: [scout]\n---\nbody",
      "/tmp/coordinator.md",
      "global",
    );
    assert.ok(withGrant.agent);
    const prepared = testApi.prepareAgentSandbox({
      ...withGrant.agent,
      extensionPaths: [spawningExtension],
    });
    assert.ok("sandbox" in prepared);
    assert.deepEqual(prepared.sandbox, {
      builtinTools: [],
      extensionPaths: [],
      grantSpawning: true,
      mcpServerReferences: [],
      mcpSupportTools: [],
      skillPaths: [],
      inheritSkills: true,
    });
  });

  it("uses nearest trusted project definitions with project-over-global precedence", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalAgentsDir }) => {
      writeAgentFile(globalAgentsDir, "shared", "name: shared\nmodel: provider/global");
      writeAgentFile(projectAgentsDir, "shared-local", "name: shared\nmodel: provider/project");
      const nested = join(projectDir, "src", "deep");
      mkdirSync(nested, { recursive: true });

      const trusted = await discoverAgentDefinitions({ cwd: nested, projectTrusted: true });
      assert.equal(trusted.projectAgentsDir, projectAgentsDir);
      assert.equal(trusted.agents.find((agent) => agent.name === "shared")?.model, "provider/project");

      const untrusted = await discoverAgentDefinitions({ cwd: nested, projectTrusted: false });
      assert.equal(untrusted.projectAgentsDir, null);
      assert.equal(untrusted.agents.find((agent) => agent.name === "shared")?.model, "provider/global");
    });
  });

  it("does not fall back to a global definition when its project override is invalid", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalAgentsDir }) => {
      writeAgentFile(globalAgentsDir, "shared", "name: shared\nmodel: provider/global\nbuiltin-tools: [read]");
      writeAgentFile(projectAgentsDir, "shared-local", "name: shared\nbuiltin-tools: [read, 42]");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.equal(discovery.agents.some((agent) => agent.name === "shared"), false);
      assert.ok(discovery.diagnostics.some((entry) => entry.field === "builtin-tools"));
    });
  });

  it("tombstones a malformed project override whose filename differs from its name", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalAgentsDir }) => {
      writeAgentFile(globalAgentsDir, "target", "name: target\nmodel: provider/global\nbuiltin-tools: [read]");
      writeAgentFile(globalAgentsDir, "neighbor", "name: neighbor\nbuiltin-tools: [read]");
      writeFileSync(
        join(projectAgentsDir, "override.md"),
        "---\nname: target\nbuiltin-tools: [read\n---\nbody",
      );

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.equal(discovery.agents.some((agent) => agent.name === "target"), false);
      assert.equal(discovery.agents.some((agent) => agent.name === "neighbor"), true);
      assert.ok(
        discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("override.md") && entry.field === "frontmatter"
        ),
      );
    });
  });

  it("suppresses global fallback when an explicit project name has an invalid type", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalAgentsDir }) => {
      writeAgentFile(globalAgentsDir, "target", "name: target\nbuiltin-tools: [read]");
      writeAgentFile(globalAgentsDir, "neighbor", "name: neighbor\nbuiltin-tools: [read]");
      writeAgentFile(projectAgentsDir, "local", "name: local\nbuiltin-tools: []");
      writeAgentFile(projectAgentsDir, "override", "name: [target]\nbuiltin-tools: []");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.deepEqual(discovery.agents.map((agent) => agent.name), ["local"]);
      assert.ok(
        discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("override.md") &&
          entry.field === "name" &&
          /all global definitions are suppressed/.test(entry.message)
        ),
      );
    });
  });

  it("suppresses global fallback when malformed YAML declares multiple possible names", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalAgentsDir }) => {
      writeAgentFile(globalAgentsDir, "target", "name: target\nbuiltin-tools: [read]");
      writeAgentFile(globalAgentsDir, "neighbor", "name: neighbor\nbuiltin-tools: [read]");
      writeAgentFile(projectAgentsDir, "local", "name: local\nbuiltin-tools: []");
      writeFileSync(
        join(projectAgentsDir, "ambiguous.md"),
        "---\nname: target\nname: neighbor\nbuiltin-tools: [read\n---\nbody",
      );

      const parsed = parseAgentDefinition(
        readFileSync(join(projectAgentsDir, "ambiguous.md"), "utf8"),
        join(projectAgentsDir, "ambiguous.md"),
        "project",
      );
      assert.equal(parsed.agent, null);
      assert.equal(parsed.identityUncertain, true);

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.deepEqual(discovery.agents.map((agent) => agent.name), ["local"]);
      assert.ok(
        discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("ambiguous.md") &&
          entry.field === "name" &&
          /all global definitions are suppressed/.test(entry.message)
        ),
      );
    });
  });

  it("excludes same-source duplicates regardless of lexical validity order", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(projectAgentsDir, "a-valid", "name: duplicate\nbuiltin-tools: [read]");
      writeAgentFile(projectAgentsDir, "z-invalid", "name: duplicate\nbuiltin-tools: [read, 42]");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.equal(discovery.agents.some((agent) => agent.name === "duplicate"), false);
      assert.ok(discovery.diagnostics.some((entry) => entry.filePath.endsWith("z-invalid.md")));
    });
  });

  it("reports malformed YAML without hiding valid neighboring definitions", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(projectAgentsDir, "valid", "name: valid\nbuiltin-tools: []");
      writeFileSync(join(projectAgentsDir, "broken.md"), "---\nname: [unterminated\n---\nbody");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.ok(discovery.agents.some((agent) => agent.name === "valid"));
      assert.ok(
        discovery.diagnostics.some((entry) =>
          entry.filePath.endsWith("broken.md") &&
          entry.field === "frontmatter" &&
          /invalid YAML/.test(entry.message)
        ),
      );
    });
  });

  it("rejects legacy tools in the public spawn path before tmux prerequisites", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "legacy-tool-agent",
        "name: legacy-tool-agent\ntools: [read]",
      );
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const subagentTool = registeredTools.find((tool) => tool.name === "subagent");
      assert.ok(subagentTool);

      const result = await subagentTool.execute(
        "legacy-tool",
        { agent: "legacy-tool-agent", task: "do it" },
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      assert.equal(result.details?.error, "unknown agent");
      assert.match(result.content[0].text, /legacy-tool-agent/);
      assert.match(result.content[0].text, /builtin-tools/);
      assert.match(result.content[0].text, /extensions/);
    });
  });

  it("rejects empty runtime model and cwd overrides before tmux prerequisites", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(projectAgentsDir, "configured-agent", "name: configured-agent\nbuiltin-tools: []");
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const subagentTool = registeredTools.find((tool) => tool.name === "subagent");
      assert.ok(subagentTool);

      const emptyModel = await subagentTool.execute(
        "empty-model",
        { agent: "configured-agent", task: "do it", model: "   " },
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      assert.equal(emptyModel.details?.error, "invalid agent launch");
      assert.match(emptyModel.content[0].text, /model override must not be empty/i);

      const emptyCwd = await subagentTool.execute(
        "empty-cwd",
        { agent: "configured-agent", task: "do it", cwd: "   " },
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      assert.equal(emptyCwd.details?.error, "invalid agent launch");
      assert.match(emptyCwd.content[0].text, /cwd override must not be empty/i);
    });
  });

  it("trims runtime model and cwd overrides in launch preparation", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "configured-agent",
        "name: configured-agent\nmodel: provider/profile\nbuiltin-tools: []\ncwd: profile-dir",
      );
      const agent = (await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true }))
        .agents.find((entry) => entry.name === "configured-agent");
      assert.ok(agent);
      const sandbox = testApi.prepareAgentSandbox(agent);
      assert.ok("sandbox" in sandbox);

      const prepared = testApi.prepareAgentLaunch(
        {
          agent: "configured-agent",
          task: "do it",
          model: "  provider/runtime  ",
          cwd: "  runtime-dir  ",
        },
        agent,
        sandbox.sandbox,
        projectDir,
      );
      assert.ok("launch" in prepared);
      assert.ok(prepared.launch.loadout);
      assert.equal(prepared.launch.effectiveModel, "provider/runtime");
      assert.equal(prepared.launch.effectiveCwd, join(projectDir, "runtime-dir"));
      assert.equal(prepared.launch.loadout.model, "provider/runtime");
      assert.equal(prepared.launch.loadout.cwd, join(projectDir, "runtime-dir"));
    });
  });

  it("resolves session mode from frontmatter (standalone default)", () => {
    assert.equal(testApi.resolveEffectiveSessionMode({ name: "A", task: "T" }, null), "standalone");
    assert.equal(
      testApi.resolveEffectiveSessionMode({ name: "A", task: "T" }, { sessionMode: "lineage-only" }),
      "lineage-only",
    );
    assert.equal(
      testApi.resolveEffectiveSessionMode({ name: "A", task: "T" }, { sessionMode: "fork" }),
      "fork",
    );
  });

  it("resolves launch behavior for standalone, lineage-only, and fork modes", () => {
    assert.deepEqual(testApi.resolveLaunchBehavior({ name: "A", task: "T" }, null), {
      sessionMode: "standalone",
      seededSessionMode: null,
      inheritsConversationContext: false,
      taskDelivery: "artifact",
    });
    assert.deepEqual(
      testApi.resolveLaunchBehavior({ name: "A", task: "T" }, { sessionMode: "lineage-only" }),
      {
        sessionMode: "lineage-only",
        seededSessionMode: "lineage-only",
        inheritsConversationContext: false,
        taskDelivery: "artifact",
      },
    );
    assert.deepEqual(
      testApi.resolveLaunchBehavior({ name: "A", task: "T" }, { sessionMode: "fork" }),
      {
        sessionMode: "fork",
        seededSessionMode: "fork",
        inheritsConversationContext: true,
        taskDelivery: "direct",
      },
    );
  });

  it("builds the private capability environment and pins nesting targets", () => {
    assert.deepEqual(
      testApi.buildProfileCapabilityEnvironment(
        { builtinTools: ["read", "grep"], extensionPaths: [], grantSpawning: false },
        [],
      ),
      [
        `${SUBAGENT_BUILTIN_TOOLS_ENV}='read,grep'`,
        `${SUBAGENT_CAPABILITY_VERSION_ENV}=1`,
        "PI_SUBAGENT_ALLOWED=''",
      ],
    );
    assert.deepEqual(
      testApi.buildProfileCapabilityEnvironment(
        { builtinTools: [], extensionPaths: [], grantSpawning: true },
        ["scout", "worker"],
      ),
      [
        `${SUBAGENT_BUILTIN_TOOLS_ENV}=''`,
        `${SUBAGENT_CAPABILITY_VERSION_ENV}=1`,
        "PI_SUBAGENT_ALLOWED='scout,worker'",
      ],
    );
    assert.throws(
      () => testApi.buildProfileCapabilityEnvironment(
        { builtinTools: [], extensionPaths: [], grantSpawning: true },
        [],
      ),
      /inconsistent nested-spawn state/,
    );
  });

  it("prepares version-2 MCP launch state and protected extension order without secret material", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, globalDir, globalAgentsDir }) => {
      const selected = {
        command: "selected-command",
        env: { TOKEN: "${PRIVATE_TOKEN}" },
        exposure: "hidden",
        toolExposure: { script: "codemode", later: "deferred" },
      };
      writeFileSync(join(globalDir, "mcp.json"), JSON.stringify({
        mcpServers: {
          selected,
          ambient: { command: "ambient-command", env: { TOKEN: "ambient-secret" } },
        },
      }));
      writeAgentFile(
        globalAgentsDir,
        "mcp-agent",
        "name: mcp-agent\nbuiltin-tools: [read]\nmcp-servers: [selected]",
      );
      const profileExtension = join(projectDir, "profile-extension.ts");
      writeFileSync(profileExtension, "export default function () {}\n");
      const discovered = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      const baseAgent = discovered.agents.find((agent) => agent.name === "mcp-agent");
      assert.ok(baseAgent);
      const agent = { ...baseAgent, extensionPaths: [realpathSync(profileExtension)] };
      const sandbox = testApi.prepareAgentSandbox(agent);
      assert.ok("sandbox" in sandbox);
      const prepared = testApi.prepareAgentLaunch(
        { agent: "mcp-agent", task: "Inspect" },
        agent,
        sandbox.sandbox,
        projectDir,
      );
      assert.ok("launch" in prepared);
      assert.ok(prepared.launch.loadout && "version" in prepared.launch.loadout);
      assert.equal(prepared.launch.loadout.version, 2);
      if (prepared.launch.loadout.version !== 2) assert.fail("expected version 2 loadout");
      assert.deepEqual(prepared.launch.loadout.mcpSupportTools, ["codemode", "tool-search"]);
      assert.deepEqual(prepared.launch.loadout.mcpServerReferences.map((ref) => ref.name), ["selected"]);
      assert.match(
        testApi.validateLoadoutPreflight({
          ...prepared.launch.loadout,
          mcpSupportTools: [],
        }),
        /support state no longer matches/,
      );
      assert.doesNotMatch(
        JSON.stringify(prepared.launch.loadout) + prepared.launch.capabilityEnvironment.join(" "),
        /PRIVATE_TOKEN|ambient-command|ambient-secret|selected-command/,
      );

      const parts: string[] = [];
      testApi.applySandboxToParts(parts, prepared.launch.loadout, {
        artifactDir: projectDir,
        name: "mcp-agent",
        artifactId: "mcp-launch",
      });
      const extensions = parts.flatMap((part, index) =>
        part === "-e" ? [parts[index + 1].slice(1, -1)] : []
      );
      assert.deepEqual(extensions, [
        fileURLToPath(new URL("../pi-extension/subagents/subagent-runtime-control.ts", import.meta.url)),
        "builtin:codemode",
        "builtin:tool-search",
        fileURLToPath(new URL("../pi-extension/subagents/subagent-mcp-control.ts", import.meta.url)),
        realpathSync(profileExtension),
        fileURLToPath(new URL("../pi-extension/subagents/subagent-capability-activation.ts", import.meta.url)),
      ]);
      assert.equal(extensions.includes("builtin:mcp"), false);
    });
  });

  it("loads standalone codemode without MCP or ambient MCP support", () => {
    withTempDir((d) => {
      const parts: string[] = [];
      testApi.applySandboxToParts(parts, {
        version: 2,
        capabilityMode: "mcp-capabilities",
        agent: "coder",
        builtinTools: ["codemode"],
        extensionPaths: [],
        grantSpawning: false,
        mcpServerReferences: [],
        mcpSupportTools: [],
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: d,
        agentDir: d,
      }, { artifactDir: d, name: "coder", artifactId: "codemode-only" });
      const extensions = parts.flatMap((part, index) =>
        part === "-e" ? [parts[index + 1].slice(1, -1)] : []
      );
      assert.ok(extensions.includes("builtin:codemode"));
      assert.equal(extensions.includes("builtin:tool-search"), false);
      assert.equal(extensions.some((entry) => entry.endsWith("subagent-mcp-control.ts")), false);
      assert.equal(extensions.includes("builtin:mcp"), false);
    });
  });

  it("replays versioned capability environment and explicit nested deny-all from snapshots", () => {
    assert.deepEqual(
      testApi.buildResumeCapabilityEnvironment({
        version: 1,
        capabilityMode: "extension-grants",
        agent: "scout",
        builtinTools: ["read", "grep"],
        extensionPaths: [],
        grantSpawning: false,
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: "/work",
        agentDir: "/agent",
      }),
      [
        `${SUBAGENT_BUILTIN_TOOLS_ENV}='read,grep'`,
        `${SUBAGENT_CAPABILITY_VERSION_ENV}=1`,
        "PI_SUBAGENT_ALLOWED=''",
      ],
    );
    assert.deepEqual(
      testApi.buildResumeCapabilityEnvironment({
        agent: "legacy",
        toolAllowlist: "read,ask_question",
        extensionPaths: [],
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: "/work",
        agentDir: "/agent",
      }),
      ["PI_SUBAGENT_ALLOWED=''"],
    );
  });

  it("treats an explicit empty nested-agent allowlist as deny-all", () => {
    assert.equal(testApi.parseSubagentAllowlist(undefined), null);

    const inheritedOverride = testApi.parseSubagentAllowlist("");
    assert.ok(inheritedOverride);
    assert.equal(inheritedOverride.size, 0);

    assert.deepEqual(
      [...(testApi.parseSubagentAllowlist(" scout, worker ") ?? [])],
      ["scout", "worker"],
    );
  });

  it("applySandboxToParts constructs framework-first profile capability launches", () => {
    withTempDir((d) => {
      const parts: string[] = [];
      const profileOne = join(d, "profile-one.ts");
      const profileTwo = join(d, "profile-two.ts");
      testApi.applySandboxToParts(
        parts,
        {
          version: 1,
          capabilityMode: "extension-grants",
          agent: "researcher",
          builtinTools: ["read"],
          extensionPaths: [profileOne, profileTwo],
          grantSpawning: true,
          model: null,
          thinking: null,
          systemPromptMode: null,
          identity: null,
          spawnable: ["scout"],
          autoExit: true,
          cwd: d,
          agentDir: d,
        },
        {
          artifactDir: d,
          name: "researcher",
          artifactId: "profile-launch",
        },
      );

      assert.equal(parts.includes("--no-extensions"), true);
      assert.equal(parts.includes("--no-builtin-tools"), true);
      assert.equal(parts.includes("--tools"), false);
      const extensionPaths = parts
        .flatMap((part, index) => part === "-e" ? [parts[index + 1].slice(1, -1)] : []);
      assert.deepEqual(extensionPaths, [
        fileURLToPath(new URL("../pi-extension/subagents/subagent-runtime-control.ts", import.meta.url)),
        fileURLToPath(new URL("../pi-extension/subagents/index.ts", import.meta.url)),
        profileOne,
        profileTwo,
        fileURLToPath(new URL("../pi-extension/subagents/subagent-capability-activation.ts", import.meta.url)),
      ]);
    });
  });

  it("applySandboxToParts omits spawning controls without a nesting grant", () => {
    withTempDir((d) => {
      const parts: string[] = [];
      const profileExtension = join(d, "profile.ts");
      testApi.applySandboxToParts(
        parts,
        {
          version: 1,
          capabilityMode: "extension-grants",
          agent: "scout",
          builtinTools: ["read"],
          extensionPaths: [profileExtension],
          grantSpawning: false,
          model: null,
          thinking: null,
          systemPromptMode: null,
          identity: null,
          spawnable: null,
          autoExit: true,
          cwd: d,
          agentDir: d,
        },
        {
          artifactDir: d,
          name: "scout",
          artifactId: "non-nesting-launch",
        },
      );

      const extensionPaths = parts
        .flatMap((part, index) => part === "-e" ? [parts[index + 1].slice(1, -1)] : []);
      assert.deepEqual(extensionPaths, [
        fileURLToPath(new URL("../pi-extension/subagents/subagent-runtime-control.ts", import.meta.url)),
        profileExtension,
        fileURLToPath(new URL("../pi-extension/subagents/subagent-capability-activation.ts", import.meta.url)),
      ]);
    });
  });

  it("applySandboxToParts replays legacy model, identity, and strict tool restriction", () => {
    withTempDir((d) => {
      const parts: string[] = [];
      testApi.applySandboxToParts(
        parts,
        {
          agent: "implementer",
          toolAllowlist: "read,write,custom_tool",
          extensionPaths: ["/extensions/custom-tool.ts"],
          model: "openrouter/z-ai/glm-5.2",
          thinking: "medium",
          systemPromptMode: "append",
          identity: "You are a implementer.",
          spawnable: ["inspector"],
          autoExit: true,
          cwd: d,
          agentDir: d,
        },
        { artifactDir: d, name: "implementer", artifactId: "legacy-replay" },
      );
      const joined = parts.join(" ");
      // Model with thinking suffix.
      assert.ok(joined.includes("--model"), "expected --model");
      assert.ok(joined.includes("openrouter/z-ai/glm-5.2:medium"), "expected model:thinking");
      // Identity written to a file and appended.
      assert.ok(joined.includes("--append-system-prompt"), "expected --append-system-prompt");
      // Default-deny restriction.
      assert.ok(parts.includes("--no-extensions"), "expected --no-extensions");
      const toolsIdx = parts.indexOf("--tools");
      assert.ok(toolsIdx >= 0, "expected --tools");
      // The value is shell-escaped (single-quoted) before joining.
      assert.ok(
        parts[toolsIdx + 1].includes("read,write,custom_tool"),
        "expected the tool allowlist as the --tools value",
      );
      const extensionValues = parts
        .flatMap((part, index) => part === "-e" ? [parts[index + 1]] : []);
      assert.ok(
        extensionValues.some((value) => value.includes("/extensions/custom-tool.ts")),
        "expected the snapshotted extension path",
      );
    });
  });

  it("keeps colliding runtime-name slugs in separate artifacts", () => {
    withTempDir((d) => {
      const baseLoadout: SubagentLoadout = {
        agent: "profile",
        toolAllowlist: "ask_question",
        extensionPaths: [],
        model: null,
        thinking: null,
        systemPromptMode: "append",
        identity: "first identity",
        spawnable: null,
        autoExit: false,
        cwd: d,
        agentDir: d,
      };
      const firstParts: string[] = [];
      const secondParts: string[] = [];
      testApi.applySandboxToParts(firstParts, baseLoadout, {
        artifactDir: d,
        name: "a!",
        artifactId: "child-one",
      });
      testApi.applySandboxToParts(
        secondParts,
        { ...baseLoadout, identity: "second identity" },
        { artifactDir: d, name: "a?", artifactId: "child-two" },
      );

      const firstPath = firstParts[firstParts.indexOf("--append-system-prompt") + 1].slice(1, -1);
      const secondPath = secondParts[secondParts.indexOf("--append-system-prompt") + 1].slice(1, -1);
      assert.notEqual(firstPath, secondPath);
      assert.equal(readFileSync(firstPath, "utf8"), "first identity");
      assert.equal(readFileSync(secondPath, "utf8"), "second identity");

      const now = new Date("2026-09-09T12:00:00.000Z");
      for (const [subdir, kind] of [["context", "task"], ["subagent-resume", "message"]]) {
        const first = testApi.buildArtifactPath({
          artifactDir: d,
          subdir,
          name: "a!",
          fallbackName: "subagent",
          kind,
          uniqueId: "child-one",
          now,
        });
        const second = testApi.buildArtifactPath({
          artifactDir: d,
          subdir,
          name: "a?",
          fallbackName: "subagent",
          kind,
          uniqueId: "child-two",
          now,
        });
        assert.notEqual(first, second);
      }
    });
  });

  it("keeps a profile body in a fork task when system-prompt is omitted", () => {
    const task = testApi.buildSubagentTask({
      task: "Do the work",
      body: "You are the constrained profile.",
      autoExit: true,
      inheritsConversationContext: true,
    });
    assert.equal(task, "You are the constrained profile.\n\nDo the work");

    const systemPromptTask = testApi.buildSubagentTask({
      task: "Do the work",
      body: "System identity",
      systemPromptMode: "append",
      autoExit: true,
      inheritsConversationContext: true,
    });
    assert.equal(systemPromptTask, "Do the work");
  });

  it("replays exact versioned paths with current contents and no profile lookup", () => {
    withTempDir((d) => {
      const extensionFixture = join(d, "profile-extension.ts");
      const sessionFile = join(d, "child.jsonl");
      writeFileSync(extensionFixture, "export default 'first';", "utf8");
      const extensionPath = realpathSync(extensionFixture);
      const snapshot: SubagentLoadout = {
        version: 1,
        capabilityMode: "extension-grants",
        agent: "researcher",
        builtinTools: ["read"],
        extensionPaths: [extensionPath],
        grantSpawning: false,
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: d,
        agentDir: d,
      };
      writeSubagentLoadout(sessionFile, snapshot);

      // Profile and package settings are intentionally absent. Replay consumes
      // only the sidecar and executes whatever currently exists at its path.
      writeFileSync(extensionPath, "export default 'updated';", "utf8");
      const read = readSubagentLoadout(sessionFile);
      assert.ok(read && "version" in read);
      assert.equal(testApi.validateLoadoutExtensionPaths(read), null);
      const parts: string[] = [];
      testApi.applySandboxToParts(parts, read, {
        artifactDir: d,
        name: "researcher",
        artifactId: "snapshot-replay",
      });
      const extensionValues = parts
        .flatMap((part, index) => part === "-e" ? [parts[index + 1].slice(1, -1)] : []);
      assert.ok(extensionValues.includes(extensionPath));
      assert.equal(readFileSync(extensionPath, "utf8"), "export default 'updated';");
    });
  });

  it("refuses missing and non-file versioned extension paths", () => {
    withTempDir((d) => {
      const base: SubagentLoadout = {
        version: 1,
        capabilityMode: "extension-grants",
        agent: "restricted",
        builtinTools: ["read"],
        extensionPaths: [join(d, "missing.ts")],
        grantSpawning: false,
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: d,
        agentDir: d,
      };
      assert.match(testApi.validateLoadoutExtensionPaths(base), /sandbox extension is missing/);

      const directoryPath = join(d, "not-a-file.ts");
      mkdirSync(directoryPath);
      assert.match(
        testApi.validateLoadoutExtensionPaths({ ...base, extensionPaths: [directoryPath] }),
        /sandbox extension is missing/,
      );

      const canonicalPath = join(d, "canonical.ts");
      const aliasPath = join(d, "alias.ts");
      writeFileSync(canonicalPath, "export default {};", "utf8");
      symlinkSync(canonicalPath, aliasPath);
      assert.match(
        testApi.validateLoadoutExtensionPaths({ ...base, extensionPaths: [aliasPath] }),
        /not canonical/,
      );
    });
  });

  it("rejects reserved framework controls from versioned profile extension paths", () => {
    const runtimeControlPath = fileURLToPath(
      new URL("../pi-extension/subagents/subagent-runtime-control.ts", import.meta.url),
    );
    const error = testApi.validateLoadoutExtensionPaths({
      version: 1,
      capabilityMode: "extension-grants",
      agent: "restricted",
      builtinTools: [],
      extensionPaths: [runtimeControlPath],
      grantSpawning: false,
      model: null,
      thinking: null,
      systemPromptMode: null,
      identity: null,
      spawnable: null,
      autoExit: true,
      cwd: "/tmp",
      agentDir: "/tmp/agent",
    });
    assert.match(error, /reserved framework path/);
  });

  it("refuses MCP config drift through the public resume tool before pane creation", async () => {
    const d = createTestDir();
    try {
      const source = join(d, "mcp.json");
      const original = { command: "first-command", exposure: "direct" };
      writeFileSync(source, JSON.stringify({ mcpServers: { selected: original } }));
      const normalized = validateAndNormalizeMcpServerConfig("selected", original, "global");
      assert.ok(!("error" in normalized));
      const sessionPath = join(d, "finished-mcp-child.jsonl");
      writeFileSync(sessionPath, '{"type":"session","id":"mcp-child-session"}\n', "utf8");
      writeSubagentLoadout(sessionPath, {
        version: 2,
        capabilityMode: "mcp-capabilities",
        agent: "mcp-agent",
        builtinTools: [],
        extensionPaths: [],
        grantSpawning: false,
        mcpServerReferences: [{
          name: "selected",
          source: realpathSync(source),
          scope: "global",
          digest: digestNormalizedMcpConfig(normalized.normalized),
        }],
        mcpSupportTools: [],
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: d,
        agentDir: d,
      });
      writeFileSync(source, JSON.stringify({
        mcpServers: { selected: { ...original, command: "secret-changed-command" } },
      }));
      registerName(join(d, "artifacts", "test-session"), "mcp-agent", {
        sessionFile: sessionPath,
        sessionId: "mcp-child-session",
      });
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
      assert.ok(messageTool);

      const result = await messageTool.execute(
        "resume-mcp-drift",
        { name: "mcp-agent", message: "Continue" },
        undefined,
        undefined,
        createMockContext(d, true),
      );
      assert.match(result.content[0].text, /MCP capability identity check failed/);
      assert.match(result.content[0].text, /spawn a fresh subagent/i);
      assert.doesNotMatch(result.content[0].text, /secret-changed-command/);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("refuses a missing snapshotted path through the public resume tool before pane creation", async () => {
    const d = createTestDir();
    try {
      const sessionPath = join(d, "finished-child.jsonl");
      writeFileSync(sessionPath, '{"type":"session","id":"child-session"}\n', "utf8");
      writeSubagentLoadout(sessionPath, {
        version: 1,
        capabilityMode: "extension-grants",
        agent: "researcher",
        builtinTools: ["read"],
        extensionPaths: [join(d, "removed-extension.ts")],
        grantSpawning: false,
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: d,
        agentDir: d,
      });
      registerName(join(d, "artifacts", "test-session"), "researcher", {
        sessionFile: sessionPath,
        sessionId: "child-session",
      });
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
      assert.ok(messageTool);

      const result = await messageTool.execute(
        "resume-missing-path",
        { name: "researcher", message: "Continue" },
        undefined,
        undefined,
        createMockContext(d, true),
      );
      assert.equal(result.details?.error, result.content[0].text);
      assert.match(result.content[0].text, /sandbox extension is missing/);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("refuses malformed AGY resume state through the public tool before pane creation", async () => {
    const d = createTestDir();
    try {
      const stateFile = join(d, "agy-state.json");
      writeFileSync(stateFile, JSON.stringify({ version: 1, harness: "agy", conversationId: "conv" }));
      registerName(join(d, "artifacts", "test-session"), "agy-scout", {
        harness: "agy",
        stateFile,
      });
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
      assert.ok(messageTool);
      const result = await messageTool.execute(
        "resume-malformed-agy",
        { name: "agy-scout", message: "Continue" },
        undefined,
        undefined,
        createMockContext(d, true),
      );
      assert.match(result.content[0].text, /AGY snapshot is missing or malformed/);
      assert.equal(testApi.runningSubagents.size, 0);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("keeps failed chain ownership explicitly non-resumable", async () => {
    const d = createTestDir();
    try {
      const stateFile = resolve(join(d, "chain-state.json"));
      writeModelChainState(stateFile, {
        version: 1,
        harness: "chain",
        profileName: "scout",
        runtimeName: "scout-run",
        currentTargetIndex: 2,
        targetCount: 2,
        status: "exhausted",
        attempts: [{
          targetIndex: 1,
          targetCount: 2,
          harness: "agy",
          model: "gemini",
          elapsed: 1,
          outcome: "exhausted",
          exhaustionReason: "terminal HTTP 429",
        }, {
          targetIndex: 2,
          targetCount: 2,
          harness: "pi",
          model: "openai/luna",
          elapsed: 1,
          outcome: "exhausted",
          exhaustionReason: "quota exhausted",
        }],
      });
      registerName(join(d, "artifacts", "test-session"), "scout-run", { harness: "chain", stateFile });
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
      const result = await messageTool.execute(
        "resume-failed-chain",
        { name: "scout-run", message: "Continue" },
        undefined,
        undefined,
        createMockContext(d, true),
      );
      assert.match(result.content[0].text, /ended with model-chain status exhausted/);
      assert.match(result.content[0].text, /restart the chain at target 1/);
      assert.equal(testApi.runningSubagents.size, 0);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("refuses an unavailable version 2 AGY workspace through the public tool before pane creation", async () => {
    const d = createTestDir();
    try {
      const agentName = "pi-agy-scout-workspace";
      const agentRoot = join(d, "agent-workspace");
      const identity = "Inspect only.";
      const description = "Scout";
      const nativeTools = ["view_file"];
      const agentMarkdown = serializeAgyAgent({ name: agentName, description, nativeTools, identity });
      writeAgyAgent(agentRoot, agentName, agentMarkdown);
      const stateFile = join(d, "agy-state-v2.json");
      writeAgyResumeState(stateFile, {
        version: 2,
        harness: "agy",
        conversationId: "conv-123",
        profileName: "agy-scout",
        runtimeName: "agy-scout",
        description,
        cwd: resolve(d),
        model: null,
        effort: null,
        identity,
        logicalTools: ["read"],
        nativeTools,
        agentRoot: resolve(agentRoot),
        agentName,
        agentMarkdown,
        additionalWorkspaceRoots: [resolve(join(d, "removed-parent-workspace"))],
      });
      registerName(join(d, "artifacts", "test-session"), "agy-scout", {
        harness: "agy",
        stateFile,
      });
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
      assert.ok(messageTool);
      const result = await messageTool.execute(
        "resume-missing-agy-workspace",
        { name: "agy-scout", message: "Continue" },
        undefined,
        undefined,
        createMockContext(d, true),
      );
      assert.match(result.content[0].text, /stored AGY replay state is unavailable.*removed-parent-workspace/);
      assert.equal(testApi.runningSubagents.size, 0);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("requires the spawning extension path when a legacy snapshot grants nesting", () => {
    const error = testApi.validateLoadoutExtensionPaths({
      agent: "coordinator",
      toolAllowlist: "read,subagent,subagent_message,subagents_list,ask_question",
      extensionPaths: [],
      model: null,
      thinking: null,
      systemPromptMode: null,
      identity: null,
      spawnable: ["inspector"],
      autoExit: true,
      cwd: "/tmp",
      agentDir: "/tmp/agent",
    });
    assert.match(error, /no extension paths|spawning extension path/);
  });

  it("never constructs startup /skill: prompts for Pi launches", () => {
    assert.equal("buildPiPromptArgs" in testApi, false);
    const launcherSource = readFileSync(
      fileURLToPath(new URL("../pi-extension/subagents/index.ts", import.meta.url)),
      "utf8",
    );
    assert.doesNotMatch(launcherSource, /\/skill:/);
  });

  it("lists visible agents from discovery", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "visible-discovery-test-agent",
        [
          "name: visible-discovery-test-agent",
          "description: Visible test agent",
          "model: anthropic/test-visible",
        ].join("\n"),
      );

      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);

      const tool = registeredTools.find((tool) => tool.name === "subagents_list");
      assert.ok(tool, "expected subagents_list to be registered");

      const result = await tool.execute(
        "list-visible",
        {},
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      const agents = result.details?.agents ?? [];

      assert.ok(agents.some((agent: any) => agent.name === "visible-discovery-test-agent"));
      assert.match(result.content[0].text, /visible-discovery-test-agent/);
    });
  });

  it("notes unavailable optional MCP servers in list content and rendered output", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, globalDir, globalAgentsDir }) => {
      writeFileSync(join(globalDir, "mcp.json"), JSON.stringify({
        mcpServers: { present: { command: "present" }, off: { command: "off", enabled: false } },
      }));
      writeAgentFile(
        globalAgentsDir,
        "mcp-partial",
        "name: mcp-partial\ndescription: Partial MCP\nmcp-servers: [absent, present, off]",
      );
      writeAgentFile(
        globalAgentsDir,
        "mcp-complete",
        "name: mcp-complete\ndescription: Complete MCP\nmcp-servers: [present]",
      );

      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const tool = registeredTools.find((tool) => tool.name === "subagents_list");
      assert.ok(tool, "expected subagents_list to be registered");

      const result = await tool.execute("list-mcp", {}, undefined, undefined, createMockContext(projectDir, true));
      const lines = result.content[0].text.split("\n");
      assert.ok(
        lines.includes("• mcp-partial — Partial MCP (optional MCP unavailable: absent, off)"),
        result.content[0].text,
      );
      assert.ok(lines.includes("• mcp-complete — Complete MCP"), result.content[0].text);
      assert.doesNotMatch(result.content[0].text, /Invalid definitions/);

      const theme = {
        fg(_color: string, text: string) { return text; },
        bold(text: string) { return text; },
      };
      const rendered = tool.renderResult(result, {}, theme).render(200).map((line: string) => line.trimEnd());
      assert.ok(
        rendered.some((line: string) => line.endsWith("mcp-partial — Partial MCP (optional MCP unavailable: absent, off)")),
        rendered.join("\n"),
      );
      assert.ok(rendered.some((line: string) => line.endsWith("mcp-complete — Complete MCP")), rendered.join("\n"));
    });
  });

  it("hides disable-model-invocation agents from listings but keeps direct loading", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(
        projectAgentsDir,
        "hidden-discovery-test-agent",
        [
          "name: hidden-discovery-test-agent",
          "description: Hidden test agent",
          "model: anthropic/test-hidden",
          "disable-model-invocation: true",
        ].join("\n"),
        "You are the hidden agent.",
      );

      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);

      const tool = registeredTools.find((tool) => tool.name === "subagents_list");
      assert.ok(tool, "expected subagents_list to be registered");

      const result = await tool.execute(
        "list-hidden",
        {},
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      const agents = result.details?.agents ?? [];

      assert.equal(agents.some((agent: any) => agent.name === "hidden-discovery-test-agent"), false);
      assert.doesNotMatch(result.content[0].text, /hidden-discovery-test-agent/);

      const loaded = await testApi.findAgentDefinition("hidden-discovery-test-agent");
      assert.ok(loaded, "expected hidden agent to remain directly loadable");
      assert.equal(loaded.model, "anthropic/test-hidden");
      assert.equal(loaded.body, "You are the hidden agent.");
      assert.equal(loaded.disableModelInvocation, true);
    });
  });

  it("lets a hidden project agent shadow a visible global agent", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalAgentsDir }) => {
      writeAgentFile(
        globalAgentsDir,
        "shadowed-discovery-test-agent",
        [
          "name: shadowed-discovery-test-agent",
          "description: Global visible agent",
          "model: anthropic/test-global",
        ].join("\n"),
        "You are the global visible agent.",
      );
      writeAgentFile(
        projectAgentsDir,
        "shadowed-discovery-test-agent",
        [
          "name: shadowed-discovery-test-agent",
          "description: Project hidden agent",
          "model: anthropic/test-project",
          "disable-model-invocation: true",
        ].join("\n"),
        "You are the project hidden agent.",
      );

      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);

      const tool = registeredTools.find((tool) => tool.name === "subagents_list");
      assert.ok(tool, "expected subagents_list to be registered");

      const result = await tool.execute(
        "list-shadowed",
        {},
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      const agents = result.details?.agents ?? [];

      assert.equal(agents.some((agent: any) => agent.name === "shadowed-discovery-test-agent"), false);
      assert.doesNotMatch(result.content[0].text, /shadowed-discovery-test-agent/);

      const loaded = await testApi.findAgentDefinition("shadowed-discovery-test-agent");
      assert.ok(loaded, "expected project override to remain directly loadable");
      assert.equal(loaded.model, "anthropic/test-project");
      assert.equal(loaded.body, "You are the project hidden agent.");
      assert.equal(loaded.disableModelInvocation, true);
    });
  });
});
describe("subagent capability registries", () => {
  const testApi = (subagentsModule as any).__test__;

  function extensionPathsOf(discovery: { agents: Array<{ name: string; extensionPaths: string[] }> }, name: string) {
    return discovery.agents.find((agent) => agent.name === name)?.extensionPaths;
  }

  function hasDiagnostic(
    discovery: { diagnostics: Array<{ filePath: string; field?: string; message: string }> },
    file: string,
    field: string | RegExp,
    message: RegExp,
  ) {
    return discovery.diagnostics.some((entry) =>
      entry.filePath.endsWith(file) &&
      (typeof field === "string" ? entry.field === field : field.test(entry.field ?? "")) &&
      message.test(entry.message)
    );
  }

  it("resolves registry packages before ambient settings with project-registry precedence", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      const globalRegistry = join(globalAgentsDir, ".pi");
      const projectRegistry = join(projectAgentsDir, ".pi");
      const source = "./packages/tools";
      const onlySource = "./packages/registry-only";
      writePackageFixture(join(globalDir, "packages", "tools"), ["ambient.ts"]);
      writePackageFixture(join(projectDir, ".pi", "packages", "tools"), ["project.ts"]);
      writePackageFixture(join(globalRegistry, "packages", "tools"), ["global-registry.ts"]);
      writePackageFixture(join(projectRegistry, "packages", "tools"), ["project-registry.ts"]);
      writePackageFixture(join(globalRegistry, "packages", "registry-only"), ["only.ts"]);
      const globalSettingsText = JSON.stringify({ packages: [source] });
      const globalRegistrySettingsText = JSON.stringify({ packages: [source, onlySource] });
      writeFileSync(join(globalDir, "settings.json"), globalSettingsText);
      writeFileSync(join(projectDir, ".pi", "settings.json"), JSON.stringify({ packages: [source] }));
      mkdirSync(globalRegistry, { recursive: true });
      mkdirSync(projectRegistry, { recursive: true });
      writeFileSync(join(globalRegistry, "settings.json"), globalRegistrySettingsText);
      writeFileSync(join(projectRegistry, "settings.json"), JSON.stringify({ packages: [source] }));

      writeAgentFile(globalAgentsDir, "g-tools", `name: g-tools\nextensions:\n  - package: ${source}`);
      writeAgentFile(globalAgentsDir, "g-only", `name: g-only\nextensions:\n  - package: ${onlySource}`);
      writeAgentFile(projectAgentsDir, "p-tools", `name: p-tools\nextensions:\n  - package: ${source}`);
      writeAgentFile(projectAgentsDir, "p-only", `name: p-only\nextensions:\n  - package: ${onlySource}`);
      writeAgentFile(globalAgentsDir, "chain-registry", [
        "name: chain-registry",
        "builtin-tools: [read]",
        "model-chain:",
        "  - { cli: agy, model: gemini }",
        "  - cli: pi",
        "    model: cursor/gemini",
        "    extensions:",
        `      - package: ${onlySource}`,
      ].join("\n"));

      const nestedCwd = join(projectDir, "src");
      mkdirSync(nestedCwd, { recursive: true });
      const trusted = await discoverAgentDefinitions({ cwd: nestedCwd, projectTrusted: true });
      const globalRegistryTool = realpathSync(join(globalRegistry, "packages", "tools", "global-registry.ts"));
      const projectRegistryTool = realpathSync(join(projectRegistry, "packages", "tools", "project-registry.ts"));
      const onlyTool = realpathSync(join(globalRegistry, "packages", "registry-only", "only.ts"));
      assert.deepEqual(extensionPathsOf(trusted, "g-tools"), [globalRegistryTool]);
      assert.deepEqual(extensionPathsOf(trusted, "p-tools"), [projectRegistryTool]);
      assert.deepEqual(extensionPathsOf(trusted, "g-only"), [onlyTool]);
      assert.deepEqual(extensionPathsOf(trusted, "p-only"), [onlyTool], "project profiles fall back to the global registry");
      assert.deepEqual(
        trusted.agents.find((agent) => agent.name === "chain-registry")?.modelChain?.[1].extensionPaths,
        [onlyTool],
      );

      const untrusted = await discoverAgentDefinitions({ cwd: nestedCwd, projectTrusted: false });
      assert.deepEqual(extensionPathsOf(untrusted, "g-tools"), [globalRegistryTool]);
      assert.equal(untrusted.agents.some((agent) => agent.name === "p-tools"), false);

      // Runtime cwd overrides never re-resolve profile-anchored grants.
      const pTools = trusted.agents.find((agent) => agent.name === "p-tools");
      assert.ok(pTools);
      const sandbox = testApi.prepareAgentSandbox(pTools);
      assert.ok("sandbox" in sandbox);
      const otherRepo = join(dirname(projectDir), "other-repo");
      mkdirSync(join(otherRepo, ".pi", "agents", ".pi"), { recursive: true });
      const prepared = testApi.prepareAgentLaunch(
        { agent: "p-tools", task: "Inspect", cwd: otherRepo },
        pTools,
        sandbox.sandbox,
        projectDir,
      );
      assert.ok("launch" in prepared);
      assert.equal(prepared.launch.loadout.cwd, otherRepo);
      assert.deepEqual(prepared.launch.loadout.extensionPaths, [projectRegistryTool]);
      assert.equal(prepared.launch.loadout.version, 2, "registry extensions alone keep the version-2 snapshot shape");

      // The parent's own Pi package view never contains registry resources.
      const parentResolved = await new DefaultPackageManager({
        cwd: projectDir,
        agentDir: globalDir,
        settingsManager: SettingsManager.create(projectDir, globalDir, { projectTrusted: true }),
      }).resolve(async () => "skip");
      const parentPaths = parentResolved.extensions.map((resource) => resource.path);
      assert.equal(parentPaths.some((path) => path.includes(`${join("agents", ".pi")}`)), false);
      assert.equal(readFileSync(join(globalDir, "settings.json"), "utf8"), globalSettingsText);
      assert.equal(readFileSync(join(globalRegistry, "settings.json"), "utf8"), globalRegistrySettingsText);
    });
  });

  it("honors registry package filters and fails closed on invalid registry settings", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      const globalRegistry = join(globalAgentsDir, ".pi");
      const projectRegistry = join(projectAgentsDir, ".pi");
      const source = "./packages/filtered";
      writePackageFixture(join(globalRegistry, "packages", "filtered"), ["one.ts", "disabled.ts"]);
      writePackageFixture(join(globalDir, "packages", "filtered"), ["ambient.ts"]);
      writeFileSync(join(globalDir, "settings.json"), JSON.stringify({ packages: [source] }));
      writeFileSync(
        join(globalRegistry, "settings.json"),
        JSON.stringify({ packages: [{ source, extensions: ["!disabled.ts"] }] }),
      );
      writeAgentFile(globalAgentsDir, "filtered-all", `name: filtered-all\nextensions:\n  - package: ${source}`);
      writeAgentFile(
        globalAgentsDir,
        "filtered-disabled",
        `name: filtered-disabled\nextensions:\n  - package: ${source}\n    paths: [disabled.ts]`,
      );
      writeAgentFile(projectAgentsDir, "project-ext", `name: project-ext\nextensions:\n  - package: ${source}`);
      writeAgentFile(projectAgentsDir, "project-plain", "name: project-plain\nbuiltin-tools: [read]");

      mkdirSync(projectRegistry, { recursive: true });
      writeFileSync(join(projectRegistry, "settings.json"), "{ invalid json");
      const broken = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.deepEqual(extensionPathsOf(broken, "filtered-all"), [
        realpathSync(join(globalRegistry, "packages", "filtered", "one.ts")),
      ]);
      assert.equal(broken.agents.some((agent) => agent.name === "filtered-disabled"), false);
      assert.ok(hasDiagnostic(broken, "filtered-disabled.md", "extensions[0].paths[0]", /not an enabled extension resource/));
      assert.equal(broken.agents.some((agent) => agent.name === "project-ext"), false);
      assert.ok(hasDiagnostic(
        broken,
        "project-ext.md",
        "extensions[0].package",
        /cannot inspect project subagent registry packages safely/,
      ));
      assert.ok(broken.agents.some((agent) => agent.name === "project-plain"), "unrelated profiles stay valid");

      writeFileSync(join(projectRegistry, "settings.json"), JSON.stringify({ packages: [{ source, bogus: true }] }));
      const tombstoned = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.equal(tombstoned.agents.some((agent) => agent.name === "project-ext"), false);
      assert.ok(hasDiagnostic(
        tombstoned,
        "project-ext.md",
        "extensions[0].package",
        /project subagent registry package configuration .* is invalid/,
      ));

      rmSync(join(projectRegistry, "settings.json"));
      writeAgentFile(globalAgentsDir, "missing-ext", "name: missing-ext\nextensions:\n  - package: ./packages/absent");
      const missing = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      assert.ok(hasDiagnostic(
        missing,
        "missing-ext.md",
        "extensions[0].package",
        /not configured in the global subagent registry, or permitted global settings/,
      ));
    });
  });

  it("grants registry MCP servers ahead of ambient entries with registry scopes", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      const globalRegistry = join(globalAgentsDir, ".pi");
      const projectRegistry = join(projectAgentsDir, ".pi");
      mkdirSync(globalRegistry, { recursive: true });
      mkdirSync(projectRegistry, { recursive: true });
      const globalText = JSON.stringify({
        mcpServers: { shared: { command: "ambient" }, ambientOnly: { command: "ambient-only" } },
      });
      const registryText = JSON.stringify({
        mcpServers: { shared: { command: "global-registry" }, registryOnly: { command: "registry-only" } },
      });
      writeFileSync(join(globalDir, "mcp.json"), globalText);
      writeFileSync(join(globalRegistry, "mcp.json"), registryText);
      writeFileSync(join(projectRegistry, "mcp.json"), JSON.stringify({
        mcpServers: { shared: { command: "project-registry", exposure: "direct" } },
      }));
      writeAgentFile(globalAgentsDir, "g-mcp", "name: g-mcp\nmcp-servers: [shared, registryOnly, ambientOnly]");
      writeAgentFile(projectAgentsDir, "p-mcp", "name: p-mcp\nmcp-servers: [shared]");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      const globalAgent = discovery.agents.find((agent) => agent.name === "g-mcp");
      assert.ok(globalAgent, JSON.stringify(discovery.diagnostics));
      assert.deepEqual(globalAgent.mcpServerReferences.map(({ name, scope, source }) => ({ name, scope, source })), [
        { name: "shared", scope: "global-registry", source: realpathSync(join(globalRegistry, "mcp.json")) },
        { name: "registryOnly", scope: "global-registry", source: realpathSync(join(globalRegistry, "mcp.json")) },
        { name: "ambientOnly", scope: "global", source: realpathSync(join(globalDir, "mcp.json")) },
      ]);
      const projectAgent = discovery.agents.find((agent) => agent.name === "p-mcp");
      assert.ok(projectAgent);
      assert.deepEqual(projectAgent.mcpServerReferences.map(({ scope }) => scope), ["project-registry"]);
      assert.deepEqual(projectAgent.mcpSupportTools, []);

      // The child's filtered controller re-verifies registry references.
      const verified = verifyMcpServerReferences(globalAgent.mcpServerReferences);
      assert.ok(!("errors" in verified));
      assert.deepEqual(verified.servers.map((server) => [server.name, (server.config as any).command]), [
        ["shared", "global-registry"],
        ["registryOnly", "registry-only"],
        ["ambientOnly", "ambient-only"],
      ]);

      // A registry MCP grant pins a version-3 snapshot with the same capability protocol.
      const sandbox = testApi.prepareAgentSandbox(globalAgent);
      assert.ok("sandbox" in sandbox);
      const prepared = testApi.prepareAgentLaunch({ agent: "g-mcp", task: "Inspect" }, globalAgent, sandbox.sandbox, projectDir);
      assert.ok("launch" in prepared, JSON.stringify(prepared));
      assert.equal(prepared.launch.loadout.version, 3);
      assert.deepEqual(prepared.launch.loadout.skillPaths, []);
      assert.equal(prepared.launch.loadout.inheritSkills, true);
      assert.ok(prepared.launch.capabilityEnvironment.includes(`${SUBAGENT_CAPABILITY_VERSION_ENV}=2`));
      assert.deepEqual(
        testApi.buildResumeCapabilityEnvironment(prepared.launch.loadout),
        prepared.launch.capabilityEnvironment,
      );
      assert.equal(readFileSync(join(globalDir, "mcp.json"), "utf8"), globalText);
      assert.equal(readFileSync(join(globalRegistry, "mcp.json"), "utf8"), registryText);
    });
  });

  it("rejects required disabled or missing, and any colliding, provider-auth, or unreadable registry MCP entries", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      const globalRegistry = join(globalAgentsDir, ".pi");
      const projectRegistry = join(projectAgentsDir, ".pi");
      mkdirSync(globalRegistry, { recursive: true });
      mkdirSync(projectRegistry, { recursive: true });
      writeFileSync(join(globalDir, "mcp.json"), JSON.stringify({
        mcpServers: { tombstoned: { command: "ambient" }, name_clash: { command: "ambient" } },
      }));
      writeFileSync(join(globalRegistry, "mcp.json"), JSON.stringify({
        mcpServers: {
          tombstoned: { command: "registry", enabled: false },
          "name-clash": { command: "registry" },
          provider: { url: "https://example.com/mcp", auth: { provider: "anthropic" } },
        },
      }));
      for (const [name, selection] of [
        ["disabled", "{ name: tombstoned, required: true }"],
        ["missing", "{ name: absent, required: true }"],
        ["collision", "name-clash"],
        ["auth", "provider"],
        ["disabled-optional", "tombstoned"],
        ["missing-optional", "absent"],
      ] as const) {
        writeAgentFile(globalAgentsDir, name, `name: ${name}\nmcp-servers: [${selection}]`);
      }
      writeAgentFile(projectAgentsDir, "project-mcp", "name: project-mcp\nmcp-servers: [tombstoned]");
      writeAgentFile(projectAgentsDir, "project-plain", "name: project-plain\nbuiltin-tools: [read]");

      writeFileSync(join(projectRegistry, "mcp.json"), "{ broken");
      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      const names = discovery.agents.map((agent) => agent.name);
      for (const rejected of ["disabled", "missing", "collision", "auth", "project-mcp"]) {
        assert.equal(names.includes(rejected), false, rejected);
      }
      assert.ok(hasDiagnostic(discovery, "disabled.md", "mcp-servers", /disabled/));
      assert.ok(hasDiagnostic(discovery, "missing.md", "mcp-servers", /not configured/));
      assert.ok(hasDiagnostic(discovery, "collision.md", "mcp-servers", /namespace normalization/));
      assert.ok(hasDiagnostic(discovery, "auth.md", "mcp-servers", /auth is allowed only in the global mcp\.json/));
      assert.ok(hasDiagnostic(discovery, "project-mcp.md", "mcp-servers", /invalid JSON/));
      assert.equal(
        discovery.diagnostics.some((entry) => entry.filePath.endsWith("disabled.md") && /invalid JSON/.test(entry.message)),
        false,
        "global profiles never consult the project registry",
      );
      assert.ok(names.includes("project-plain"));

      // Optional registry tombstones and missing names are skipped; the
      // disabled registry entry never falls through to the ambient entry.
      const disabledOptional = discovery.agents.find((agent) => agent.name === "disabled-optional");
      assert.ok(disabledOptional, JSON.stringify(discovery.diagnostics));
      assert.deepEqual(disabledOptional.mcpServerReferences, []);
      assert.deepEqual(disabledOptional.mcpServersUnavailable, ["tombstoned"]);
      const missingOptional = discovery.agents.find((agent) => agent.name === "missing-optional");
      assert.ok(missingOptional);
      assert.deepEqual(missingOptional.mcpServerReferences, []);
      assert.deepEqual(missingOptional.mcpServersUnavailable, ["absent"]);
      for (const optional of ["disabled-optional.md", "missing-optional.md"]) {
        assert.equal(discovery.diagnostics.some((entry) => entry.filePath.endsWith(optional)), false, optional);
      }
    });
  });

  it("parses inherit-skills only on flat Pi profiles", () => {
    const parsed = parseAgentDefinition(
      "---\nname: isolated\ninherit-skills: false\nskills: [review]\n---\nbody",
      "/tmp/isolated.md",
      "global",
    );
    assert.deepEqual(parsed.diagnostics, []);
    assert.equal(parsed.agent?.inheritSkills, false);
    assert.equal(
      parseAgentDefinition("---\nname: default\n---\nbody", "/tmp/default.md", "global").agent?.inheritSkills,
      undefined,
    );

    const invalid = parseAgentDefinition("---\nname: bad\ninherit-skills: \"no\"\n---\nbody", "/tmp/bad.md", "global");
    assert.equal(invalid.agent, null);
    assert.ok(invalid.diagnostics.some((entry) => entry.field === "inherit-skills"));

    for (const [label, frontmatter] of [
      ["claude", "cli: claude\ninherit-skills: true"],
      ["agy", "cli: agy\ninherit-skills: true"],
      ["chain", "inherit-skills: true\nmodel-chain:\n  - { cli: agy, model: a }\n  - { cli: pi, model: b }"],
    ] as const) {
      const rejected = parseAgentDefinition(`---\nname: ${label}\n${frontmatter}\n---\nbody`, `/tmp/${label}.md`, "global");
      assert.equal(rejected.agent, null, label);
      assert.ok(rejected.diagnostics.some((entry) => entry.field === "inherit-skills"), label);
    }
  });

  it("resolves profile skills to files with registry precedence and launches them with --skill", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir, globalDir, globalAgentsDir }) => {
      const globalRegistry = join(globalAgentsDir, ".pi");
      const projectRegistry = join(projectAgentsDir, ".pi");
      const ambientShared = writeSkillFixture(join(globalDir, "skills"), "reg-test-shared");
      const ambientOnly = writeSkillFixture(join(globalDir, "skills"), "reg-test-ambient");
      const globalShared = writeSkillFixture(join(globalRegistry, "skills"), "reg-test-shared");
      const globalOnly = writeSkillFixture(join(globalRegistry, "skills"), "reg-test-registry");
      const projectShared = writeSkillFixture(join(projectRegistry, "skills"), "reg-test-shared");
      // An ancestor `.agents/skills` of the global agents dir is ambient Pi
      // discovery for that directory, never part of the registry.
      writeSkillFixture(join(globalDir, ".agents", "skills"), "reg-test-leak");
      // Package-provided registry skill.
      const packageRoot = join(globalRegistry, "packages", "skill-pack");
      mkdirSync(packageRoot, { recursive: true });
      writeFileSync(join(packageRoot, "package.json"), JSON.stringify({
        name: "skill-pack",
        version: "1.0.0",
        pi: { skills: ["./skills"] },
      }));
      const packaged = writeSkillFixture(join(packageRoot, "skills"), "reg-test-packaged");
      writeFileSync(join(globalRegistry, "settings.json"), JSON.stringify({ packages: ["./packages/skill-pack"] }));

      writeAgentFile(
        globalAgentsDir,
        "g-skills",
        "name: g-skills\nskills: [reg-test-shared, reg-test-registry, reg-test-ambient, reg-test-packaged]",
      );
      writeAgentFile(projectAgentsDir, "p-skills", "name: p-skills\nskill: reg-test-shared");
      writeAgentFile(
        globalAgentsDir,
        "isolated",
        "name: isolated\nskills: [reg-test-registry]\ninherit-skills: false",
      );
      writeAgentFile(globalAgentsDir, "no-skills", "name: no-skills\ninherit-skills: false");
      writeAgentFile(globalAgentsDir, "unknown-skill", "name: unknown-skill\nskills: [reg-test-missing]");
      writeAgentFile(globalAgentsDir, "leak", "name: leak\nskills: [reg-test-leak]");
      writeAgentFile(globalAgentsDir, "claude-skills", "name: claude-skills\ncli: claude\nskills: [reg-test-missing]");
      writeAgentFile(globalAgentsDir, "plain", "name: plain\nbuiltin-tools: [read]");

      const discovery = await discoverAgentDefinitions({ cwd: projectDir, projectTrusted: true });
      const byName = (name: string) => discovery.agents.find((agent) => agent.name === name);
      assert.deepEqual(byName("g-skills")?.skillPaths, [globalShared, globalOnly, ambientOnly, packaged]);
      assert.deepEqual(byName("p-skills")?.skillPaths, [projectShared]);
      assert.deepEqual(byName("isolated")?.skillPaths, [globalOnly]);
      assert.deepEqual(byName("claude-skills")?.skillPaths, [], "Claude keeps its existing skills acceptance");
      assert.equal(byName("unknown-skill"), undefined);
      assert.ok(hasDiagnostic(discovery, "unknown-skill.md", "skills", /skill "reg-test-missing" is not available/));
      assert.equal(byName("leak"), undefined, "registry skills exclude ancestor .agents discovery");
      assert.ok(byName("plain"));
      assert.notEqual(ambientShared, globalShared);

      const launch = (name: string) => {
        const agent = byName(name);
        assert.ok(agent, name);
        const sandbox = testApi.prepareAgentSandbox(agent);
        assert.ok("sandbox" in sandbox, name);
        const prepared = testApi.prepareAgentLaunch({ agent: name, task: "Do it" }, agent, sandbox.sandbox, projectDir);
        assert.ok("launch" in prepared, name);
        const parts: string[] = [];
        testApi.applySandboxToParts(parts, prepared.launch.loadout, {
          artifactDir: projectDir,
          name,
          artifactId: `${name}-launch`,
        });
        return {
          loadout: prepared.launch.loadout,
          parts,
          skills: parts.flatMap((part, index) => part === "--skill" ? [parts[index + 1]] : []),
        };
      };

      const inherited = launch("g-skills");
      assert.equal(inherited.loadout.version, 3);
      assert.equal(inherited.loadout.inheritSkills, true);
      assert.equal(inherited.parts.includes("--no-skills"), false);
      assert.deepEqual(inherited.skills, [globalShared, globalOnly, ambientOnly, packaged].map(shellEscape));

      const isolated = launch("isolated");
      assert.equal(isolated.loadout.inheritSkills, false);
      assert.ok(isolated.parts.includes("--no-skills"));
      assert.deepEqual(isolated.skills, [shellEscape(globalOnly)]);

      const none = launch("no-skills");
      assert.equal(none.loadout.version, 3);
      assert.ok(none.parts.includes("--no-skills"));
      assert.deepEqual(none.skills, []);

      const plain = launch("plain");
      assert.equal(plain.loadout.version, 2, "profiles without registry or skill state keep version-2 snapshots");
      assert.equal(plain.parts.includes("--no-skills"), false);
      assert.deepEqual(plain.skills, []);
    });
  });

  it("fails resume closed when a version-3 skill file or registry MCP entry changes", async () => {
    const d = realpathSync(createTestDir());
    try {
      const skill = writeSkillFixture(join(d, "registry", "skills"), "pinned");
      const source = join(d, "registry", "mcp.json");
      const entry = { command: "registry-command", exposure: "direct" };
      writeFileSync(source, JSON.stringify({ mcpServers: { pinned: entry } }));
      const normalized = validateAndNormalizeMcpServerConfig("pinned", entry, "global-registry");
      assert.ok(!("error" in normalized));
      const loadout: SubagentLoadout = {
        version: 3,
        capabilityMode: "registry-capabilities",
        agent: "pinned-agent",
        builtinTools: [],
        extensionPaths: [],
        grantSpawning: false,
        mcpServerReferences: [{
          name: "pinned",
          source: realpathSync(source),
          scope: "global-registry",
          digest: digestNormalizedMcpConfig(normalized.normalized),
        }],
        mcpSupportTools: [],
        skillPaths: [skill],
        inheritSkills: false,
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: d,
        agentDir: d,
      };
      assert.equal(testApi.validateLoadoutPreflight(loadout), null);
      const replay: string[] = [];
      testApi.applySandboxToParts(replay, loadout, { artifactDir: d, name: "pinned", artifactId: "pinned-resume" });
      assert.ok(replay.includes("--no-skills"));
      assert.deepEqual(replay.flatMap((part, index) => part === "--skill" ? [replay[index + 1]] : []), [shellEscape(skill)]);
      assert.ok(replay.includes(shellEscape(join(dirname(fileURLToPath(new URL("../pi-extension/subagents/index.ts", import.meta.url))), "subagent-mcp-control.ts"))));

      writeFileSync(source, JSON.stringify({ mcpServers: { pinned: { ...entry, command: "changed" } } }));
      assert.match(testApi.validateLoadoutPreflight(loadout), /configuration changed/);
      writeFileSync(source, JSON.stringify({ mcpServers: { pinned: entry } }));

      rmSync(skill);
      assert.match(testApi.validateLoadoutPreflight(loadout), /sandbox skill is missing/);

      const sessionPath = join(d, "finished-skill-child.jsonl");
      writeFileSync(sessionPath, '{"type":"session","id":"skill-child-session"}\n', "utf8");
      writeSubagentLoadout(sessionPath, loadout);
      registerName(join(d, "artifacts", "test-session"), "pinned-agent", {
        sessionFile: sessionPath,
        sessionId: "skill-child-session",
      });
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
      assert.ok(messageTool);
      const result = await messageTool.execute(
        "resume-missing-skill",
        { name: "pinned-agent", message: "Continue" },
        undefined,
        undefined,
        createMockContext(d, true),
      );
      assert.match(result.content[0].text, /sandbox skill is missing/);
      assert.match(result.content[0].text, /spawn a fresh subagent/i);
    } finally {
      rmSync(d, { recursive: true, force: true });
    }
  });
});

describe("AGY harness helpers", () => {
  function makeState(dir: string, overrides: Partial<AgyResumeStateV1> = {}): AgyResumeStateV1 {
    const agentName = "pi-scout-abc123";
    const agentRoot = join(dir, "workspace");
    const identity = "Inspect the repository without changing it.";
    const description = "Read-only scout";
    const nativeTools = ["view_file", "grep_search", "find_by_name", "list_dir"];
    const agentMarkdown = serializeAgyAgent({ name: agentName, description, nativeTools, identity });
    return {
      version: 1,
      harness: "agy",
      conversationId: "conversation-123",
      profileName: "scout",
      runtimeName: "scout-run",
      description,
      cwd: resolve(dir),
      model: "gemini-3.8-flash",
      effort: "medium",
      identity,
      logicalTools: ["read", "grep", "find", "ls"],
      nativeTools,
      agentRoot: resolve(agentRoot),
      agentName,
      agentMarkdown,
      ...overrides,
    };
  }

  it("serializes one primary non-subagent with exactly translated tools", () => {
    const name = buildAgyAgentName("Scout Review", "unique_123");
    const empty = serializeAgyAgent({
      name: "pi-empty-tools",
      description: "No tools",
      nativeTools: [],
      identity: "Answer without tools.",
    });
    assert.match(empty, /\ntools: \[\]\nmainAgent: true\n/);

    const markdown = serializeAgyAgent({

      name,
      description: "Read-only scout",
      nativeTools: translateAgyTools(["ls", "read", "grep"]),
      identity: "Read only.",
    });
    assert.match(markdown, /^---\nname: pi-scout-review-unique_123\n/);
    assert.match(markdown, /tools:\n  - list_dir\n  - view_file\n  - grep_search\n/);
    assert.match(markdown, /mainAgent: true\nsubagent: false/);
    for (const forbidden of ["write_file", "run_command", "ask_permission", "web", "mcp", "browser", "image", "scheduler"]) {
      assert.doesNotMatch(markdown, new RegExp(forbidden));
    }
  });

  it("derives only a distinct resolved parent workspace", () => {
    assert.deepEqual(deriveAgyAdditionalWorkspaceRoots("/control/./", "/target"), ["/control"]);
    assert.deepEqual(deriveAgyAdditionalWorkspaceRoots("/target/./", "/target"), []);
  });

  it("builds a stable deduplicated escaped AGY workspace command without permission bypass", () => {
    const command = buildAgyCommand({
      agentRoot: "/tmp/agent root",
      additionalWorkspaceRoots: ["/tmp/control root", "/tmp/control root", "/tmp/agent root"],
      agentName: "pi-scout-123",
      taskFile: "/tmp/task'file.txt",
      stdoutFile: "/tmp/result.json",
      stderrFile: "/tmp/result.stderr",
      doneFile: "/tmp/done dir/id.code",
      model: "gemini-3.8-flash",
      effort: "high",
      conversationId: "conversation-123",
    });
    assert.match(command, /^env -u SSH_CONNECTION -u SSH_CLIENT -u SSH_TTY agy --output-format json /);
    assert.ok(
      command.endsWith(`2> '/tmp/result.stderr'${completionSuffix("/tmp/done dir/id.code")}`),
      "AGY command must end with the shared completion suffix",
    );
    assert.match(command, /--add-dir '\/tmp\/agent root' --add-dir '\/tmp\/control root' --agent 'pi-scout-123'/);
    assert.equal([...command.matchAll(/--add-dir/g)].length, 2);
    assert.match(command, /--agent 'pi-scout-123'/);
    assert.match(command, /--model 'gemini-3\.8-flash' --effort 'high'/);
    assert.match(command, /--conversation 'conversation-123'/);
    assert.match(command, /\$\(cat -- '\/tmp\/task'\\''file\.txt'\)/);
    assert.match(command, /> '\/tmp\/result\.json' 2> '\/tmp\/result\.stderr'/);
    assert.doesNotMatch(command, /dangerously-skip-permissions/);
    assert.throws(() => buildAgyCommand({
      agentRoot: "/tmp/agent",
      additionalWorkspaceRoots: ["relative/workspace"],
      agentName: "pi-scout-123",
      taskFile: "/tmp/task.txt",
      stdoutFile: "/tmp/result.json",
      stderrFile: "/tmp/result.stderr",
      doneFile: "/tmp/done.code",
      model: null,
      effort: null,
    }), /absolute resolved path/);
  });

  it("strictly parses success usage, denied actions, and all failure classes", () => {
    assert.deepEqual(parseAgyResult(JSON.stringify({
      conversation_id: "conv-1",
      status: "SUCCESS",
      response: "exact response\n",
      usage: {
        input_tokens: 12,
        output_tokens: 7,
        thinking_tokens: 3,
        cache_read_tokens: 2,
        total_tokens: 24,
      },
    })), {
      ok: true,
      response: "exact response\n",
      conversationId: "conv-1",
      usage: { inputTokens: 12, outputTokens: 7, thinkingTokens: 3, cacheReadTokens: 2, totalTokens: 24 },
    });
    const denied = parseAgyResult(JSON.stringify({
      conversation_id: "conv-denied",
      status: "SUCCESS",
      response: "",
      denied_actions: [{ tool: "read_file", path: "/outside/plan.md" }],
    }), "approval unavailable in headless mode");
    assert.equal(denied.ok, false);
    assert.match((denied as any).error, /denied one or more actions.*read_file.*outside\/plan\.md.*stderr: approval unavailable/);
    assert.doesNotMatch((denied as any).error, /success without a non-empty response/);
    assert.match((denied as any).error, /remedy: configure the documented AGY read policy.*read_file\(\*\).*write_file\(\*\).*stage the evidence inside an AGY workspace root/);
    assert.doesNotMatch((denied as any).error, /AGY workspace roots:/);
    const deniedWithRoots = parseAgyResult(JSON.stringify({
      status: "SUCCESS",
      denied_actions: [{ tool: "read_file", path: "/private/tmp/evidence.md" }],
    }), "headless soft-deny", ["/child/cwd", "/artifacts/agy/workspaces/id", "/parent"]) as any;
    assert.match(
      deniedWithRoots.error,
      /denied one or more actions: .*\/private\/tmp\/evidence\.md.*; AGY workspace roots: \/child\/cwd, \/artifacts\/agy\/workspaces\/id, \/parent; remedy: .*; stderr: headless soft-deny$/,
    );
    const boundedDenied = parseAgyResult(JSON.stringify({
      status: "SUCCESS",
      denied_actions: ["x".repeat(5000)],
    }), "y".repeat(5000), ["/r".repeat(3000)]);
    assert.ok((boundedDenied as any).error.length < 9400);

    const malformed = parseAgyResult("not-json", "RESOURCE_EXHAUSTED diagnostic") as any;
    assert.match(malformed.error, /invalid JSON.*RESOURCE_EXHAUSTED diagnostic/);
    assert.equal(malformed.providerError, undefined);
    assert.match((parseAgyResult(JSON.stringify({ status: "SUCCESS", response: "ok", conversation_id: "" })) as any).error, /conversation ID/);
    const terminalError = parseAgyResult(JSON.stringify({ status: "ERROR", error: "RESOURCE_EXHAUSTED" })) as any;
    assert.match(terminalError.error, /RESOURCE_EXHAUSTED/);
    assert.equal(terminalError.providerError, "RESOURCE_EXHAUSTED");
    const deniedError = parseAgyResult(JSON.stringify({
      status: "ERROR",
      error: "RESOURCE_EXHAUSTED",
      denied_actions: [{ tool: "view_file" }],
    })) as any;
    assert.match(deniedError.error, /denied one or more actions/);
    assert.equal(deniedError.providerError, undefined);
    assert.match((parseAgyResult(JSON.stringify({ status: "WAITING" })) as any).error, /non-terminal/);
    assert.match((parseAgyResult(JSON.stringify({ status: "CANCELLED", error: "cancelled" })) as any).error, /cancelled/);
  });

  it("reports AGY authentication failures as not logged in and keeps the raw provider error", () => {
    const authStderr = "Authentication required. Please visit the URL to log in:\n  https://accounts.google.com/o/oauth2/auth?x=1\nError: authentication timed out.";
    const timedOut = parseAgyResult(JSON.stringify({
      conversation_id: "",
      status: "ERROR",
      response: "",
      error: "authentication failed or timed out",
    }), authStderr) as any;
    assert.equal(timedOut.ok, false);
    assert.ok(timedOut.error.startsWith(AGY_NOT_LOGGED_IN));
    assert.match(timedOut.error, /\(AGY: authentication failed or timed out\)$/);
    assert.doesNotMatch(timedOut.error, /accounts\.google\.com/);
    assert.equal(timedOut.providerError, "authentication failed or timed out");

    const stderrOnly = parseAgyResult(JSON.stringify({ status: "ERROR" }), authStderr) as any;
    assert.equal(stderrOnly.error, AGY_NOT_LOGGED_IN);
    assert.equal(stderrOnly.providerError, undefined);

    const other = parseAgyResult(JSON.stringify({ status: "ERROR", error: "RESOURCE_EXHAUSTED" }), "boom") as any;
    assert.doesNotMatch(other.error, /not logged in/);
  });

  it("evaluates the operator AGY permission policy with bounded warnings", () => {
    const path = "/home/op/.gemini/antigravity-cli/settings.json";
    assert.equal(agyPermissionSettingsPath("/home/op"), path);
    const satisfied = JSON.stringify({
      trustedWorkspaces: ["/x"],
      permissions: { allow: ["read_file(*)"], deny: ["write_file(*)", "read_file(/home/op/.ssh)"] },
    });
    assert.equal(evaluateAgyPermissionPolicy({ path, content: satisfied }), null);
    const cases: Array<[Parameters<typeof evaluateAgyPermissionPolicy>[0], RegExp]> = [
      [{ path, readError: "missing" }, /settings file is missing; missing permissions\.allow "read_file\(\*\)" and permissions\.deny "write_file\(\*\)"/],
      [{ path, readError: "unreadable" }, /settings file is unreadable; missing permissions\.allow .* and permissions\.deny/],
      [{ path, content: "{not json" }, /not valid JSON; missing permissions\.allow .* and permissions\.deny/],
      [{ path, content: "[1]" }, /not a JSON object; missing permissions\.allow .* and permissions\.deny/],
      [{ path, content: "{\"trustedWorkspaces\":[]}" }, /no permissions object; missing permissions\.allow .* and permissions\.deny/],
      [{ path, content: JSON.stringify({ permissions: { deny: ["write_file(*)"] } }) }, /: missing permissions\.allow "read_file\(\*\)"\)/],
      [{ path, content: JSON.stringify({ permissions: { allow: ["read_file(*)"], deny: ["write_file(/x)"] } }) }, /: missing permissions\.deny "write_file\(\*\)"\)/],
      [{ path, content: JSON.stringify({ permissions: { allow: ["read_file( * )"], deny: "write_file(*)" } }) }, /missing permissions\.allow .* and permissions\.deny/],
    ];
    for (const [input, expected] of cases) {
      const warning = evaluateAgyPermissionPolicy(input);
      assert.ok(warning, JSON.stringify(input));
      assert.match(warning, expected);
      assert.match(warning, /^Warning: AGY permission policy not satisfied \(/);
      assert.match(warning, /Launch continues/);
      assert.equal(warning.includes("\n"), false);
      assert.ok(warning.length < 700);
    }
    assert.ok(evaluateAgyPermissionPolicy({ path: "/p".repeat(5000), readError: "missing" })!.length < 700);

    withTempDir((home) => {
      assert.match(checkAgyPermissionPolicy(home) ?? "", /settings file is missing/);
      mkdirSync(join(home, ".gemini", "antigravity-cli"), { recursive: true });
      writeFileSync(agyPermissionSettingsPath(home), satisfied);
      assert.equal(checkAgyPermissionPolicy(home), null);
      assert.equal(readFileSync(agyPermissionSettingsPath(home), "utf8"), satisfied);
    });
  });

  it("appends the AGY policy warning only to unsatisfied AGY acknowledgments", () => {
    const testApi = (subagentsModule as any).__test__;
    const ack = "Sub-agent launched.";
    const warning = "Warning: AGY permission policy not satisfied (x: missing y)";
    let calls = 0;
    const unsatisfied = () => { calls += 1; return warning; };
    assert.equal(testApi.withAgyPolicyWarning(ack, ["pi"], unsatisfied), ack);
    assert.equal(testApi.withAgyPolicyWarning(ack, ["claude"], unsatisfied), ack);
    assert.equal(calls, 0);
    assert.equal(testApi.withAgyPolicyWarning(ack, ["agy"], () => null), ack);
    assert.equal(testApi.withAgyPolicyWarning(ack, ["pi", "agy"], unsatisfied), `${ack}\n${warning}`);
    assert.equal(testApi.withAgyPolicyWarning(ack, ["agy"], () => { throw new Error("boom"); }), ack);
  });

  it("lists child cwd, generated-agent root, and additional roots for denial diagnostics", () => {
    const state = makeState("/tmp/agy-roots");
    assert.deepEqual(agyWorkspaceRoots(state), [state.cwd, state.agentRoot]);
    assert.deepEqual(
      agyWorkspaceRoots({ ...state, version: 2, additionalWorkspaceRoots: ["/parent"] }),
      [state.cwd, state.agentRoot, "/parent"],
    );
  });

  it("round-trips strict version 1 and version 2 resume state and detects workspace drift", () => {
    withTempDir((dir) => {
      const stateV1 = makeState(dir);
      mkdirSync(stateV1.cwd, { recursive: true });
      writeAgyAgent(stateV1.agentRoot, stateV1.agentName, stateV1.agentMarkdown);
      assert.equal(agyAgentDefinitionPath(stateV1.agentRoot, stateV1.agentName).endsWith("agent.md"), true);
      assert.equal(isAgyResumeState(stateV1), true);
      assert.deepEqual(agyAdditionalWorkspaceRoots(stateV1), []);
      assert.equal(validateAgyReplayState(stateV1), null);
      const stateV1File = join(dir, "state", "agy-v1.json");
      writeAgyResumeState(stateV1File, stateV1);
      assert.deepEqual(readAgyResumeState(stateV1File), stateV1);

      const parentWorkspace = resolve(join(dir, "parent-workspace"));
      mkdirSync(parentWorkspace);
      const stateV2: AgyResumeStateV2 = {
        ...stateV1,
        version: 2,
        additionalWorkspaceRoots: [parentWorkspace],
      };
      assert.equal(isAgyResumeState(stateV2), true);
      assert.deepEqual(agyAdditionalWorkspaceRoots(stateV2), [parentWorkspace]);
      assert.equal(validateAgyReplayState(stateV2), null);
      const stateV2File = join(dir, "state", "agy-v2.json");
      writeAgyResumeState(stateV2File, stateV2);
      assert.deepEqual(readAgyResumeState(stateV2File), stateV2);

      const { additionalWorkspaceRoots: _missing, ...missingRoots } = stateV2;
      assert.equal(isAgyResumeState(missingRoots), false);
      assert.equal(isAgyResumeState({ ...stateV2, additionalWorkspaceRoots: [parentWorkspace, parentWorkspace] }), false);
      assert.equal(isAgyResumeState({ ...stateV2, additionalWorkspaceRoots: [stateV2.cwd] }), false);
      assert.equal(isAgyResumeState({ ...stateV2, additionalWorkspaceRoots: [stateV2.agentRoot] }), false);
      assert.equal(isAgyResumeState({ ...stateV2, additionalWorkspaceRoots: ["relative"] }), false);
      assert.equal(isAgyResumeState({ ...stateV2, additionalWorkspaceRoots: [`${parentWorkspace}/../parent-workspace`] }), false);
      const unavailable = { ...stateV2, additionalWorkspaceRoots: [resolve(join(dir, "missing-workspace"))] };
      assert.equal(isAgyResumeState(unavailable), true);
      assert.match(validateAgyReplayState(unavailable) ?? "", /stored AGY replay state is unavailable.*missing-workspace/);

      writeFileSync(agyAgentDefinitionPath(stateV1.agentRoot, stateV1.agentName), "broadened");
      assert.match(validateAgyReplayState(stateV1) ?? "", /no longer matches/);
      assert.equal(isAgyResumeState({ ...stateV1, nativeTools: [...stateV1.nativeTools, "write_file"] }), false);
      assert.equal(isAgyResumeState({ ...stateV1, runtimeName: "other", extra: true }), false);
    });
  });
});

describe("model-chain", () => {
  it("classifies only selected terminal exhaustion wording and bounded bare 429", () => {
    for (const [message, reason] of [
      ["HTTP 429", "terminal HTTP 429"],
      ["RESOURCE_EXHAUSTED", "resource exhausted"],
      ["resource-exhausted", "resource exhausted"],
      ["Resource exhausted", "resource exhausted"],
      ["monthly quota exceeded", "quota exhausted"],
      ["usage limit reached", "usage limit reached"],
      ["subscription quota exhausted", "subscription limit reached"],
      ["billing limit reached", "billing limit reached"],
      ["project budget depleted", "budget exhausted"],
      ["insufficient credits", "credits exhausted"],
    ] as const) {
      assert.equal(classifyExhaustion(message), reason, message);
    }
    for (const message of [
      "order 1429 failed", "HTTP 4290", "temporary overload", "rate limited",
      "authentication failed", "AUTHENTICATION_ERROR after HTTP 429", "UNAUTHENTICATED: 429", "auth-error: RESOURCE_EXHAUSTED", "invalid_model: RESOURCE_EXHAUSTED", "permission-denied: 429", "cancelled",
      "quota information is available", "resource unavailable",
    ]) {
      assert.equal(classifyExhaustion(message), null, message);
    }
  });

  it("runs one injected attempt at a time, advances on exhaustion, and stops on success", async () => {
    const events: string[] = [];
    let active = 0;
    const result = await runModelChain({
      targets: [
        { harness: "agy", model: "gemini" },
        { harness: "pi", model: "cursor/gemini" },
        { harness: "pi", model: "openai/luna" },
      ],
      async attempt(index) {
        active++;
        assert.equal(active, 1);
        events.push(`start-${index}`);
        await Promise.resolve();
        active--;
        events.push(`end-${index}`);
        return index === 0
          ? { ok: false as const, value: `failure-${index}`, elapsed: 2, providerError: "RESOURCE_EXHAUSTED" }
          : { ok: true as const, value: `winner-${index}`, elapsed: 3 };
      },
    });
    assert.deepEqual(events, ["start-0", "end-0", "start-1", "end-1"]);
    assert.equal(result.ok, true);
    assert.equal(result.value, "winner-1");
    assert.deepEqual(result.attempts.map((attempt) => attempt.outcome), ["exhausted", "succeeded"]);
  });

  it("stops on unrelated failure and aggregates an all-exhausted chain", async () => {
    let calls = 0;
    const stopped = await runModelChain({
      targets: [{ harness: "agy", model: "one" }, { harness: "pi", model: "two" }],
      async attempt() {
        calls++;
        return { ok: false as const, value: "auth", elapsed: 1, providerError: "authentication failed" };
      },
    });
    assert.equal(calls, 1);
    assert.equal(stopped.ok, false);
    assert.equal(stopped.allExhausted, false);

    const exhausted = await runModelChain({
      targets: [{ harness: "agy", model: "one" }, { harness: "pi", model: "two" }],
      async attempt(index) {
        return {
          ok: false as const,
          value: index,
          elapsed: index + 1,
          providerError: index === 0 ? "HTTP 429" : "credit balance exhausted",
        };
      },
    });
    assert.equal(exhausted.ok, false);
    assert.equal(exhausted.allExhausted, true);
    assert.deepEqual(exhausted.attempts.map((attempt) => attempt.exhaustionReason), [
      "terminal HTTP 429", "credits exhausted",
    ]);
  });

  it("persists strict chain ownership without weakening native registry entries", () => {
    withTempDir((dir) => {
      const stateFile = resolve(join(dir, "chain.json"));
      const state = {
        version: 1 as const,
        harness: "chain" as const,
        profileName: "scout",
        runtimeName: "scout-run",
        currentTargetIndex: 2,
        targetCount: 3,
        status: "exhausted" as const,
        attempts: [{
          targetIndex: 1,
          targetCount: 3,
          harness: "agy" as const,
          model: "gemini",
          elapsed: 5,
          outcome: "exhausted" as const,
          exhaustionReason: "terminal HTTP 429",
        }],
      };
      assert.equal(isModelChainState(state), true);
      writeModelChainState(stateFile, state);
      assert.deepEqual(readModelChainState(stateFile), state);
      assert.equal(registerName(dir, "scout-run", { harness: "chain", stateFile }), true);
      assert.deepEqual(resolveNameInRegistry(dir, "scout-run"), { harness: "chain", stateFile });
      assert.equal(registerName(dir, "winner", { sessionFile: "/tmp/winner.jsonl", sessionId: "winner-id" }), true);
      assert.deepEqual(resolveNameInRegistry(dir, "winner"), { sessionFile: "/tmp/winner.jsonl", sessionId: "winner-id" });
      rmSync(stateFile);
      assert.deepEqual(resolveNameInRegistry(dir, "scout-run"), { harness: "chain", stateFile });
      assert.deepEqual(resolveNameInRegistry(dir, "winner"), { sessionFile: "/tmp/winner.jsonl", sessionId: "winner-id" });
      assert.equal(isModelChainState({ ...state, attempts: [{ ...state.attempts[0], exhaustionReason: "x".repeat(241) }] }), false);
      assert.equal(isModelChainState({ ...state, attempts: [{ ...state.attempts[0], model: "x".repeat(201) }] }), false);
    });
  });
});

describe("question protocol", () => {
  it("strictly round-trips requests and private multiline answers", () => {
    withTempDir((dir) => {
      const id = createQuestionId();
      const requestFile = join(dir, "session.ask");
      const request = {
        version: QUESTION_PROTOCOL_VERSION,
        id,
        name: "worker",
        agent: "implementer",
        question: "Choose one?",
      } as const;
      writeQuestionRequest(requestFile, request);
      assert.deepEqual(readQuestionRequest(requestFile), request);
      assert.deepEqual(parseQuestionRequest({ ...request, extra: true }), null);

      const encoded = encodeQuestionAnswer(id, "/slash\nline two  ");
      assert.equal(encoded.startsWith("/"), false);
      assert.deepEqual(parseQuestionAnswer(encoded), {
        private: true,
        answer: { version: QUESTION_PROTOCOL_VERSION, id, answer: "/slash\nline two  " },
      });
      assert.deepEqual(parseQuestionAnswer(`${QUESTION_ANSWER_PREFIX}{bad`), {
        private: true,
        answer: null,
      });
      assert.deepEqual(parseQuestionAnswer("ordinary"), { private: false });
    });
  });

  it("accepts only exact ID-only acknowledgment markers", () => {
    withTempDir((dir) => {
      const file = join(dir, "session.ask.ack");
      const id = createQuestionId();
      writeQuestionAcknowledgment(file, id);
      assert.equal(readQuestionAcknowledgment(file), id);
      writeFileSync(file, `${id}\nextra\n`);
      assert.equal(readQuestionAcknowledgment(file), null);
    });
  });
});

describe("subagent runtime control", () => {
  function setupCapturingExtension(
    sessionFile: string,
    options: { autoExit?: boolean; activityFile?: string; runningChildId?: string; modelChain?: boolean } = {},
  ) {
    const handlers = new Map<string, Array<(...args: any[]) => any>>();
    const tools: any[] = [];
    const api = {
      on(event: string, handler: (...args: any[]) => any) {
        if (!handlers.has(event)) handlers.set(event, []);
        handlers.get(event)!.push(handler);
      },
      registerTool(tool: any) { tools.push(tool); },
      registerCommand() {}, registerMessageRenderer() {}, registerShortcut() {},
      sendUserMessage() {}, sendMessage() {}, getAllTools() { return []; },
    } as any;
    const saved = {
      session: process.env.PI_SUBAGENT_SESSION,
      name: process.env.PI_SUBAGENT_NAME,
      agent: process.env.PI_SUBAGENT_AGENT,
      autoExit: process.env.PI_SUBAGENT_AUTO_EXIT,
      activityFile: process.env.PI_SUBAGENT_ACTIVITY_FILE,
      runningChildId: process.env.PI_SUBAGENT_ID,
      modelChain: process.env.PI_SUBAGENT_MODEL_CHAIN,
    };
    process.env.PI_SUBAGENT_SESSION = sessionFile;
    process.env.PI_SUBAGENT_NAME = "inspector-2";
    process.env.PI_SUBAGENT_AGENT = "inspector";
    process.env.PI_SUBAGENT_AUTO_EXIT = options.autoExit === false ? "0" : "1";
    if (options.activityFile) process.env.PI_SUBAGENT_ACTIVITY_FILE = options.activityFile;
    else delete process.env.PI_SUBAGENT_ACTIVITY_FILE;
    if (options.runningChildId) process.env.PI_SUBAGENT_ID = options.runningChildId;
    else delete process.env.PI_SUBAGENT_ID;
    if (options.modelChain) process.env.PI_SUBAGENT_MODEL_CHAIN = "1";
    else delete process.env.PI_SUBAGENT_MODEL_CHAIN;
    subagentRuntimeControlExtension(api);
    const emit = async (event: string, ...args: any[]) => {
      for (const handler of handlers.get(event) ?? []) {
        const result = await handler(...args);
        if (result?.action === "handled") return result;
      }
      return { action: "continue" };
    };
    const restore = () => {
      restoreEnvVar("PI_SUBAGENT_SESSION", saved.session);
      restoreEnvVar("PI_SUBAGENT_NAME", saved.name);
      restoreEnvVar("PI_SUBAGENT_AGENT", saved.agent);
      restoreEnvVar("PI_SUBAGENT_AUTO_EXIT", saved.autoExit);
      restoreEnvVar("PI_SUBAGENT_ACTIVITY_FILE", saved.activityFile);
      restoreEnvVar("PI_SUBAGENT_ID", saved.runningChildId);
      restoreEnvVar("PI_SUBAGENT_MODEL_CHAIN", saved.modelChain);
    };
    const tool = tools.find((candidate) => candidate.name === "ask_question");
    return { emit, handlers, tool, tools, restore };
  }

  describe("shouldMarkUserTookOver", () => {
    it("ignores the initial injected task before the first agent run", () => {
      assert.equal(shouldMarkUserTookOver(false), false);
    });

    it("treats later input as manual takeover", () => {
      assert.equal(shouldMarkUserTookOver(true), true);
    });
  });

  describe("shouldFinalizeOnAgentSettled", () => {
    it("finalizes after normal completion when there was no takeover", () => {
      const messages = [{ role: "assistant", stopReason: "stop" }];
      assert.equal(shouldFinalizeOnAgentSettled(false, messages), true);
    });

    it("finalizes after normal completion even when the user sent the prompt", () => {
      const messages = [{ role: "assistant", stopReason: "stop" }];
      assert.equal(shouldFinalizeOnAgentSettled(true, messages), true);
    });

    it("stays open after Escape aborts the run", () => {
      const messages = [{ role: "assistant", stopReason: "aborted" }];
      assert.equal(shouldFinalizeOnAgentSettled(false, messages), false);
    });

    it("still finalizes when the latest run ended with stopReason=error", () => {
      // Auto-exit subagents must shut down on retry-exhaustion errors so the
      // parent is woken. The error sidecar (written separately) carries the
      // failure detail; staying open would just strand the implementer.
      const messages = [{ role: "assistant", stopReason: "error", errorMessage: "529 overloaded" }];
      assert.equal(shouldFinalizeOnAgentSettled(false, messages), true);
    });
  });

  describe("findLatestAssistantError", () => {
    it("returns the error info from a stopReason=error message", () => {
      const messages = [
        { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "ok" }] },
        { role: "toolResult", content: [] },
        { role: "assistant", stopReason: "error", errorMessage: "Anthropic 529 Overloaded" },
      ];
      assert.deepEqual(findLatestAssistantError(messages), {
        errorMessage: "Anthropic 529 Overloaded",
        stopReason: "error",
      });
    });

    it("returns null when the latest assistant turn completed normally", () => {
      const messages = [
        { role: "assistant", stopReason: "error", errorMessage: "old failure" },
        { role: "user", content: [] },
        { role: "assistant", stopReason: "stop", content: [{ type: "text", text: "done" }] },
      ];
      assert.equal(findLatestAssistantError(messages), null);
    });

    it("returns null when the latest assistant turn was aborted by the user", () => {
      const messages = [{ role: "assistant", stopReason: "aborted" }];
      assert.equal(findLatestAssistantError(messages), null);
    });

    it("falls back to a placeholder when stopReason=error has no errorMessage field", () => {
      const messages = [{ role: "assistant", stopReason: "error" }];
      const info = findLatestAssistantError(messages);
      assert.ok(info);
      assert.equal(info!.stopReason, "error");
      assert.match(info!.errorMessage, /stopReason=error/);
    });

    it("returns null when messages is undefined or empty", () => {
      assert.equal(findLatestAssistantError(undefined), null);
      assert.equal(findLatestAssistantError([]), null);
    });
  });

  describe("runningChildrenCount", () => {
    const KEY = Symbol.for("pi-subagents/running-children-count");
    function withGlobal(value: unknown, run: () => void) {
      const prev = (globalThis as any)[KEY];
      (globalThis as any)[KEY] = value;
      try {
        run();
      } finally {
        (globalThis as any)[KEY] = prev;
      }
    }

    it("returns 0 when the spawning tools aren't loaded (no global)", () => {
      withGlobal(undefined, () => {
        assert.equal(runningChildrenCount(), 0);
      });
    });

    it("reflects the live child count published by index.ts", () => {
      withGlobal(() => 3, () => {
        assert.equal(runningChildrenCount(), 3);
      });
    });

    it("treats zero/negative/non-number/throwing getters as 0", () => {
      withGlobal(() => 0, () => assert.equal(runningChildrenCount(), 0));
      withGlobal(() => -1, () => assert.equal(runningChildrenCount(), 0));
      withGlobal(() => "two", () => assert.equal(runningChildrenCount(), 0));
      withGlobal(() => { throw new Error("boom"); }, () => assert.equal(runningChildrenCount(), 0));
    });
  });

  describe("settled auto-exit lifecycle", () => {
    const normalMessages = [{ role: "assistant", stopReason: "stop" }];
    const settledContext = (pending: () => boolean, shutdown: () => void) => ({
      hasPendingMessages: pending,
      shutdown,
    });

    it("replaces a transient error with a successful retry before finalizing", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const activityFile = join(dir, "activity.json");
      const childId = "retry-child";
      const { emit, restore } = setupCapturingExtension(sessionFile, { activityFile, runningChildId: childId });
      let shutdowns = 0;
      const ctx = settledContext(() => false, () => { shutdowns += 1; });
      try {
        await emit("agent_start", { type: "agent_start" }, ctx);
        await emit("agent_end", {
          type: "agent_end",
          messages: [{ role: "assistant", stopReason: "error", errorMessage: "temporary 529" }],
        }, ctx);

        assert.equal(existsSync(`${sessionFile}.exit`), false);
        assert.equal(shutdowns, 0);
        let activity = readSubagentActivityFile(activityFile, childId);
        assert.ok(activity.ok);
        assert.equal(activity.activity.phase, "waiting");
        assert.equal(activity.activity.latestEvent, "agent_end");

        await emit("agent_start", { type: "agent_start" }, ctx);
        activity = readSubagentActivityFile(activityFile, childId);
        assert.ok(activity.ok);
        assert.equal(activity.activity.phase, "active");
        assert.equal(activity.activity.latestEvent, "agent_start");

        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);

        assert.equal(existsSync(`${sessionFile}.exit`), false);
        assert.equal(shutdowns, 1);
        activity = readSubagentActivityFile(activityFile, childId);
        assert.ok(activity.ok);
        assert.equal(activity.activity.phase, "done");
        assert.equal(activity.activity.latestEvent, "agent_settled");

        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 1, "duplicate settlement must not finalize twice");
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("writes the latest exhausted error only after settlement", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const activityFile = join(dir, "activity.json");
      const childId = "error-child";
      const { emit, restore } = setupCapturingExtension(sessionFile, { activityFile, runningChildId: childId });
      let shutdowns = 0;
      const ctx = settledContext(() => false, () => { shutdowns += 1; });
      try {
        await emit("agent_end", {
          type: "agent_end",
          messages: [{ role: "assistant", stopReason: "error", errorMessage: "final 529" }],
        }, ctx);
        assert.equal(existsSync(`${sessionFile}.exit`), false);
        assert.equal(shutdowns, 0);

        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.deepEqual(JSON.parse(readFileSync(`${sessionFile}.exit`, "utf8")), {
          type: "error",
          errorMessage: "final 529",
          stopReason: "error",
        });
        assert.equal(shutdowns, 1);
        const activity = readSubagentActivityFile(activityFile, childId);
        assert.ok(activity.ok);
        assert.equal(activity.activity.phase, "done");
        assert.equal(activity.activity.latestEvent, "agent_settled");
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("leaves an aborted final run waiting without completion artifacts", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const activityFile = join(dir, "activity.json");
      const childId = "abort-child";
      const { emit, restore } = setupCapturingExtension(sessionFile, { activityFile, runningChildId: childId });
      let shutdowns = 0;
      const ctx = settledContext(() => false, () => { shutdowns += 1; });
      try {
        await emit("agent_end", {
          type: "agent_end",
          messages: [{ role: "assistant", stopReason: "aborted" }],
        }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);

        assert.equal(existsSync(`${sessionFile}.exit`), false);
        assert.equal(shutdowns, 0);
        const activity = readSubagentActivityFile(activityFile, childId);
        assert.ok(activity.ok);
        assert.equal(activity.activity.phase, "waiting");
        assert.equal(activity.activity.latestEvent, "agent_end");
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("rechecks Pi-owned pending messages at each settlement", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const { emit, restore } = setupCapturingExtension(sessionFile);
      let pendingMessages = true;
      let shutdowns = 0;
      const ctx = settledContext(() => pendingMessages, () => { shutdowns += 1; });
      try {
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 0);

        pendingMessages = false;
        await emit("agent_start", { type: "agent_start" }, ctx);
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 1);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("rechecks running nested children at each settlement", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const key = Symbol.for("pi-subagents/running-children-count");
      const previous = (globalThis as any)[key];
      let runningChildren = 1;
      (globalThis as any)[key] = () => runningChildren;
      const { emit, restore } = setupCapturingExtension(sessionFile);
      let shutdowns = 0;
      const ctx = settledContext(() => false, () => { shutdowns += 1; });
      try {
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 0);

        runningChildren = 0;
        await emit("agent_start", { type: "agent_start" }, ctx);
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 1);
      } finally {
        (globalThis as any)[key] = previous;
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("rechecks a pending parent question at each settlement", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const { emit, tool, restore } = setupCapturingExtension(sessionFile);
      let shutdowns = 0;
      const ctx = settledContext(() => false, () => { shutdowns += 1; });
      try {
        const answerPromise = tool.execute("question-1", { question: "continue?" }, undefined, undefined, ctx);
        await Promise.resolve();
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 0);

        const request = readQuestionRequest(questionRequestPath(sessionFile));
        assert.ok(request);
        await emit("input", {
          type: "input",
          text: encodeQuestionAnswer(request.id, "yes"),
        });
        await answerPromise;
        await emit("agent_start", { type: "agent_start" }, ctx);
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 1);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("keeps non-auto-exit profiles waiting after settlement", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "session.jsonl");
      const { emit, restore } = setupCapturingExtension(sessionFile, { autoExit: false });
      let shutdowns = 0;
      const ctx = settledContext(() => false, () => { shutdowns += 1; });
      try {
        await emit("agent_end", { type: "agent_end", messages: normalMessages }, ctx);
        await emit("agent_settled", { type: "agent_settled" }, ctx);
        assert.equal(shutdowns, 0);
        assert.equal(existsSync(`${sessionFile}.exit`), false);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  describe("profile capability activation", () => {
    const availableTools = [
      { name: "read", sourceInfo: { source: "builtin" } },
      { name: "bash", sourceInfo: { source: "builtin" } },
      { name: "ask_question", sourceInfo: { source: "local" } },
      { name: "web_search", sourceInfo: { source: "package" } },
      { name: "write", sourceInfo: { source: "package" } },
    ];

    it("activates selected built-ins plus every startup extension tool", () => {
      assert.deepEqual(resolveProfileActiveTools("read", availableTools), [
        "read",
        "ask_question",
        "web_search",
        "write",
      ]);
    });

    it("keeps extension overrides active when the matching built-in is omitted", () => {
      const active = resolveProfileActiveTools("", availableTools);
      assert.ok(active);
      assert.equal(active.includes("write"), true);
      assert.equal(active.includes("read"), false);
      assert.equal(active.includes("bash"), false);
    });

    it("keeps required MCP support active without blanket-activating MCP-owned tools", () => {
      const mcpControlPath = fileURLToPath(
        new URL("../pi-extension/subagents/subagent-mcp-control.ts", import.meta.url),
      );
      const tools = [
        ...availableTools,
        { name: "codemode", sourceInfo: { source: "builtin" } },
        { name: "tool_search", sourceInfo: { source: "builtin" } },
        { name: "mcp__selected__direct", sourceInfo: { source: "local", path: mcpControlPath } },
        { name: "mcp__selected__hidden", sourceInfo: { source: "local", path: mcpControlPath } },
      ];
      assert.deepEqual(
        resolveProfileActiveTools("", tools, "codemode,tool-search"),
        ["codemode", "tool_search", "ask_question", "web_search", "write"],
      );
      assert.deepEqual(
        resolveProfileActiveTools("", tools, "", ["mcp__selected__direct", "tool_search"]),
        ["mcp__selected__direct", "tool_search", "ask_question", "web_search", "write"],
        "Pi-native direct/support activation must survive the trailing checkpoint",
      );
    });

    it("fails malformed private built-in input closed without disabling extension tools", () => {
      assert.deepEqual(resolveProfileActiveTools("read,unknown", availableTools), [
        "ask_question",
        "web_search",
        "write",
      ]);
      assert.deepEqual(resolveProfileActiveTools("read,read", availableTools), [
        "ask_question",
        "web_search",
        "write",
      ]);
      assert.equal(resolveProfileActiveTools(undefined, availableTools), null);
    });

    it("preserves Pi dynamic activation and activates later built-in overrides", async () => {
      const dir = createTestDir();
      const savedBuiltinTools = process.env[SUBAGENT_BUILTIN_TOOLS_ENV];
      process.env[SUBAGENT_BUILTIN_TOOLS_ENV] = "";
      let firstProfileApi: any;
      let registerDynamicRead = false;
      const makeTool = (name: string, label: string) => ({
        name,
        label,
        description: label,
        parameters: Type.Object({}),
        async execute() {
          return { content: [{ type: "text", text: label }], details: {} };
        },
      });
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd: dir,
        agentDir: dir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        noContextFiles: true,
        extensionFactories: [
          { name: "runtime-control", factory: subagentRuntimeControlExtension },
          {
            name: "profile-first",
            factory(pi) {
              firstProfileApi = pi;
              pi.registerTool(makeTool("duplicate_custom", "first duplicate"));
              pi.registerTool(makeTool("write", "startup write override"));
              pi.on("session_start", () => {
                pi.registerTool(makeTool("session_dynamic", "session dynamic"));
                pi.registerTool(makeTool("ls", "session ls override"));
              });
              pi.on("before_agent_start", () => {
                if (!registerDynamicRead) return;
                registerDynamicRead = false;
                pi.registerTool(makeTool("read", "dynamic read override"));
              });
            },
          },
          {
            name: "profile-second",
            factory(pi) {
              pi.registerTool(makeTool("duplicate_custom", "second duplicate"));
              pi.registerTool(makeTool("ask_question", "profile collision"));
            },
          },
          { name: "capability-activation", factory: capabilityActivationExtension },
        ],
      });
      let session: Awaited<ReturnType<typeof createAgentSession>>["session"] | undefined;

      try {
        await resourceLoader.reload();
        const created = await createAgentSession({
          cwd: dir,
          agentDir: dir,
          noTools: "builtin",
          resourceLoader,
          settingsManager,
          sessionManager: PiSessionManager.inMemory(dir),
        });
        session = created.session;
        await session.bindExtensions({});

        assert.deepEqual(
          created.extensionsResult.extensions.map((extension: any) => extension.path),
          [
            "<inline:runtime-control>",
            "<inline:profile-first>",
            "<inline:profile-second>",
            "<inline:capability-activation>",
          ],
        );
        const activationControl = created.extensionsResult.extensions.at(-1) as any;
        assert.equal(activationControl.tools.size, 0, "the trailing control must register no tools");
        assert.equal(session.getToolDefinition("duplicate_custom")?.label, "first duplicate");
        assert.equal(session.getToolDefinition("ask_question")?.label, "ask_question");
        assert.equal(session.getToolDefinition("write")?.label, "startup write override");
        assert.equal(session.getToolDefinition("ls")?.label, "session ls override");
        assert.deepEqual(
          new Set(session.getActiveToolNames()),
          new Set(["ask_question", "duplicate_custom", "write", "session_dynamic", "ls"]),
        );

        firstProfileApi.registerTool(makeTool("later_custom", "later custom"));
        assert.equal(session.getActiveToolNames().includes("later_custom"), true);

        registerDynamicRead = true;
        assert.equal(session.getActiveToolNames().includes("read"), false);
        await (session as any)._extensionRunner.emitBeforeAgentStart(
          "test prompt",
          [],
          "test system prompt",
          { cwd: dir },
        );
        assert.equal(session.getToolDefinition("read")?.label, "dynamic read override");
        assert.equal(
          session.getActiveToolNames().includes("read"),
          true,
          "the trailing activation handler must enable a same-event profile override",
        );

        session.setActiveToolsByName(
          session.getActiveToolNames().filter((name) => name !== "later_custom"),
        );
        await (session as any)._extensionRunner.emit({
          type: "turn_start",
          turnIndex: 2,
          timestamp: Date.now(),
        });
        assert.equal(
          session.getActiveToolNames().includes("later_custom"),
          false,
          "an observed extension tool that is explicitly deactivated must stay inactive",
        );
      } finally {
        session?.dispose();
        restoreEnvVar(SUBAGENT_BUILTIN_TOOLS_ENV, savedBuiltinTools);
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("does not let a version-1 replay inherit version-2 MCP support activation", () => {
      const savedBuiltinTools = process.env[SUBAGENT_BUILTIN_TOOLS_ENV];
      const savedCapabilityVersion = process.env[SUBAGENT_CAPABILITY_VERSION_ENV];
      const savedSupportTools = process.env[SUBAGENT_MCP_SUPPORT_TOOLS_ENV];
      process.env[SUBAGENT_BUILTIN_TOOLS_ENV] = "";
      process.env[SUBAGENT_CAPABILITY_VERSION_ENV] = "1";
      process.env[SUBAGENT_MCP_SUPPORT_TOOLS_ENV] = "codemode,tool-search";
      const handlers = new Map<string, Array<(...args: any[]) => void>>();
      let activeTools: string[] = [];
      const api = {
        on(event: string, handler: (...args: any[]) => void) {
          if (!handlers.has(event)) handlers.set(event, []);
          handlers.get(event)!.push(handler);
        },
        getAllTools() {
          return [
            ...availableTools,
            { name: "codemode", sourceInfo: { source: "builtin" } },
            { name: "tool_search", sourceInfo: { source: "builtin" } },
          ];
        },
        getActiveTools() { return [...activeTools]; },
        setActiveTools(names: string[]) { activeTools = [...names]; },
      } as any;

      try {
        capabilityActivationExtension(api);
        for (const handler of handlers.get("session_start") ?? []) {
          handler({ type: "session_start", reason: "startup" }, {});
        }
        assert.deepEqual(activeTools, ["ask_question", "web_search", "write"]);
      } finally {
        restoreEnvVar(SUBAGENT_BUILTIN_TOOLS_ENV, savedBuiltinTools);
        restoreEnvVar(SUBAGENT_CAPABILITY_VERSION_ENV, savedCapabilityVersion);
        restoreEnvVar(SUBAGENT_MCP_SUPPORT_TOOLS_ENV, savedSupportTools);
      }
    });

    it("applies the profile activation during session_start", () => {
      const savedBuiltinTools = process.env[SUBAGENT_BUILTIN_TOOLS_ENV];
      process.env[SUBAGENT_BUILTIN_TOOLS_ENV] = "read";
      const handlers = new Map<string, Array<(...args: any[]) => void>>();
      const activeCalls: string[][] = [];
      let activeTools: string[] = [];
      const api = {
        on(event: string, handler: (...args: any[]) => void) {
          if (!handlers.has(event)) handlers.set(event, []);
          handlers.get(event)!.push(handler);
        },
        registerTool() {}, registerCommand() {}, registerMessageRenderer() {}, registerShortcut() {},
        sendUserMessage() {}, sendMessage() {},
        getAllTools() { return availableTools; },
        getActiveTools() { return [...activeTools]; },
        setActiveTools(names: string[]) {
          activeTools = [...names];
          activeCalls.push([...names]);
        },
      } as any;

      try {
        capabilityActivationExtension(api);
        for (const handler of handlers.get("session_start") ?? []) {
          handler(
            { type: "session_start", reason: "startup" },
            { ui: { setWidget() {} } },
          );
        }
        assert.deepEqual(activeCalls, [["read", "ask_question", "web_search", "write"]]);
      } finally {
        restoreEnvVar(SUBAGENT_BUILTIN_TOOLS_ENV, savedBuiltinTools);
      }
    });
  });

  describe("ask_question tool", () => {
    it("registers ask_question without the retired ping tool", () => {
      const dir = createTestDir();
      const { tool, tools, restore } = setupCapturingExtension(join(dir, "s.jsonl"));
      try {
        const names = tools.map((candidate) => candidate.name);
        assert.ok(names.includes("ask_question"));
        assert.ok(!names.includes(["caller", "ping"].join("_")));
        assert.deepEqual(Object.keys(tool.parameters.properties), ["question"]);
        assert.match(tool.description, /orchestrator/i);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("does not register ask_question for autonomous model-chain attempts", () => {
      const dir = createTestDir();
      const { tool, tools, restore } = setupCapturingExtension(join(dir, "s.jsonl"), { modelChain: true });
      try {
        assert.equal(tool, undefined);
        assert.equal(tools.some((candidate) => candidate.name === "ask_question"), false);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("keeps the tool pending until the exact private answer is handled", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "s.jsonl");
      const { emit, tool, restore } = setupCapturingExtension(sessionFile);
      try {
        let settled = false;
        const resultPromise = tool.execute(
          "call-1",
          { question: "Which API base URL?" },
          undefined,
          undefined,
          { shutdown() {} },
        ).then((result: any) => {
          settled = true;
          return result;
        });

        await Promise.resolve();
        assert.equal(settled, false, "ask_question must remain pending before an answer");
        const request = readQuestionRequest(questionRequestPath(sessionFile));
        assert.ok(request);
        assert.equal(request.question, "Which API base URL?");
        assert.equal(request.name, "inspector-2");
        assert.equal(request.agent, "inspector");

        const mismatch = await emit("input", {
          type: "input",
          text: encodeQuestionAnswer(createQuestionId(), "wrong"),
        });
        assert.deepEqual(mismatch, { action: "handled" });
        assert.equal(settled, false, "a mismatched ID must not resolve the question");

        const handled = await emit("input", {
          type: "input",
          text: encodeQuestionAnswer(request.id, "/keep\nexact spacing  "),
        });
        assert.deepEqual(handled, { action: "handled" });
        const result = await resultPromise;
        assert.equal(result.terminate, undefined);
        assert.equal(result.details.answer, "/keep\nexact spacing  ");
        assert.match(result.content[0].text, /orchestrator replied/i);
        assert.equal(readQuestionAcknowledgment(questionAcknowledgmentPath(sessionFile)), request.id);
        assert.equal(existsSync(questionRequestPath(sessionFile)), false);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("contains malformed private input and leaves ordinary input unchanged", async () => {
      const dir = createTestDir();
      const { emit, restore } = setupCapturingExtension(join(dir, "s.jsonl"));
      try {
        assert.deepEqual(
          await emit("input", { type: "input", text: `${QUESTION_ANSWER_PREFIX}{bad` }),
          { action: "handled" },
        );
        assert.deepEqual(
          await emit("input", { type: "input", text: "ordinary follow-up" }),
          { action: "continue" },
        );
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("guides the child to combine open questions into one numbered call", () => {
      const dir = createTestDir();
      const { tool, restore } = setupCapturingExtension(join(dir, "s.jsonl"));
      try {
        const guidance = [
          tool.description,
          tool.promptSnippet,
          ...tool.promptGuidelines,
          tool.parameters.properties.question.description,
        ].join("\n");
        assert.match(tool.description, /combine every question .* into one call/);
        assert.match(tool.promptGuidelines.join("\n"), /combine them into one ask_question call/);
        assert.match(guidance, /Q1, Q2/);
        assert.match(guidance, /depends on/);
        assert.doesNotMatch(guidance, /exactly one question|separate (ask_question )?calls|single freeform/i);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("rejects a second question while one is pending", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "s.jsonl");
      const { emit, tool, restore } = setupCapturingExtension(sessionFile);
      try {
        const first = tool.execute("c1", { question: "first?" }, undefined, undefined, {});
        await assert.rejects(
          tool.execute("c2", { question: "second?" }, undefined, undefined, {}),
          /only one ask_question can be pending; combine your questions into one call/,
        );
        const request = readQuestionRequest(questionRequestPath(sessionFile));
        assert.ok(request);
        await emit("input", { type: "input", text: encodeQuestionAnswer(request.id, "done") });
        await first;
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("aborts promptly and removes only matching rendezvous artifacts", async () => {
      const dir = createTestDir();
      const sessionFile = join(dir, "s.jsonl");
      const { tool, restore } = setupCapturingExtension(sessionFile);
      const controller = new AbortController();
      try {
        const resultPromise = tool.execute(
          "c1",
          { question: "still needed?" },
          controller.signal,
          undefined,
          {},
        );
        const request = readQuestionRequest(questionRequestPath(sessionFile));
        assert.ok(request);
        writeQuestionAcknowledgment(questionAcknowledgmentPath(sessionFile), request.id);
        controller.abort();
        await assert.rejects(resultPromise, (error: any) => error?.name === "AbortError");
        assert.equal(existsSync(questionRequestPath(sessionFile)), false);
        assert.equal(existsSync(questionAcknowledgmentPath(sessionFile)), false);
      } finally {
        restore();
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

});

describe("tmux text submission and exit polling", () => {
  it("loads live text from stdin, bracket-pastes it, deletes the buffer, then submits Enter", () => {
    const calls: Array<{ args: string[]; options?: { input?: string } }> = [];
    const runner = (args: string[], options?: { input?: string }) => {
      calls.push({ args, options });
      return "";
    };
    const payload = "large π payload\nsecond line";

    submitText("%42", payload, runner);

    assert.equal(calls.length, 3);
    assert.deepEqual(calls[0].args.slice(0, 3), ["load-buffer", "-b", calls[0].args[2]]);
    assert.equal(calls[0].args.at(-1), "-");
    assert.equal(calls[0].options?.input, payload);
    const bufferName = calls[0].args[2];
    assert.ok(bufferName.startsWith(`pi-subagent-${process.pid}-`));
    assert.deepEqual(calls[1].args, ["paste-buffer", "-p", "-d", "-b", bufferName, "-t", "%42"]);
    assert.deepEqual(calls[2].args, ["send-keys", "-t", "%42", "Enter"]);
    assert.equal(calls.some((call) => call.args[0] === "delete-buffer"), false);
  });

  it("uses collision-resistant buffer names and cleans up before propagating load or paste failures", () => {
    const names: string[] = [];
    for (let run = 0; run < 2; run++) {
      const failureCalls: string[][] = [];
      assert.throws(() => submitText("%7", "secret", (args) => {
        failureCalls.push(args);
        if (args[0] === "load-buffer") names.push(args[2]);
        if (args[0] === (run === 0 ? "load-buffer" : "paste-buffer")) throw new Error("tmux failed");
        return "";
      }), /tmux failed/);
      assert.deepEqual(failureCalls.at(-1)?.slice(0, 2), ["delete-buffer", "-b"]);
    }
    assert.equal(new Set(names).size, 2);

    const calls: string[][] = [];
    assert.throws(() => submitText("%7", "secret", (args) => {
      calls.push(args);
      if (args[0] === "paste-buffer") throw new Error("paste failed");
      return "";
    }), /paste failed/);
    assert.equal(calls.some((args) => args[0] === "send-keys"), false);
    assert.deepEqual(calls.at(-1)?.slice(0, 2), ["delete-buffer", "-b"]);
  });

  it("keeps payload text out of argv and does not retain a buffer when Enter fails", () => {
    const calls: Array<{ args: string[]; input?: string }> = [];
    const payload = "sensitive π text";
    assert.throws(() => submitText("%7", payload, (args, options) => {
      calls.push({ args, input: options?.input });
      if (args[0] === "send-keys") throw new Error("enter failed");
      return "";
    }), /enter failed/);

    assert.equal(calls.flatMap((call) => call.args).includes(payload), false);
    assert.equal(calls[0].input, payload);
    assert.equal(calls.some((call) => call.args[0] === "delete-buffer"), false);
    assert.deepEqual(calls.map((call) => call.args[0]), ["load-buffer", "paste-buffer", "send-keys"]);
  });

  it("keeps polling after a transient capture/probe failure", async () => {
    let reads = 0;
    const result = await pollForExit("%9", new AbortController().signal, {
      interval: 1,
      async readSurface() {
        reads += 1;
        if (reads === 1) throw new Error("transient capture failure");
        return "__SUBAGENT_DONE_0__";
      },
      async probeSurface() { return null; },
    });
    assert.equal(reads, 2);
    assert.deepEqual(result, { reason: "sentinel", exitCode: 0 });
  });

  it("converges with an interrupted result when the pane is confirmed missing", async () => {
    const result = await pollForExit("%404", new AbortController().signal, {
      interval: 1,
      async readSurface() { throw new Error("capture failed"); },
      async probeSurface() { return false; },
    });
    assert.equal(result.reason, "interrupted");
    assert.equal(result.exitCode, 1);
    assert.match(result.errorMessage ?? "", /no longer exists/);
  });

  it("finishes from the completion file without reading the screen and removes it", async () => {
    const dir = createTestDir();
    try {
      const doneFile = join(dir, "subagent-done", "id.code");
      mkdirSync(dirname(doneFile), { recursive: true });
      writeFileSync(doneFile, "3\n");
      let reads = 0;
      const result = await pollForExit("%9", new AbortController().signal, {
        interval: 1,
        doneFile,
        async readSurface() { reads += 1; return ""; },
        async probeSurface() { return true; },
      });
      assert.deepEqual(result, { reason: "sentinel", exitCode: 3 });
      assert.equal(reads, 0);
      assert.equal(existsSync(doneFile), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("prefers the .exit error sidecar over a completion file in the same tick", async () => {
    const dir = createTestDir();
    try {
      const sessionFile = join(dir, "child.jsonl");
      const doneFile = join(dir, "id.code");
      writeFileSync(`${sessionFile}.exit`, JSON.stringify({ type: "error", errorMessage: "overloaded" }));
      writeFileSync(doneFile, "0\n");
      const result = await pollForExit("%9", new AbortController().signal, {
        interval: 1,
        sessionFile,
        doneFile,
        async readSurface() { return ""; },
      });
      assert.deepEqual(result, { reason: "error", exitCode: 1, errorMessage: "overloaded" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("reports exit code 1 for unparsable completion file content", () => {
    const dir = createTestDir();
    try {
      const doneFile = join(dir, "id.code");
      writeFileSync(doneFile, "garbage");
      assert.equal(__pollForExitTest__.consumeDoneFile(doneFile), 1);
      assert.equal(existsSync(doneFile), false);
      assert.equal(__pollForExitTest__.consumeDoneFile(doneFile), null);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("builds a completion suffix that records the exit code atomically before the sentinel", () => {
    const suffix = completionSuffix("/tmp/done dir/id.code");
    assert.equal(
      suffix,
      "; subagent_exit=$?; printf '%s\\n' \"$subagent_exit\" > '/tmp/done dir/id.code.tmp' && " +
        "mv -f '/tmp/done dir/id.code.tmp' '/tmp/done dir/id.code'; echo '__SUBAGENT_DONE_'$subagent_exit'__'",
    );
  });

  it("records the real exit code when run by bash", () => {
    const dir = createTestDir();
    try {
      const doneFile = join(dir, "id.code");
      const output = execFileSync("bash", ["-c", `(exit 7)${completionSuffix(doneFile)}`], { encoding: "utf8" });
      assert.equal(output.trim(), "__SUBAGENT_DONE_7__");
      assert.equal(readFileSync(doneFile, "utf8"), "7\n");
      assert.equal(existsSync(`${doneFile}.tmp`), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("tmux.ts interpretExitSidecar", () => {
  const { interpretExitSidecar } = __pollForExitTest__;

  it("no longer decodes ping payloads (ask_question keeps the session open instead)", () => {
    // ask_question writes a `.ask` signal, not a `.exit` ping sidecar, so an
    // unknown `type: "ping"` payload now falls through to a clean done.
    assert.deepEqual(
      interpretExitSidecar({ type: "ping", name: "Implementer", message: "need help" }),
      { reason: "done", exitCode: 0 },
    );
  });

  it("decodes done payloads", () => {
    assert.deepEqual(interpretExitSidecar({ type: "done" }), {
      reason: "done",
      exitCode: 0,
    });
  });

  it("decodes error payloads and propagates the message with a non-zero exit code", () => {
    assert.deepEqual(
      interpretExitSidecar({
        type: "error",
        errorMessage: "Anthropic 529 Overloaded after 3 retries",
        stopReason: "error",
      }),
      {
        reason: "error",
        exitCode: 1,
        errorMessage: "Anthropic 529 Overloaded after 3 retries",
      },
    );
  });

  it("falls back to a placeholder when error payload has no errorMessage", () => {
    const result = interpretExitSidecar({ type: "error" });
    assert.equal(result.reason, "error");
    assert.equal(result.exitCode, 1);
    assert.match(result.errorMessage ?? "", /no errorMessage/);
  });

  it("treats unknown payload shapes as done", () => {
    assert.deepEqual(interpretExitSidecar({}), { reason: "done", exitCode: 0 });
    assert.deepEqual(interpretExitSidecar(null), { reason: "done", exitCode: 0 });
  });
});
describe("commands", () => {
  it("/subagent emits a spawn tool call for a known agent", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(projectAgentsDir, "inspector", "name: inspector\nbuiltin-tools: [read]");
      const { api, registeredCommands, sentUserMessages } = createMockExtensionApi();

      (subagentsModule as any).default(api);

      const subagent = registeredCommands.find((command) => command.name === "subagent");
      assert.ok(subagent, "expected /subagent to be registered");

      await subagent.handler("inspector map the auth code", createMockContext(projectDir, true));

      assert.equal(sentUserMessages.length, 1);
      assert.match(sentUserMessages[0], /agent: "inspector"/);
      assert.doesNotMatch(sentUserMessages[0], /name:/);
      assert.match(sentUserMessages[0], /map the auth code/);
    });
  });

  it("does not register the removed /iterate or /plan commands", () => {
    const { api, registeredCommands } = createMockExtensionApi();
    (subagentsModule as any).default(api);
    assert.equal(registeredCommands.find((c) => c.name === "iterate"), undefined);
    assert.equal(registeredCommands.find((c) => c.name === "plan"), undefined);
  });
});

describe("tool registration", () => {
  it("always resumes subagents as autonomous (auto-exit, non-interactive tracking)", () => {
    const testApi = (subagentsModule as any).__test__;

    assert.deepEqual(testApi.resolveResumeLaunchBehavior(), {
      autoExit: true,
      interactive: false,
    });
  });


  it("rejects a top-level spawn with no agent and no fork", async () => {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);
    const subagentTool = registeredTools.find((tool) => tool.name === "subagent");
    assert.ok(subagentTool, "expected subagent tool to be registered");

    const result = await subagentTool.execute(
      "call-1",
      { name: "x", task: "do it" },
      undefined,
      undefined,
      createMockContext(),
    );
    assert.equal(result.details?.error, "agent required");
    assert.match(result.content[0].text, /specify which agent/i);
  });

  it("rejects a top-level spawn naming an unknown agent", async () => {
    await withIsolatedAgentEnv(async ({ projectDir }) => {
      const { api, registeredTools } = createMockExtensionApi();
      (subagentsModule as any).default(api);
      const subagentTool = registeredTools.find((tool) => tool.name === "subagent");
      assert.ok(subagentTool, "expected subagent tool to be registered");

      const result = await subagentTool.execute(
        "call-1",
        { name: "x", task: "do it", agent: "wizard" },
        undefined,
        undefined,
        createMockContext(projectDir, true),
      );
      assert.equal(result.details?.error, "unknown agent");
      assert.match(result.content[0].text, /not a valid known agent/i);
      assert.match(result.content[0].text, /global\/agents/);
      assert.match(result.content[0].text, /project\/\.pi\/agents/);
    });
  });

  it("exposes a debloated schema: agent+task required, name/model/cwd optional, no override knobs", () => {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);

    const subagentTool = registeredTools.find((tool) => tool.name === "subagent");
    assert.ok(subagentTool, "expected subagent tool to be registered");

    const props = subagentTool.parameters.properties;
    assert.deepEqual(
      Object.keys(props).sort(),
      ["agent", "cwd", "host", "model", "name", "profileFrom", "task", "workspace"],
      "only profile, task, runtime identity and routing selectors should remain",
    );
    assert.deepEqual(
      [...(subagentTool.parameters.required ?? [])].sort(),
      ["agent", "task"],
      "agent and task must be required",
    );
    // `name` is optional and addresses the runtime session; `agent` selects the profile.
    assert.match(props.name.description, /display and addressing/i);
    assert.match(props.name.description, /does not select the profile/i);
    // The removed override knobs must be gone.
    for (const gone of ["tools", "skills", "systemPrompt", "fork", "interactive", "resumeSessionId"]) {
      assert.equal(props[gone], undefined, `expected ${gone} param to be removed`);
    }
  });

  it("renders partial subagent tool-call args without throwing", () => {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);

    const subagentTool = registeredTools.find((tool) => tool.name === "subagent");
    assert.ok(subagentTool, "expected subagent tool to be registered");

    const theme = {
      fg(_color: string, text: string) {
        return text;
      },
      bold(text: string) {
        return text;
      },
    };
    const rendered = subagentTool.renderCall({}, theme);
    const output = rendered.render(80).join("\n");

    assert.match(output, /\(unnamed\)/);
  });

  it("registers subagent_message with name + message both required (name-only addressing)", () => {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);

    const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
    assert.ok(messageTool, "expected subagent_message tool to be registered");

    const props = messageTool.parameters.properties;
    assert.deepEqual(
      Object.keys(props).sort(),
      ["message", "name"],
      "only name/message should remain (sessionId dropped)",
    );
    assert.equal(props.message.type, "string");
    assert.equal(props.name.type, "string");
    assert.deepEqual(
      messageTool.parameters.required?.slice().sort(),
      ["message", "name"],
      "name and message should both be required",
    );
    assert.equal(props.sessionId, undefined, "sessionId should be removed");
    assert.equal(props.autoExit, undefined, "autoExit knob should be removed");
  });

  it("no longer registers subagent_interrupt or subagent_resume", () => {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);
    const names = registeredTools.map((tool) => tool.name);
    assert.equal(names.includes("subagent_interrupt"), false);
    assert.equal(names.includes("subagent_resume"), false);
  });
});

describe("subagent activity snapshots", () => {
  function validActivity(overrides: Record<string, unknown> = {}) {
    return {
      version: 1,
      runningChildId: "child-1",
      createdAt: 1_000,
      updatedAt: 1_000,
      sequence: 1,
      latestEvent: "session_start",
      phase: "starting",
      agentActive: false,
      turnActive: false,
      providerActive: false,
      toolActive: false,
      ...overrides,
    };
  }

  it("writes and validates activity files by running child id", () => {
    withTempDir((dir) => {
      const activityFile = getSubagentActivityFile(dir, "child-1");
      const recorder = createSubagentActivityRecorder({
        runningChildId: "child-1",
        activityFile,
        now: () => 1_000,
      });

      recorder.sessionStart();
      recorder.toolExecutionStart("tool-1", "bash");

      const read = readSubagentActivityFile(activityFile, "child-1");
      assert.ok(read.ok);
      assert.equal(read.activity.phase, "active");
      assert.equal(read.activity.activeScope, "tool");
      assert.equal(read.activity.toolName, "bash");

      assert.deepEqual(readSubagentActivityFile(activityFile, "other-child"), {
        ok: false,
        reason: "wrong-id",
      });
    });
  });

  it("records waiting and final done states", () => {
    withTempDir((dir) => {
      let currentNow = 2_000;
      const activityFile = getSubagentActivityFile(dir, "child-2");
      const recorder = createSubagentActivityRecorder({
        runningChildId: "child-2",
        activityFile,
        now: () => currentNow,
      });

      recorder.sessionStart();
      currentNow = 3_000;
      recorder.agentEndWaiting();
      let read = readSubagentActivityFile(activityFile, "child-2");
      assert.ok(read.ok);
      assert.equal(read.activity.phase, "waiting");
      assert.equal(read.activity.waitingSince, 3_000);

      currentNow = 4_000;
      recorder.agentSettledDone();
      read = readSubagentActivityFile(activityFile, "child-2");
      assert.ok(read.ok);
      assert.equal(read.activity.phase, "done");
      assert.equal(read.activity.latestEvent, "agent_settled");
      assert.equal(read.activity.agentActive, false);
    });
  });

  it("rejects malformed activity fields used by classification and rendering", () => {
    withTempDir((dir) => {
      mkdirSync(join(dir, "subagent-activity"), { recursive: true });
      const cases = [
        { activeSince: "bad" },
        { waitingSince: "bad" },
        { activeScope: "database" },
        { latestEvent: "unknown" },
        { runningChildId: 42 },
        { toolActive: "yes" },
      ];

      for (const [index, overrides] of cases.entries()) {
        const activityFile = getSubagentActivityFile(dir, `child-${index}`);
        const activity = validActivity({ runningChildId: `child-${index}`, ...overrides });
        writeFileSync(activityFile, `${JSON.stringify(activity)}\n`);

        const read = readSubagentActivityFile(activityFile, `child-${index}`);
        assert.equal(read.ok, false);
        assert.equal((read as { ok: false; reason: string }).reason, "invalid");
        assert.equal((read as { field?: string }).field, Object.keys(overrides)[0]);
      }

      const unparsable = getSubagentActivityFile(dir, "child-json");
      writeFileSync(unparsable, "{\n");
      const parseRead = readSubagentActivityFile(unparsable, "child-json");
      assert.equal(parseRead.ok, false);
      assert.equal((parseRead as { reason: string }).reason, "invalid");
      assert.equal("field" in parseRead, false);
    });
  });

  it("drops invalid optional diagnostic strings and accepts the snapshot", () => {
    withTempDir((dir) => {
      mkdirSync(join(dir, "subagent-activity"), { recursive: true });
      const cases: Record<string, unknown>[] = [
        { toolCallId: "call-abc123\nfc_0123456789_0" },
        { toolCallId: "call-abc\r\nfc_1" },
        { toolName: "bad\nname" },
        { toolName: "x".repeat(201) },
        { messageEventType: "text\rdelta" },
        { messageEventType: "m".repeat(201) },
        { toolCallId: 42 },
      ];

      for (const [index, overrides] of cases.entries()) {
        const id = `drop-${index}`;
        const activityFile = getSubagentActivityFile(dir, id);
        const activity = validActivity({
          runningChildId: id,
          latestEvent: "tool_execution_start",
          phase: "active",
          activeScope: "tool",
          toolActive: true,
          ...overrides,
        });
        writeFileSync(activityFile, `${JSON.stringify(activity)}\n`);

        const read = readSubagentActivityFile(activityFile, id);
        assert.ok(read.ok, `expected ok for ${JSON.stringify(overrides)}`);
        const field = Object.keys(overrides)[0];
        assert.equal(field in read.activity, false);
        assert.equal(read.activity.phase, "active");
      }

      // Valid optional strings are preserved, and wrong-id handling is unchanged.
      const keptFile = getSubagentActivityFile(dir, "kept");
      writeFileSync(keptFile, `${JSON.stringify(validActivity({
        runningChildId: "kept",
        toolCallId: "call-1",
        toolName: "bash",
        messageEventType: "text_delta",
      }))}\n`);
      const kept = readSubagentActivityFile(keptFile, "kept");
      assert.ok(kept.ok);
      assert.equal(kept.activity.toolCallId, "call-1");
      assert.equal(kept.activity.toolName, "bash");
      assert.equal(kept.activity.messageEventType, "text_delta");
      assert.deepEqual(readSubagentActivityFile(keptFile, "other"), { ok: false, reason: "wrong-id" });

      // Structural fields stay strict even when an optional string is also bad.
      const structuralFile = getSubagentActivityFile(dir, "structural");
      writeFileSync(structuralFile, `${JSON.stringify(validActivity({
        runningChildId: "structural",
        updatedAt: "bad",
        toolCallId: "a\nb",
      }))}\n`);
      const structural = readSubagentActivityFile(structuralFile, "structural");
      assert.equal(structural.ok, false);
      assert.equal((structural as { reason: string }).reason, "invalid");
      assert.equal((structural as { field?: string }).field, "updatedAt");
    });
  });

  it("sanitizes CR/LF and over-length provider strings in recorder output", () => {
    withTempDir((dir) => {
      let currentNow = 1_000;
      const activityFile = getSubagentActivityFile(dir, "child-s");
      const recorder = createSubagentActivityRecorder({
        runningChildId: "child-s",
        activityFile,
        now: () => currentNow,
      });
      const cursorId = "call-abc123\nfc_0123456789_0";

      recorder.sessionStart();
      recorder.toolExecutionStart(cursorId, "ba\r\n\nsh");
      let read = readSubagentActivityFile(activityFile, "child-s");
      assert.ok(read.ok);
      assert.equal(read.activity.toolCallId, "call-abc123 fc_0123456789_0");
      assert.equal(read.activity.toolName, "ba sh");

      const longId = `${"x".repeat(150)}\n${"y".repeat(150)}`;
      recorder.toolCall(longId, "t".repeat(250));
      read = readSubagentActivityFile(activityFile, "child-s");
      assert.ok(read.ok);
      assert.equal(read.activity.toolCallId, `${"x".repeat(150)} ${"y".repeat(49)}`);
      assert.equal(read.activity.toolName, "t".repeat(200));

      for (const step of [
        () => recorder.toolExecutionUpdate(cursorId, "bash"),
        () => recorder.toolResult(cursorId, "bash"),
        () => recorder.toolExecutionEnd(cursorId, "bash"),
      ]) {
        // Advance past the throttle window so throttled updates flush immediately.
        currentNow += 1_000;
        step();
        read = readSubagentActivityFile(activityFile, "child-s");
        assert.ok(read.ok);
        assert.equal(read.activity.toolCallId, "call-abc123 fc_0123456789_0");
      }

      // Raw file content itself is sanitized, not only the parsed result.
      const raw = JSON.parse(readFileSync(activityFile, "utf8"));
      assert.equal(raw.toolCallId, "call-abc123 fc_0123456789_0");
    });
  });

  it("sanitizes messageEventType from throttled message updates", async () => {
    const dir = createTestDir();
    try {
      const activityFile = getSubagentActivityFile(dir, "child-m");
      const recorder = createSubagentActivityRecorder({
        runningChildId: "child-m",
        activityFile,
        now: () => 10_000,
      });
      recorder.messageUpdate(`text\r\ndelta${"z".repeat(300)}`);
      const read = readSubagentActivityFile(activityFile, "child-m");
      assert.ok(read.ok);
      assert.equal(read.activity.messageEventType?.length, 200);
      assert.ok(read.activity.messageEventType?.startsWith("text delta"));
      assert.equal(JSON.parse(readFileSync(activityFile, "utf8")).messageEventType, read.activity.messageEventType);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not let tool_result resurrect finished tool activity", () => {
    withTempDir((dir) => {
      let currentNow = 1_000;
      const activityFile = getSubagentActivityFile(dir, "child-3");
      const recorder = createSubagentActivityRecorder({
        runningChildId: "child-3",
        activityFile,
        now: () => currentNow,
      });

      recorder.sessionStart();
      recorder.agentStart();
      recorder.turnStart(1);
      currentNow = 2_000;
      recorder.toolExecutionStart("tool-1", "bash");
      currentNow = 3_000;
      recorder.toolExecutionEnd("tool-1", "bash");
      currentNow = 4_000;
      recorder.toolResult("tool-1", "bash");

      const read = readSubagentActivityFile(activityFile, "child-3");
      assert.ok(read.ok);
      assert.equal(read.activity.toolActive, false);
      assert.equal(read.activity.activeScope, "turn");
    });
  });

  it("does not mark reload shutdown as the final done snapshot", () => {
    withTempDir((dir) => {
      const activityFile = getSubagentActivityFile(dir, "child-4");
      const recorder = createSubagentActivityRecorder({
        runningChildId: "child-4",
        activityFile,
        now: () => 1_000,
      });

      recorder.sessionStart();
      recorder.sessionShutdown("reload");

      const read = readSubagentActivityFile(activityFile, "child-4");
      assert.ok(read.ok);
      assert.equal(read.activity.phase, "starting");
      assert.equal(read.activity.latestEvent, "session_start");
    });
  });

  it("cancels pending throttled writes on reload shutdown", async () => {
    const dir = createTestDir();
    try {
      await new Promise<void>((resolve) => {
        let currentNow = 1_000;
        const activityFile = getSubagentActivityFile(dir, "child-5");
        const recorder = createSubagentActivityRecorder({
          runningChildId: "child-5",
          activityFile,
          now: () => currentNow,
        });

        recorder.sessionStart();
        currentNow = 1_100;
        recorder.messageUpdate("delta");
        recorder.sessionShutdown("reload");

        setTimeout(() => {
          const read = readSubagentActivityFile(activityFile, "child-5");
          assert.ok(read.ok);
          assert.equal(read.activity.phase, "starting");
          assert.equal(read.activity.latestEvent, "session_start");
          resolve();
        }, 650);
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("subagent interruption", () => {
  function makeRunning(overrides: Record<string, unknown> = {}) {
    return {
      id: "a1",
      name: "Implementer",
      task: "",
      surface: "pane-1",
      startTime: 0,
      sessionFile: "implementer.jsonl",
      interactive: false,
      statusState: createStatusState({ source: "pi", startTimeMs: 0 }),
      ...overrides,
    };
  }

  function activity(sequence: number, overrides: Record<string, unknown> = {}) {
    return {
      version: 1,
      runningChildId: "a1",
      createdAt: 1,
      updatedAt: sequence + 1,
      sequence,
      latestEvent: "agent_end",
      phase: "waiting",
      agentActive: false,
      turnActive: false,
      providerActive: false,
      toolActive: false,
      waitingSince: sequence + 1,
      ...overrides,
    };
  }

  it("keeps workspace management out of descendant registrations and rejects unsupported launches", async () => {
    const { api, registeredTools } = createMockExtensionApi();
    subagentsModule.default(api);
    assert.ok(registeredTools.some(tool => tool.name === "subagent_workspace"));
    withEnv({ PI_SUBAGENT_ALLOWED: "reader" }, () => {
      const child = createMockExtensionApi();
      subagentsModule.default(child.api);
      assert.ok(!child.registeredTools.some(tool => tool.name === "subagent_workspace"));
    });
    const spawn = registeredTools.find(tool => tool.name === "subagent");
    const denied = await spawn.execute("test", { agent: "reader", task: "test", workspace: "empty" },
      undefined, undefined, createMockContext());
    assert.match(denied.details.error, /not available/);
  });

  it("registers subagent_message and not the old interrupt/resume tools", () => {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);
    const names = registeredTools.map((tool) => tool.name);
    assert.equal(names.includes("subagent_message"), true);
    assert.equal(names.includes("subagent_interrupt"), false);
    assert.equal(names.includes("subagent_resume"), false);
  });

  it("resolves a running subagent by exact name and reports ambiguity", () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();

    try {
      runningMap.set("a1", makeRunning({ id: "a1", name: "Implementer", surface: "a1", sessionFile: "a1.jsonl" }));
      runningMap.set("b2", makeRunning({ id: "b2", name: "Implementer", surface: "b2", sessionFile: "b2.jsonl" }));
      runningMap.set("c3", makeRunning({ id: "c3", name: "Inspector", surface: "c3", sessionFile: "c3.jsonl" }));

      const byName = testApi.resolveRunningByName("Inspector");
      assert.equal(byName.running.id, "c3");

      const ambiguous = testApi.resolveRunningByName("Implementer");
      assert.match(ambiguous.error, /Ambiguous subagent name/);

      const missing = testApi.resolveRunningByName("Ghost");
      assert.match(missing.error, /No running subagent named "Ghost"/);
    } finally {
      runningMap.clear();
    }
  });

  it("uniqueRunningName suffixes defaulted names that collide with running subagents", () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();

    try {
      // No collision: base name is returned untouched.
      assert.equal(testApi.uniqueRunningName("implementer"), "implementer");

      runningMap.set("a1", makeRunning({ id: "a1", name: "implementer", surface: "a1" }));
      assert.equal(testApi.uniqueRunningName("implementer"), "implementer-2");

      runningMap.set("b2", makeRunning({ id: "b2", name: "implementer-2", surface: "b2" }));
      assert.equal(testApi.uniqueRunningName("implementer"), "implementer-3");

      // A distinct base is unaffected by the implementer collisions.
      assert.equal(testApi.uniqueRunningName("inspector"), "inspector");
    } finally {
      runningMap.clear();
    }
  });

  it("uniqueRunningName also avoids names already taken in the persistent registry", () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const reserved = testApi.reservedNames as Set<string>;
    runningMap.clear();
    reserved.clear();

    try {
      // A finished subagent's name lives in the registry even though nothing is
      // running — a fresh default must skip it so names stay unique session-wide.
      const registryNames = new Set(["implementer", "implementer-2"]);
      assert.equal(testApi.uniqueRunningName("implementer", registryNames), "implementer-3");
      // A name not in the registry (or running/reserved) is unaffected.
      assert.equal(testApi.uniqueRunningName("inspector", registryNames), "inspector");
      // An empty registry behaves like before.
      assert.equal(testApi.uniqueRunningName("implementer", new Set()), "implementer");
    } finally {
      runningMap.clear();
      reserved.clear();
    }
  });

  it("uniqueRunningName also avoids names reserved by in-flight parallel spawns", () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const reserved = testApi.reservedNames as Set<string>;
    runningMap.clear();
    reserved.clear();

    try {
      // Simulate the first parallel spawn reserving its default name before it
      // has registered in runningSubagents.
      reserved.add(testApi.uniqueRunningName("inspector")); // "inspector"
      // The second spawn, running concurrently, must not reuse it.
      assert.equal(testApi.uniqueRunningName("inspector"), "inspector-2");
      reserved.add("inspector-2");
      assert.equal(testApi.uniqueRunningName("inspector"), "inspector-3");
    } finally {
      runningMap.clear();
      reserved.clear();
    }
  });

  it("claimRuntimeName rejects explicit collisions and only suffixes omitted names", () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const reserved = testApi.reservedNames as Set<string>;
    runningMap.clear();
    reserved.clear();

    try {
      runningMap.set("a1", makeRunning({ id: "a1", name: "agent" }));
      assert.match(testApi.claimRuntimeName(" agent ", "agent", new Set()).error, /already/);
      assert.match(testApi.claimRuntimeName("   ", "agent", new Set()).error, /must not be empty/);
      assert.match(testApi.claimRuntimeName("finished", "agent", new Set(["finished"])).error, /already/);

      const omitted = testApi.claimRuntimeName(undefined, "agent", new Set(["agent-2"]));
      assert.deepEqual(omitted, { name: "agent-3" });
      assert.ok(reserved.has("agent-3"));
    } finally {
      runningMap.clear();
      reserved.clear();
    }
  });

  it("treats persisted special property names as runtime collisions", () => {
    const testApi = (subagentsModule as any).__test__;
    const reserved = testApi.reservedNames as Set<string>;
    reserved.clear();

    withTempDir((dir) => {
      registerName(dir, "__proto__", {
        sessionFile: join(dir, "child.jsonl"),
        sessionId: "child-id",
      });
      const registryNames = new Set(Object.keys(readNameRegistry(dir)));
      assert.match(testApi.claimRuntimeName("__proto__", "agent", registryNames).error, /already/);
      const omitted = testApi.claimRuntimeName(undefined, "__proto__", registryNames);
      assert.deepEqual(omitted, { name: "__proto__-2" });
      reserved.delete("__proto__-2");
    });
  });

  it("reserves real and symlinked paths as the same concurrent resume", () => {
    const testApi = (subagentsModule as any).__test__;
    const reservations = testApi.reservedResumeSessions as Set<string>;
    reservations.clear();

    withTempDir((dir) => {
      const realPath = join(dir, "session.jsonl");
      const aliasPath = join(dir, "session-alias.jsonl");
      writeFileSync(realPath, "{}\n");
      symlinkSync(realPath, aliasPath);

      try {
        const first = testApi.claimResumeSession(realPath);
        assert.ok(!("error" in first));
        assert.equal(testApi.canonicalSessionPath(aliasPath), testApi.canonicalSessionPath(realPath));
        assert.match(testApi.claimResumeSession(aliasPath).error, /already being resumed/);
        first.release();
        first.release();
        const next = testApi.claimResumeSession(aliasPath);
        assert.ok(!("error" in next));
        next.release();
      } finally {
        reservations.clear();
      }
    });
  });

  it("steers a running subagent by typing into its pane (newlines flattened)", () => {
    const testApi = (subagentsModule as any).__test__;
    let sentSurface = "";
    let sentText = "";
    const running = makeRunning();

    const result = testApi.steerSubagent(running, "do this\nthen that", (surface: string, text: string) => {
      sentSurface = surface;
      sentText = text;
    });

    assert.deepEqual(result, { ok: true });
    assert.equal(sentSurface, "pane-1");
    assert.equal(sentText, "do this then that");
  });

  it("rejects active AGY steering before tmux transport or status mutation", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    let sends = 0;
    const statusState = createStatusState({ source: "agy", startTimeMs: 0 });
    runningMap.clear();
    try {
      runningMap.set("agy-1", makeRunning({ id: "agy-1", cli: "agy", statusState }));
      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "continue" },
        { send() { sends += 1; } },
      );
      assert.equal(sends, 0);
      assert.equal(result.details.status, "unsupported");
      assert.match(result.content[0].text, /Active steering is unsupported for AGY/);
      assert.equal(runningMap.get("agy-1").statusState, statusState);
    } finally {
      runningMap.clear();
    }
  });

  it("returns an explicit error when steering submission fails", () => {
    const testApi = (subagentsModule as any).__test__;
    const running = makeRunning();

    const result = testApi.steerSubagent(running, "hi", () => {
      throw new Error("mux write failed");
    });

    assert.match(result.error, /Failed to submit message/);
  });

  it("routes a pending-question answer as an exact private envelope and requires its matching ack", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const questionId = createQuestionId();
    let submitted = "";
    let clock = 0;
    let reads = 0;
    runningMap.clear();

    try {
      runningMap.set("a1", makeRunning({
        pendingQuestion: {
          id: questionId,
          answerSubmitted: false,
          confirmationPending: false,
          sawWaiting: true,
        },
      }));
      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "/slash\nline two  " },
        {
          send(_surface: string, text: string) { submitted = text; },
          timeoutMs: 100,
          pollMs: 10,
          now: () => clock,
          sleep: async (ms: number) => { clock += ms; },
          readAcknowledgment: () => (++reads >= 2 ? questionId : null),
        },
      );

      assert.deepEqual(parseQuestionAnswer(submitted), {
        private: true,
        answer: {
          version: QUESTION_PROTOCOL_VERSION,
          id: questionId,
          answer: "/slash\nline two  ",
        },
      });
      assert.equal(runningMap.get("a1").pendingQuestion, undefined);
      assert.deepEqual(result.details, {
        id: "a1",
        name: "Implementer",
        questionId,
        status: "delivered",
      });
    } finally {
      runningMap.clear();
    }
  });

  it("retains the one-answer guard after a question acknowledgment timeout", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const questionId = createQuestionId();
    let clock = 0;
    let sends = 0;
    runningMap.clear();

    try {
      runningMap.set("a1", makeRunning({
        pendingQuestion: {
          id: questionId,
          answerSubmitted: false,
          confirmationPending: false,
          sawWaiting: true,
        },
      }));
      const first = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "answer" },
        {
          send() { sends += 1; },
          timeoutMs: 20,
          pollMs: 10,
          now: () => clock,
          sleep: async (ms: number) => { clock += ms; },
          readAcknowledgment: () => null,
        },
      );
      const duplicate = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "answer again" },
        { send() { sends += 1; }, readAcknowledgment: () => null },
      );

      assert.equal(sends, 1);
      assert.equal(first.details.status, "unconfirmed");
      assert.match(duplicate.details.error, /already submitted/);
      assert.equal(runningMap.get("a1").pendingQuestion.answerSubmitted, true);
    } finally {
      runningMap.clear();
    }
  });

  it("registers a strict atomic question request once and ignores mismatched identity", () => {
    const testApi = (subagentsModule as any).__test__;
    withTempDir((dir) => {
      const sessionFile = join(dir, "child.jsonl");
      const running = makeRunning({ sessionFile, name: "Implementer", agent: "implementer" });
      const id = createQuestionId();
      writeQuestionRequest(questionRequestPath(sessionFile), {
        version: QUESTION_PROTOCOL_VERSION,
        id,
        name: "Other",
        agent: "implementer",
        question: "wrong child?",
      });
      testApi.deliverPendingQuestion(running);
      assert.equal(running.pendingQuestion, undefined);
      assert.equal(existsSync(questionRequestPath(sessionFile)), false);

      writeQuestionRequest(questionRequestPath(sessionFile), {
        version: QUESTION_PROTOCOL_VERSION,
        id,
        name: "Implementer",
        agent: "implementer",
        question: "Proceed?",
      });
      testApi.deliverPendingQuestion(running);
      assert.equal(running.pendingQuestion.id, id);
      assert.equal(existsSync(questionRequestPath(sessionFile)), false);
      testApi.deliverPendingQuestion(running);
      assert.equal(running.pendingQuestion.id, id);
    });
  });

  it("cleans up an unread question on pane loss without deleting another answer", async () => {
    const dir = createTestDir();
    const sessionFile = join(dir, "child.jsonl");
    const running = makeRunning({ sessionFile });
    const otherId = createQuestionId();
    try {
      writeQuestionRequest(questionRequestPath(sessionFile), {
        version: QUESTION_PROTOCOL_VERSION, id: createQuestionId(), name: running.name, agent: "", question: "Go?",
      });
      writeQuestionAcknowledgment(questionAcknowledgmentPath(sessionFile), otherId);
      const closed: string[] = [];
      const result = await subagentsModule.__test__.watchSubagent(
        running, new AbortController().signal,
        async () => ({ reason: "interrupted", exitCode: 1 }),
        (surface) => closed.push(surface),
      );
      assert.equal(result.interrupted, true);
      assert.deepEqual(closed, []);
      assert.equal(existsSync(questionRequestPath(sessionFile)), false);
      assert.equal(readQuestionAcknowledgment(questionAcknowledgmentPath(sessionFile)), otherId);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("accepts only newer same-child input or active activity as a waiting-reply acknowledgment", () => {
    const testApi = (subagentsModule as any).__test__;
    const validInput = { ok: true, activity: activity(11, { latestEvent: "input" }) };
    const validActive = {
      ok: true,
      activity: activity(12, { latestEvent: "agent_start", phase: "active", agentActive: true }),
    };

    assert.equal(testApi.activityAcknowledgesReply(validInput, "a1", 10), true);
    assert.equal(testApi.activityAcknowledgesReply(validActive, "a1", 10), true);
    assert.equal(
      testApi.activityAcknowledgesReply({ ok: true, activity: activity(10, { latestEvent: "input" }) }, "a1", 10),
      false,
    );
    assert.equal(
      testApi.activityAcknowledgesReply({ ok: true, activity: activity(11, { runningChildId: "other", latestEvent: "input" }) }, "a1", 10),
      false,
    );
    assert.equal(testApi.activityAcknowledgesReply({ ok: false, reason: "invalid" }, "a1", 10), false);
    assert.equal(
      testApi.activityAcknowledgesReply({ ok: true, activity: activity(11) }, "a1", 10),
      false,
    );
  });

  it("confirms a waiting Pi reply only after newer child activity", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const reads = [
      { ok: true, activity: activity(10) },
      { ok: true, activity: activity(10, { latestEvent: "input" }) },
      { ok: false, reason: "wrong-id" },
      { ok: true, activity: activity(11, { latestEvent: "input" }) },
    ];
    let clock = 0;
    let sentText = "";
    runningMap.clear();

    try {
      runningMap.set("a1", makeRunning({ activityFile: "activity.json" }));
      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "first line\nsecond line" },
        {
          send(_surface: string, text: string) { sentText = text; },
          timeoutMs: 100,
          pollMs: 10,
          now: () => clock,
          sleep: async (ms: number) => { clock += ms; },
          readActivity: () => reads.shift() ?? { ok: true, activity: activity(11, { latestEvent: "input" }) },
        },
      );

      assert.equal(sentText, "first line second line");
      assert.deepEqual(result.details, { id: "a1", name: "Implementer", status: "delivered" });
      assert.match(result.content[0].text, /newer child activity confirmed/);
      assert.equal(runningMap.get("a1").pendingWaitingReply, false);
    } finally {
      runningMap.clear();
    }
  });

  it("keeps a child with a Cursor-style toolCallId active past the stall threshold", () => {
    const testApi = (subagentsModule as any).__test__;
    const dir = createTestDir();
    try {
      const activityFile = getSubagentActivityFile(dir, "a1");
      mkdirSync(dirname(activityFile), { recursive: true });
      writeFileSync(activityFile, `${JSON.stringify(activity(5, {
        latestEvent: "tool_execution_start",
        phase: "active",
        agentActive: true,
        toolActive: true,
        activeScope: "tool",
        activeSince: 1_000,
        toolCallId: "call-abc123\nfc_0123456789_0",
        toolName: "bash",
        waitingSince: undefined,
      }))}\n`);
      const running = makeRunning({ activityFile });

      testApi.observeRunningSubagent(running, 1_000);
      const advanced = advanceStatusState(running.statusState, 120_000);
      assert.equal(running.activityRead.ok, true);
      assert.equal(advanced.snapshot.kind, "active");
      assert.equal(advanced.transition, null);
      assert.match(testApi.formatWidgetRightLabel(advanced.snapshot), /^ active \u00b7 bash /);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("carries the failing field from an invalid read into stalled status", () => {
    const testApi = (subagentsModule as any).__test__;
    const running = makeRunning({ activityFile: "activity.json" });
    testApi.observeRunningSubagent(running, 1_000, () => ({
      ok: false,
      reason: "invalid",
      error: "unknown activity phase",
      field: "phase",
    }));
    assert.deepEqual(running.activityRead, {
      ok: false,
      reason: "invalid",
      error: "unknown activity phase",
      field: "phase",
    });
    const snapshot = classifyStatus(running.statusState, 61_000);
    assert.equal(snapshot.kind, "stalled");
    assert.match(formatStatusLine("Implementer", snapshot), /\(invalid activity: phase\)\.$/);
    assert.doesNotMatch(formatStatusLine("Implementer", snapshot), /unknown activity phase/);
    assert.match(testApi.formatWidgetRightLabel(snapshot), /stalled \u00b7 invalid activity/);
    assert.doesNotMatch(testApi.formatWidgetRightLabel(snapshot), /phase/);
  });

  it("confirms a waiting reply when the newer snapshot carries a CR/LF toolCallId", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    const dir = createTestDir();
    let clock = 0;
    runningMap.clear();

    try {
      const activityFile = getSubagentActivityFile(dir, "a1");
      mkdirSync(dirname(activityFile), { recursive: true });
      const cursorId = "call-abc123\nfc_0123456789_0";
      writeFileSync(activityFile, `${JSON.stringify(activity(10, { toolCallId: cursorId }))}\n`);
      runningMap.set("a1", makeRunning({ activityFile }));

      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "keep going" },
        {
          send() {
            writeFileSync(
              activityFile,
              `${JSON.stringify(activity(11, { latestEvent: "input", toolCallId: cursorId }))}\n`,
            );
          },
          timeoutMs: 100,
          pollMs: 10,
          now: () => clock,
          sleep: async (ms: number) => { clock += ms; },
        },
      );

      assert.deepEqual(result.details, { id: "a1", name: "Implementer", status: "delivered" });
    } finally {
      runningMap.clear();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("does not submit a second waiting reply while the first acknowledgment is pending", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    let sends = 0;
    runningMap.clear();

    try {
      runningMap.set("a1", makeRunning({ activityFile: "activity.json", pendingWaitingReply: true }));
      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "duplicate" },
        {
          send() { sends += 1; },
          readActivity: () => ({ ok: true, activity: activity(10) }),
        },
      );
      assert.equal(sends, 0);
      assert.match(result.details.error, /already awaiting confirmation/);
      assert.equal(runningMap.has("a1"), true);
    } finally {
      runningMap.clear();
    }
  });

  it("times out a waiting Pi reply as unconfirmed without resending or removing it", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    let clock = 0;
    let sends = 0;
    runningMap.clear();

    try {
      runningMap.set("a1", makeRunning({ activityFile: "activity.json" }));
      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "keep going" },
        {
          send() { sends += 1; },
          timeoutMs: 100,
          pollMs: 25,
          now: () => clock,
          sleep: async (ms: number) => { clock += ms; },
          readActivity: () => ({ ok: true, activity: activity(10) }),
        },
      );

      assert.equal(sends, 1);
      assert.deepEqual(result.details, { id: "a1", name: "Implementer", status: "unconfirmed" });
      assert.match(result.content[0].text, /Do not resend or terminate it automatically/);
      assert.equal(runningMap.has("a1"), true);
      assert.equal(runningMap.get("a1").pendingWaitingReply, false);
    } finally {
      runningMap.clear();
    }
  });

  it("reports active Pi and Claude live messages as submitted rather than delivered", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();

    try {
      for (const running of [
        makeRunning({ activityFile: "activity.json" }),
        makeRunning({ cli: "claude" }),
      ]) {
        runningMap.set("a1", running);
        const result = await testApi.handleSubagentSteer(
          { name: "Implementer", message: "keep going" },
          {
            send() {},
            now: () => 20_000,
            readActivity: () => ({
              ok: true,
              activity: activity(4, { latestEvent: "tool_call", phase: "active", agentActive: true }),
            }),
          },
        );
        assert.deepEqual(result.details, { id: "a1", name: "Implementer", status: "submitted" });
        assert.match(result.content[0].text, /cannot uniquely confirm consumption/);
      }
    } finally {
      runningMap.clear();
    }
  });

  it("requires a message when steering", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();
    try {
      runningMap.set("a1", makeRunning());
      const result = await testApi.handleSubagentSteer({ name: "Implementer", message: "  " });
      assert.match(result.content[0].text, /`message` is required/);
    } finally {
      runningMap.clear();
    }
  });

  it("leaves status unchanged when steering submission fails in the tool path", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();

    const activeState = observeStatus(
      createStatusState({ source: "pi", startTimeMs: 0 }),
      {
        snapshot: "present",
        updatedAt: 5_000,
        sequence: 1,
        phase: "active",
        active: true,
        activeScope: "tool",
        activeSince: 5_000,
        activityLabel: "bash",
      },
      5_000,
    );

    try {
      runningMap.set("a1", makeRunning({ statusState: activeState }));
      const result = await testApi.handleSubagentSteer(
        { name: "Implementer", message: "go" },
        {
          send() { throw new Error("mux write failed"); },
          now: () => 20_000,
        },
      );

      assert.match(result.content[0].text, /Failed to submit message/);
      assert.equal(classifyStatus(runningMap.get("a1").statusState, 20_000).kind, "active");
    } finally {
      runningMap.clear();
    }
  });

  it("removes a confirmed-missing pane from the running map while preserving same-name resume registration", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();

    await withIsolatedAgentEnv(async ({ projectDir }) => {
      const sessionFile = createSessionFile(projectDir, [{ type: "session", id: "child-id" }]);
      registerName(projectDir, "Implementer", { sessionFile, sessionId: "child-id" });
      const running = makeRunning({ sessionFile, startTime: Date.now() });
      runningMap.set("a1", running);

      const result = await testApi.watchSubagent(
        running,
        new AbortController().signal,
        async () => ({
          reason: "interrupted",
          exitCode: 1,
          errorMessage: "tmux pane pane-1 no longer exists",
        }),
      );

      assert.equal(result.interrupted, true);
      assert.equal(runningMap.has("a1"), false);
      assert.equal(resolveNameInRegistry(projectDir, "Implementer")?.sessionFile, sessionFile);
      assert.match(testApi.resolveResultPresentation(result, "Implementer"), /same name to resume/);
    });
    runningMap.clear();
  });

  it("parses an AGY watcher result, persists its exact conversation, and exposes usage", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();
    await withIsolatedAgentEnv(async ({ projectDir }) => {
      const agentName = "pi-scout-result";
      const agentRoot = join(projectDir, "agy-workspace");
      const identity = "Inspect only.";
      const description = "Scout";
      const nativeTools = ["view_file"];
      const agentMarkdown = serializeAgyAgent({ name: agentName, description, nativeTools, identity });
      writeAgyAgent(agentRoot, agentName, agentMarkdown);
      const stateFile = join(projectDir, "agy-state.json");
      const parentWorkspace = join(projectDir, "parent-workspace");
      mkdirSync(parentWorkspace);
      const state: AgyResumeState = {
        version: 2,
        harness: "agy",
        conversationId: null,
        profileName: "scout",
        runtimeName: "Implementer",
        description,
        cwd: resolve(projectDir),
        model: "gemini-3.8-flash",
        effort: "medium",
        identity,
        logicalTools: ["read"],
        nativeTools,
        agentRoot: resolve(agentRoot),
        agentName,
        agentMarkdown,
        additionalWorkspaceRoots: [resolve(parentWorkspace)],
      };
      writeAgyResumeState(stateFile, state);
      const stdoutFile = join(projectDir, "result.json");
      const stderrFile = join(projectDir, "result.stderr");
      writeFileSync(stdoutFile, JSON.stringify({
        conversation_id: "conv-new",
        status: "SUCCESS",
        response: "exact AGY answer",
        usage: { input_tokens: 10, output_tokens: 4, total_tokens: 14 },
      }));
      writeFileSync(stderrFile, "");
      const running = makeRunning({
        id: "agy-result",
        cli: "agy",
        sessionFile: stdoutFile,
        agyStdoutFile: stdoutFile,
        agyStderrFile: stderrFile,
        agyStateFile: stateFile,
        statusState: createStatusState({ source: "agy", startTimeMs: Date.now() }),
        startTime: Date.now(),
      });
      runningMap.set(running.id, running);
      const result = await testApi.watchSubagent(
        running,
        new AbortController().signal,
        async () => ({ reason: "sentinel", exitCode: 0 }),
        () => {},
      );
      assert.equal(result.summary, "exact AGY answer");
      assert.equal(result.agyConversationId, "conv-new");
      assert.equal(result.resumeSupported, true);
      assert.equal(result.stats.inputTokens, 10);
      const persistedState = readAgyResumeState(stateFile);
      assert.equal(persistedState?.conversationId, "conv-new");
      assert.equal(persistedState?.version, 2);
      assert.deepEqual(persistedState && agyAdditionalWorkspaceRoots(persistedState), [resolve(parentWorkspace)]);
      assert.equal(runningMap.has(running.id), false);
    });
  });

  it("fails an AGY denial with workspace roots, remedy, and stderr evidence", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();
    await withIsolatedAgentEnv(async ({ projectDir }) => {
      const agentName = "pi-scout-denied";
      const agentRoot = resolve(join(projectDir, "agy-workspace"));
      const identity = "Inspect only.";
      const description = "Scout";
      const nativeTools = ["view_file"];
      const agentMarkdown = serializeAgyAgent({ name: agentName, description, nativeTools, identity });
      writeAgyAgent(agentRoot, agentName, agentMarkdown);
      const parentWorkspace = resolve(join(projectDir, "parent-workspace"));
      mkdirSync(parentWorkspace);
      const stateFile = join(projectDir, "agy-state.json");
      writeAgyResumeState(stateFile, {
        version: 2,
        harness: "agy",
        conversationId: null,
        profileName: "scout",
        runtimeName: "Denied",
        description,
        cwd: resolve(projectDir),
        model: null,
        effort: null,
        identity,
        logicalTools: ["read"],
        nativeTools,
        agentRoot,
        agentName,
        agentMarkdown,
        additionalWorkspaceRoots: [parentWorkspace],
      });
      const stdoutFile = join(projectDir, "denied.json");
      const stderrFile = join(projectDir, "denied.stderr");
      writeFileSync(stdoutFile, JSON.stringify({
        conversation_id: "conv-denied",
        status: "SUCCESS",
        response: "",
        denied_actions: [{ tool: "read_file", path: "/private/tmp/review.md" }],
      }));
      writeFileSync(stderrFile, "soft-denied in headless mode");
      const running = makeRunning({
        id: "agy-denied",
        cli: "agy",
        sessionFile: stdoutFile,
        agyStdoutFile: stdoutFile,
        agyStderrFile: stderrFile,
        agyStateFile: stateFile,
        statusState: createStatusState({ source: "agy", startTimeMs: Date.now() }),
        startTime: Date.now(),
      });
      runningMap.set(running.id, running);
      const result = await testApi.watchSubagent(
        running,
        new AbortController().signal,
        async () => ({ reason: "sentinel", exitCode: 0 }),
        () => {},
      );
      assert.equal(result.exitCode, 1);
      assert.equal(result.resumeSupported, false);
      assert.match(result.errorMessage, /denied one or more actions.*\/private\/tmp\/review\.md/);
      assert.ok(result.errorMessage.includes(
        `AGY workspace roots: ${resolve(projectDir)}, ${agentRoot}, ${parentWorkspace}`,
      ));
      assert.match(result.errorMessage, /remedy: .*read_file\(\*\).*stage the evidence inside an AGY workspace root/);
      assert.match(result.errorMessage, /stderr: soft-denied in headless mode$/);
      assert.equal(readAgyResumeState(stateFile)?.conversationId, null);
    });
    runningMap.clear();
  });

  it("does not promise AGY resume after interruption without a persisted conversation ID", async () => {
    const testApi = (subagentsModule as any).__test__;
    const runningMap = testApi.runningSubagents as Map<string, any>;
    runningMap.clear();
    const running = makeRunning({
      id: "agy-interrupted",
      cli: "agy",
      agyStateFile: "/missing/agy-state.json",
      startTime: Date.now(),
      statusState: createStatusState({ source: "agy", startTimeMs: Date.now() }),
    });
    runningMap.set(running.id, running);
    const result = await testApi.watchSubagent(
      running,
      new AbortController().signal,
      async () => ({ reason: "interrupted", exitCode: 1, errorMessage: "pane missing" }),
    );
    assert.equal(result.resumeSupported, false);
    assert.match(testApi.resolveResultPresentation(result, running.name), /resume is unavailable/);
  });

  it("does not offer same-name resume for an interrupted Claude child", () => {
    const testApi = (subagentsModule as any).__test__;
    const presentation = testApi.resolveResultPresentation(
      {
        exitCode: 1,
        elapsed: 5,
        summary: "pane disappeared",
        interrupted: true,
        resumeSupported: false,
      },
      "ClaudeWorker",
    );
    assert.match(presentation, /Claude Code sessions cannot be resumed/);
    assert.doesNotMatch(presentation, /Follow up with subagent_message/);
  });

  it("formats exit code 130 as an ordinary failure", () => {
    const testApi = (subagentsModule as any).__test__;
    const presentation = testApi.resolveResultPresentation(
      {
        exitCode: 130,
        elapsed: 61,
        summary: "Sub-agent exited with code 130",
        sessionFile: "/tmp/subagent.jsonl",
        sessionId: "019f-abc",
      },
      "Implementer",
    );

    assert.match(presentation, /failed \(exit code 130\)/);
    assert.doesNotMatch(presentation, /interrupted/);
    // Follow-ups reference the name (not the session id).
    assert.match(presentation, /subagent_message\(\{ name: "Implementer"/);
    assert.doesNotMatch(presentation, /Session id:/);
  });

  it("renders a clear provider/agent error when errorMessage is set", () => {
    // Previously, an overload retry-exhaustion produced exitCode 0 with a
    // stale summary — the orchestrator thought the subagent finished
    // quickly. With the error sidecar plumbed through, the presentation
    // must call out the failure, include the underlying error, and tell the
    // orchestrator how to recover.
    const testApi = (subagentsModule as any).__test__;
    const presentation = testApi.resolveResultPresentation(
      {
        exitCode: 1,
        elapsed: 14,
        summary: "ignored when errorMessage is present",
        sessionFile: "/tmp/subagent.jsonl",
        sessionId: "019f-xyz",
        errorMessage: "Anthropic 529 Overloaded after 3 retries",
      },
      "Implementer",
    );

    assert.match(presentation, /Sub-agent "Implementer" failed/);
    assert.match(presentation, /provider\/agent error — auto-retry exhausted/);
    assert.match(presentation, /Error: Anthropic 529 Overloaded after 3 retries/);
    assert.match(presentation, /subagent_message\(\{ name: "Implementer"/);
    assert.doesNotMatch(presentation, /Session id:/);
    assert.doesNotMatch(presentation, /ignored when errorMessage is present/);
  });
});

describe("subagent status renderer", () => {
  function createTheme() {
    return {
      fg(_color: string, text: string) {
        return text;
      },
      bg(_color: string, text: string) {
        return text;
      },
      bold(text: string) {
        return text;
      },
    };
  }

  it("renders only capped lines plus overflow", () => {
    const { api, registeredMessageRenderers } = createMockExtensionApi();
    (subagentsModule as any).default(api);

    const rendererEntry = registeredMessageRenderers.find((entry) => entry.name === "subagent_status");
    assert.ok(rendererEntry, "expected subagent_status renderer to be registered");

    const visibleLines = [
      "Implementer running 5m, active (bash 2m).",
      "Inspector running 3m, waiting 1m.",
      "Reviewer running 2m, active (streaming 30s).",
      "Planner running 4m, waiting 2m.",
    ];
    const rendered = rendererEntry.renderer(
      {
        customType: "subagent_status",
        content: "Subagent status:\n• Implementer running 5m, active (bash 2m).",
        details: {
          lines: visibleLines,
          overflow: 2,
        },
      },
      { expanded: true },
      createTheme(),
    );
    const output = rendered.render(80).join("\n");

    assert.match(output, /Subagent status/);
    for (const line of visibleLines) {
      assert.match(output, new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }
    assert.match(output, /\+2 more running\./);
  });

  it("stays within narrow widths", () => {
    const { api, registeredMessageRenderers } = createMockExtensionApi();
    (subagentsModule as any).default(api);

    const rendererEntry = registeredMessageRenderers.find((entry) => entry.name === "subagent_status");
    assert.ok(rendererEntry, "expected subagent_status renderer to be registered");

    const rendered = rendererEntry.renderer(
      {
        customType: "subagent_status",
        content: "Subagent status:\n• Implementer running 5m, active (bash 2m).",
        details: { lines: ["Implementer running 5m, active (bash 2m)."], overflow: 0 },
      },
      { expanded: true },
      createTheme(),
    );

    for (const width of [4, 5, 6]) {
      for (const line of rendered.render(width)) {
        assert.ok(
          visibleWidth(line) <= width,
          `expected line width <= ${width}, got ${visibleWidth(line)} for ${JSON.stringify(line)}`,
        );
      }
    }
  });
});

describe("stale session context safety", () => {
  const COUNT_KEY = Symbol.for("pi-subagents/running-children-count");
  const POLL_KEY = Symbol.for("pi-subagents/poll-abort-controller");
  let freshCounter = 0;

  // pi loads a fresh module instance per session (moduleCache: false), so each
  // test uses its own instance and restores the process globals it touches.
  async function withFreshInstance(
    run: (mod: any, mock: ReturnType<typeof createStaleSafetyApi>) => void | Promise<void>,
  ) {
    const prevCount = (globalThis as any)[COUNT_KEY];
    const url = new URL("../pi-extension/subagents/index.ts", import.meta.url);
    url.search = `?stale-ctx-${++freshCounter}`;
    const mod = await import(url.href);
    const mock = createStaleSafetyApi();
    try {
      mod.default(mock.api);
      await run(mod, mock);
    } finally {
      (globalThis as any)[COUNT_KEY] = prevCount;
      const poll = (globalThis as any)[POLL_KEY] as AbortController | undefined;
      if (!poll || poll.signal.aborted) (globalThis as any)[POLL_KEY] = new AbortController();
    }
  }

  function createStaleSafetyApi() {
    const handlers = new Map<string, Array<(event: any, ctx: any) => void>>();
    const renderers = new Map<string, any>();
    const sent: Array<any> = [];
    const registeredTools: Array<any> = [];
    return {
      handlers,
      registeredTools,
      renderers,
      sent,
      fire(event: string, ctx: any) {
        for (const handler of handlers.get(event) ?? []) handler({ type: event }, ctx);
      },
      api: {
        on(event: string, handler: (event: any, ctx: any) => void) {
          handlers.set(event, [...(handlers.get(event) ?? []), handler]);
        },
        registerTool(tool: any) { registeredTools.push(tool); },
        registerCommand() {},
        registerShortcut() {},
        registerMessageRenderer(name: string, renderer: any) {
          renderers.set(name, renderer);
        },
        sendUserMessage() {},
        sendMessage(message: any, options?: any) {
          sent.push({ message, options });
        },
        getAllTools() {
          return [];
        },
      } as any,
    };
  }

  /** A ctx whose getters all throw once `stale.value` is set, like pi's invalidated ctx. */
  function createInvalidatableCtx(registry: unknown) {
    const stale = { value: false };
    const guard = <T>(value: T): T => {
      if (stale.value) throw new Error("This extension ctx is stale after session replacement or reload.");
      return value;
    };
    const ctx = {
      get hasUI() { return guard(false); },
      get cwd() { return guard(process.cwd()); },
      get ui() { return guard({ setWidget() {} }); },
      get modelRegistry() { return guard(registry); },
    };
    return { ctx, stale };
  }

  const theme = {
    fg(_color: string, text: string) { return text; },
    bg(_color: string, text: string) { return text; },
    bold(text: string) { return text; },
  };

  function renderResult(renderer: any, model: string) {
    const component = renderer(
      {
        customType: "subagent_result",
        content: "Sub-agent \"Worker\" completed (5s).\n\nDone.",
        details: {
          name: "Worker",
          exitCode: 0,
          elapsed: 5,
          stats: {
            model,
            provider: "test-provider",
            toolCount: 1,
            inputTokens: 10,
            outputTokens: 5,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            cost: 0,
            contextTokens: 250,
          },
        },
      },
      // Expanded avoids keyHint(), which needs pi's interactive theme.
      { expanded: true },
      theme,
    );
    return component.render(80).join("\n");
  }

  it("registers a detached spawn before exit and resumes the same session in a split", async () => {
    await withFreshInstance(async (mod, mock) => withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(projectAgentsDir, "reader", "name: reader\nbackground: true\nbuiltin-tools: [read]");
      const ctx = createMockContext(projectDir);
      const parent = createSessionFile(projectDir, [SESSION_HEADER]);
      ctx.sessionManager.getSessionFile = () => parent;
      const artifacts = join(projectDir, "artifacts", ctx.sessionManager.getSessionId());
      const { registeredTools, sent: sentMessages } = mock;
      mock.fire("session_start", ctx);
      const execute = (tool: string, args: object) => registeredTools.find((t) => t.name === tool)
        .execute("call", args, undefined, undefined, ctx);
      const { runningSubagents, reservedResumeSessions, reservedNames } = mod.__test__;
      const calls: string[][] = [];
      // Hold the real watcher at capture until the test supplies a terminal sentinel.
      let finish: (screen: string) => void;
      __tmuxTransportTest__.set({
        sync(args) {
          calls.push(args);
          if (args.includes("new-session")) return "%7";
          if (args.includes("split-window")) return "%8";
          if (args.includes("-V")) return "tmux 3.8";
          return "";
        },
        async: () => new Promise<string>((resolve) => { finish = resolve; }),
      });
      const complete = async (code: number) => {
        finish(`__SUBAGENT_DONE_${code}__`);
        await new Promise<void>((resolve) => setImmediate(resolve));
      };
      try {
        await withEnvAsync({ TMUX: "fixture", PI_SUBAGENT_SHELL_READY_DELAY_MS: "0" }, async () => {
          const { details: spawn } = await execute("subagent", { agent: "reader", task: "inspect" });
          assert.equal(spawn.status, "started");
          const { sessionFile, name } = spawn;
          const sessionId = getSessionId(sessionFile);
          assert.ok(sessionId);
          assert.equal(name, "reader");
          assert.deepEqual(resolveNameInRegistry(artifacts, name), { sessionFile, sessionId });
          const child = runningSubagents.get(spawn.id)!;
          assert.equal(child.surface, "pi-subagents:%7");
          assert.equal(child.control?.run, child.id);
          assert.match(readFileSync(spawn.launchScriptFile, "utf8"), /PI_SUBAGENT_CONTROL_RUNTIME=/);
          assert.equal(reservedNames.size, 0);
          assert.equal(sentMessages.length, 0);
          assert.ok(calls.some((args) => args.includes(realpathSync(sessionFile)) && args.includes(child.doneFile!)));
          assert.ok(readFileSync(spawn.launchScriptFile, "utf8").includes(`--session ${shellEscape(sessionFile)}`));
          fs.appendFileSync(sessionFile, `${JSON.stringify(ASSISTANT_MSG)}\n`);
          await complete(0);
          assert.equal(runningSubagents.size, 0);
          assert.equal(sentMessages.length, 1);
          assert.match(sentMessages[0].message.content, /Here is my plan/);
          assert.deepEqual(sentMessages[0].options, { triggerTurn: true, deliverAs: "steer" });

          writeAgentFile(projectAgentsDir, "reader", "name: reader\nbuiltin-tools: [bash]");
          const { details: resume } = await execute("subagent_message", { name, message: "continue" });
          assert.equal(resume.status, "started");
          assert.equal(resume.sessionFile, sessionFile);
          assert.equal(resume.sessionId, sessionId);
          const next = runningSubagents.get(resume.id)!;
          assert.equal(next.surface, "%8");
          assert.equal(next.control?.run, next.id);
          assert.notEqual(next.control?.run, child.control?.run);
          assert.notEqual(next.doneFile, child.doneFile);
          assert.equal(reservedResumeSessions.size, 0);
          const script = readFileSync(resume.launchScriptFile, "utf8");
          assert.match(script, /PI_SUBAGENT_CONTROL_RUNTIME=/);
          assert.ok(script.includes(`--session ${shellEscape(sessionFile)}`));
          assert.ok(script.includes(`PI_SUBAGENT_BUILTIN_TOOLS=${shellEscape("read")}`));
          assert.ok(script.includes("--no-extensions --no-builtin-tools"));
          await complete(7);
          assert.equal(runningSubagents.size, 0);
          assert.equal(sentMessages.length, 2);
          assert.equal(sentMessages[1].message.details.exitCode, 7);
          assert.match(sentMessages[1].message.content, /Resumed session exited with code 7/);
          assert.doesNotMatch(sentMessages[1].message.content, /Here is my plan/);
          assert.deepEqual(calls.filter((args) => args.includes("kill-pane")), [
            ["-L", "pi-subagents", "kill-pane", "-t", "%7"], ["kill-pane", "-t", "%8"],
          ]);
        });
      } finally {
        mock.fire("session_shutdown", ctx);
        __tmuxTransportTest__.set(null);
      }
    }));
  });

  it("renders subagent_result with the captured registry after ctx goes stale", async () => {
    await withFreshInstance((_mod, mock) => {
      const registry = {
        find(provider: string, modelId: string) {
          return provider === "test-provider" && modelId === "registry-model" ? { contextWindow: 1000 } : undefined;
        },
      };
      const { ctx, stale } = createInvalidatableCtx(registry);
      mock.fire("session_start", ctx);
      const renderer = mock.renderers.get("subagent_result");
      assert.ok(renderer, "expected subagent_result renderer to be registered");

      stale.value = true;
      assert.match(renderResult(renderer, "registry-model"), /25\.0%\/1k/);

      mock.fire("session_shutdown", ctx);
      assert.match(renderResult(renderer, "registry-model"), /25\.0%\/1k/);
    });
  });

  it("falls back to the static context window table before session_start", async () => {
    await withFreshInstance((_mod, mock) => {
      const renderer = mock.renderers.get("subagent_result");
      assert.ok(renderer, "expected subagent_result renderer to be registered");
      // claude-* maps to 200k in the static table: 250 / 200000 = 0.1%.
      assert.match(renderResult(renderer, "claude-test"), /0\.1%\/200k/);
    });
  });

  it("skips async result delivery after session_shutdown and contains stale API errors", async () => {
    await withFreshInstance((mod, mock) => {
      const deliver = mod.__test__.deliverSubagentMessage;
      const message = { customType: "subagent_result", content: "done", display: true, details: {} };
      const options = { triggerTurn: true, deliverAs: "steer" };

      const { ctx } = createInvalidatableCtx(undefined);
      mock.fire("session_start", ctx);
      deliver(mock.api, message, options);
      assert.deepEqual(mock.sent, [{ message, options }]);

      const throwingApi = {
        sendMessage() {
          throw new Error("This extension ctx is stale after session replacement or reload.");
        },
      };
      assert.doesNotThrow(() => deliver(throwingApi, message, options));

      mock.fire("session_shutdown", ctx);
      let calls = 0;
      deliver({ sendMessage() { calls++; } }, message, options);
      deliver(mock.api, message, options);
      assert.equal(calls, 0);
      assert.equal(mock.sent.length, 1);
    });
  });
});

describe("subagent startup delay", () => {
  it("defaults to 500ms when no env var is set", () => {
    const testApi = (subagentsModule as any).__test__;
    assert.ok(testApi, "expected subagents test helpers to be exported");
    assert.equal(typeof testApi.getShellReadyDelayMs, "function");

    const original = process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS;
    delete process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS;
    try {
      assert.equal(testApi.getShellReadyDelayMs(), 500);
    } finally {
      if (original == null) delete process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS;
      else process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS = original;
    }
  });

  it("uses PI_SUBAGENT_SHELL_READY_DELAY_MS when it is set", () => {
    const testApi = (subagentsModule as any).__test__;
    assert.ok(testApi, "expected subagents test helpers to be exported");
    assert.equal(typeof testApi.getShellReadyDelayMs, "function");

    const original = process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS;
    process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS = "2500";
    try {
      assert.equal(testApi.getShellReadyDelayMs(), 2500);
    } finally {
      if (original == null) delete process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS;
      else process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS = original;
    }
  });
});
describe("subagents widget rendering", () => {
  it("keeps every rendered line within a very narrow width", () => {
    const testApi = (subagentsModule as any).__test__;
    assert.ok(testApi, "expected subagents test helpers to be exported");
    assert.equal(typeof testApi.renderSubagentWidgetLines, "function");

    const originalNow = Date.now;
    Date.now = () => 1_000_000;
    try {
      const lines = testApi.renderSubagentWidgetLines([
        {
          id: "a1",
          name: "A",
          task: "",
          surface: "s1",
          startTime: 1_000_000 - 13_000,
          sessionFile: "sess1",
          statusState: createStatusState({ source: "pi", startTimeMs: 1_000_000 - 13_000 }),
        },
        {
          id: "a2",
          name: "B",
          task: "",
          surface: "s2",
          startTime: 1_000_000 - 21_000,
          sessionFile: "sess2",
          statusState: createStatusState({ source: "pi", startTimeMs: 1_000_000 - 21_000 }),
        },
        {
          id: "a3",
          name: "C",
          task: "",
          surface: "s3",
          startTime: 1_000_000 - 27_000,
          sessionFile: "sess3",
          statusState: createStatusState({ source: "pi", startTimeMs: 1_000_000 - 27_000 }),
        },
      ], 16);

      assert.deepEqual(
        lines.map((line: string) => visibleWidth(line)),
        [16, 16, 16, 16, 16],
      );
    } finally {
      Date.now = originalNow;
    }
  });

  it("identifies AGY as an external running harness without Pi activity precision", () => {
    const testApi = (subagentsModule as any).__test__;
    const startTime = Date.now() - 5_000;
    const lines = testApi.renderSubagentWidgetLines([{
      id: "agy-1",
      name: "Scout",
      agent: "scout",
      cli: "agy",
      task: "",
      surface: "s1",
      startTime,
      sessionFile: "result.json",
      interactive: false,
      statusState: createStatusState({ source: "agy", startTimeMs: startTime }),
    }], 80).join("\n").replace(/\x1b\[[0-9;]*m/g, "");
    assert.match(lines, /Scout \(scout · agy\)/);
    assert.match(lines, /running 5s/);
    assert.doesNotMatch(lines, /active|waiting|stalled/);
  });

  it("shows one logical chain row with active target index, harness, and model", () => {
    const testApi = (subagentsModule as any).__test__;
    const startTime = Date.now() - 5_000;
    const lines = testApi.renderSubagentWidgetLines([{
      id: "attempt-2",
      name: "Scout",
      agent: "scout",
      cli: "pi",
      chainTarget: { controllerId: "chain-1", index: 2, count: 3, harness: "pi", model: "cursor/gemini" },
      task: "",
      surface: "s1",
      startTime,
      sessionFile: "session.jsonl",
      interactive: false,
      statusState: createStatusState({ source: "pi", startTimeMs: startTime }),
    }], 120).join("\n").replace(/\x1b\[[0-9;]*m/g, "");
    assert.match(lines, /Scout \(scout · target 2\/3 · pi · cursor\/gemini\)/);
  });

  it("truncates the right-hand status instead of overflowing when it alone is too wide", () => {
    const testApi = (subagentsModule as any).__test__;
    assert.ok(testApi, "expected subagents test helpers to be exported");
    assert.equal(typeof testApi.borderLine, "function");

    const line = testApi.borderLine(" A ", " 999 msgs (999.9KB) ", 16);
    assert.equal(visibleWidth(line), 16);
  });

  it("handles ultra-narrow widths without exceeding the width contract", () => {
    const testApi = (subagentsModule as any).__test__;
    assert.ok(testApi, "expected subagents test helpers to be exported");
    assert.equal(typeof testApi.renderSubagentWidgetLines, "function");

    const widths = [0, 1, 2];
    for (const width of widths) {
      const startTime = Date.now() - 5_000;
      const lines = testApi.renderSubagentWidgetLines([
        {
          id: "a1",
          name: "A",
          task: "",
          surface: "s1",
          startTime,
          sessionFile: "sess1",
          statusState: createStatusState({ source: "pi", startTimeMs: startTime }),
        },
      ], width);

      for (const line of lines) {
        assert.ok(
          visibleWidth(line) <= width,
          `expected line width <= ${width}, got ${visibleWidth(line)} for ${JSON.stringify(line)}`,
        );
      }
    }
  });
});

describe("subagent display helpers", () => {
  const testApi = (subagentsModule as any).__test__;

  describe("formatTokens", () => {
    it("renders raw counts below 1k, 1 decimal below 10k, rounded k above", () => {
      assert.equal(testApi.formatTokens(850), "850");
      assert.equal(testApi.formatTokens(3200), "3.2k");
      assert.equal(testApi.formatTokens(45000), "45k");
    });
  });

  describe("contextWindowFor", () => {
    it("maps known model families and returns undefined otherwise", () => {
      assert.equal(testApi.contextWindowFor("claude-sonnet-4-6"), 200_000);
      assert.equal(testApi.contextWindowFor("gemini-2.5-pro"), 1_000_000);
      assert.equal(testApi.contextWindowFor("some-unknown-model"), undefined);
      assert.equal(testApi.contextWindowFor(null), undefined);
    });
  });

  describe("resolveContextWindow", () => {
    const models = [
      { id: "claude-opus-5-5", provider: "anthropic", contextWindow: 1_000_000 },
      { id: "claude-opus-5-5", provider: "amazon-bedrock", contextWindow: 500_000 },
      { id: "claude-sonnet-4-6", provider: "anthropic", contextWindow: 0 },
      { id: "custom-model", provider: "local", contextWindow: 32_000 },
    ];
    const registry = {
      find: (provider: string, id: string) => models.find((m) => m.provider === provider && m.id === id),
      getAll: () => models,
    };

    it("uses find(provider, model) when the provider is known", () => {
      assert.equal(testApi.resolveContextWindow("claude-opus-5-5", "amazon-bedrock", registry), 500_000);
      assert.equal(testApi.resolveContextWindow("claude-opus-5-5", "anthropic", registry), 1_000_000);
    });

    it("falls back to the first id match when provider is missing or find misses", () => {
      assert.equal(testApi.resolveContextWindow("claude-opus-5-5", null, registry), 1_000_000);
      assert.equal(testApi.resolveContextWindow("custom-model", "other", registry), 32_000);
    });

    it("falls back to contextWindowFor when registry is absent or has no valid match", () => {
      assert.equal(testApi.resolveContextWindow("claude-opus-5-5", "anthropic", undefined), 200_000);
      assert.equal(testApi.resolveContextWindow("gemini-2.5-pro", "google", registry), 1_000_000);
      // Non-positive registry window is ignored.
      assert.equal(testApi.resolveContextWindow("claude-sonnet-4-6", "anthropic", registry), 200_000);
    });

    it("ignores registry errors and continues to the next step", () => {
      const throwingFind = { find: () => { throw new Error("boom"); }, getAll: () => models };
      assert.equal(testApi.resolveContextWindow("custom-model", "local", throwingFind), 32_000);
      const throwingAll = { find: () => { throw new Error("boom"); }, getAll: () => { throw new Error("boom"); } };
      assert.equal(testApi.resolveContextWindow("claude-opus-5-5", "anthropic", throwingAll), 200_000);
    });

    it("returns undefined for unknown models with no registry", () => {
      assert.equal(testApi.resolveContextWindow("some-unknown-model", null, undefined), undefined);
      assert.equal(testApi.resolveContextWindow(null, null, registry), undefined);
    });

    it("yields a 1.0M gauge for anthropic/claude-opus-5-5 with a real-shaped registry", () => {
      // Mirrors pi's bundled registry entry: anthropic/claude-opus-5-5 contextWindow 1000000.
      const window = testApi.resolveContextWindow("claude-opus-5-5", "anthropic", registry);
      assert.equal(window, 1_000_000);
      assert.equal(testApi.formatContextUsage(282_000, window), "28.2%/1.0M");
    });
  });

  describe("formatContextUsage", () => {
    it("shows a percent gauge when the window is known", () => {
      assert.equal(testApi.formatContextUsage(36_000, 200_000), "18.0%/200k");
      assert.equal(testApi.formatContextUsage(500_000, 1_000_000), "50.0%/1.0M");
    });

    it("falls back to a window-less ctx label when unknown", () => {
      assert.equal(testApi.formatContextUsage(37_000, undefined), "37k ctx");
    });
  });

  describe("formatUsageSegments", () => {
    it("emits arrow/cache/cost segments, skipping zero fields", () => {
      const segs = testApi.formatUsageSegments({
        model: "claude-sonnet-4-6",
        toolCount: 3,
        inputTokens: 3200,
        outputTokens: 890,
        cacheReadTokens: 45000,
        cacheWriteTokens: 0,
        contextTokens: 7000,
        cost: 0.042,
      });
      assert.deepEqual(segs, ["↑3.2k", "↓890", "R45k", "$0.042"]);
    });

    it("returns an empty list when there is no usage", () => {
      assert.deepEqual(
        testApi.formatUsageSegments({
          model: null,
          toolCount: 0,
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          contextTokens: 0,
          cost: 0,
        }),
        [],
      );
    });
  });

  describe("model-chain result presentation", () => {
    it("names the winner and bounded prior exhaustion without exposing failed resume", () => {
      const attempts = [
        { targetIndex: 1, targetCount: 2, harness: "agy", model: "gemini", elapsed: 2, outcome: "exhausted", exhaustionReason: "terminal HTTP 429" },
        { targetIndex: 2, targetCount: 2, harness: "pi", model: "openai/luna", elapsed: 3, outcome: "succeeded" },
      ];
      const success = testApi.resolveChainResultPresentation({
        name: "scout",
        task: "inspect",
        summary: "winner output",
        exitCode: 0,
        elapsed: 5,
        chainAttempts: attempts,
        chainWinnerIndex: 1,
        resumeSupported: true,
      }, "scout");
      assert.match(success, /target 2\/2 \(pi openai\/luna\)/);
      assert.match(success, /1\/2 agy gemini: exhausted \(terminal HTTP 429\)/);
      assert.match(success, /Follow up with subagent_message/);

      const exhausted = testApi.resolveChainResultPresentation({
        name: "scout",
        task: "inspect",
        summary: "failed",
        errorMessage: "all exhausted",
        exitCode: 1,
        elapsed: 5,
        chainAttempts: attempts.map((attempt: any) => ({ ...attempt, outcome: "exhausted", exhaustionReason: "resource exhausted" })),
        resumeSupported: false,
      }, "scout");
      assert.match(exhausted, /every model-chain target was exhausted/);
      assert.match(exhausted, /not resumable/);
      assert.doesNotMatch(exhausted, /Follow up/);
    });
  });

  describe("widgetIcon", () => {
    it("maps active/running to a glyph and waiting/starting to another", () => {
      const strip = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, "");
      assert.equal(strip(testApi.widgetIcon("active")), "⟳");
      assert.equal(strip(testApi.widgetIcon("running")), "⟳");
      assert.equal(strip(testApi.widgetIcon("stalled")), "⟳");
      assert.equal(strip(testApi.widgetIcon("waiting")), "○");
      assert.equal(strip(testApi.widgetIcon("starting")), "○");
    });
  });
});

describe("tmux.ts", () => {
  describe("shellEscape", () => {
    it("wraps in single quotes", () => {
      assert.equal(shellEscape("hello"), "'hello'");
    });

    it("escapes single quotes", () => {
      assert.equal(shellEscape("it's"), "'it'\\''s'");
    });

    it("handles empty string", () => {
      assert.equal(shellEscape(""), "''");
    });

    it("handles special characters", () => {
      const input = 'echo "hello $world" && rm -rf /';
      const escaped = shellEscape(input);
      assert.ok(escaped.startsWith("'"));
      assert.ok(escaped.endsWith("'"));
      // Inside single quotes, everything is literal
      assert.ok(escaped.includes("$world"));
    });
  });
});

// ── Headless RPC-mode subagents ──

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const saved: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) restoreEnvVar(key, value);
  }
}

async function withEnvAsync<T>(vars: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const saved: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of Object.entries(saved)) restoreEnvVar(key, value);
  }
}

function recordTmux(respond: (args: string[]) => string = () => "") {
  const calls: string[][] = [];
  __tmuxTransportTest__.set({
    sync(args) {
      calls.push(args);
      return respond(args);
    },
  });
  return calls;
}

describe("headless detached tmux surface", () => {
  beforeEach(() => __tmuxTransportTest__.set(null));

  it("parses plain and socket-qualified handles", () => {
    assert.deepEqual(parseSurfaceHandle("%12"), { socket: null, pane: "%12" });
    assert.deepEqual(parseSurfaceHandle("pi-subagents:%3"), { socket: "pi-subagents", pane: "%3" });
  });

  it("keeps split-handle argv byte-identical for every primitive", async () => {
    const calls = recordTmux((args) => (args[0] === "split-window" ? "%21\n" : "screen"));
    try {
      assert.equal(createSurfaceSplit("x", "right", "%1"), "%21");
      sendCommand("%21", "echo hi");
      readScreen("%21", 7);
      await readScreenAsync("%21", 9, { joinWrapped: true });
      closeSurface("%21");
      submitText("%21", "text", (args) => {
        calls.push(args);
        return "";
      });
      assert.deepEqual(calls.slice(0, 6), [
        ["split-window", "-d", "-h", "-t", "%1", "-P", "-F", "#{pane_id}"],
        ["send-keys", "-t", "%21", "-l", "echo hi"],
        ["send-keys", "-t", "%21", "Enter"],
        ["capture-pane", "-p", "-t", "%21", "-S", "-7"],
        ["capture-pane", "-p", "-J", "-t", "%21", "-S", "-9"],
        ["kill-pane", "-t", "%21"],
      ]);
      assert.deepEqual(calls[7].slice(0, 2), ["paste-buffer", "-p"]);
      assert.equal(calls[7].at(-1), "%21");
      assert.equal(calls.some((args) => args.includes("-L")), false);
    } finally {
      __tmuxTransportTest__.set(null);
    }
  });

  it("routes every detached-handle primitive to the private socket", async () => {
    const calls = recordTmux((args) => (args.includes("new-session") ? "%5\n" : ""));
    try {
      const surface = createDetachedSurface("My Scout: v1.2");
      assert.equal(surface, "pi-subagents:%5");
      const [create] = calls;
      assert.deepEqual(create.slice(0, 5), ["-L", "pi-subagents", "new-session", "-d", "-s"]);
      assert.match(create[5], /^my-scout-v1-2-[0-9a-f]{8}$/);
      assert.deepEqual(create.slice(6), ["-P", "-F", "#{pane_id}"]);

      sendCommand(surface, "echo hi");
      readScreen(surface, 7);
      await readScreenAsync(surface, 9);
      closeSurface(surface);
      submitText(surface, "text", (args) => {
        calls.push(args);
        return "";
      });
      tagSurface(surface, { sessionPath: "/tmp/child.jsonl", doneFile: "/tmp/id.code" });
      for (const args of calls.slice(1)) {
        assert.deepEqual(args.slice(0, 2), ["-L", "pi-subagents"], `expected socket routing for ${args.join(" ")}`);
        assert.equal(args.includes("pi-subagents:%5"), false);
      }
      assert.deepEqual(calls.at(-1), [
        "-L", "pi-subagents",
        "set-option", "-p", "-t", "%5", "@pi_subagent_session", resolve("/tmp/child.jsonl"),
        ";", "set-option", "-p", "-t", "%5", "@pi_subagent_done", "/tmp/id.code",
      ]);
      assert.equal(calls.some((args) => args[2] === "select-layout"), false);
    } finally {
      __tmuxTransportTest__.set(null);
    }
  });

  it("reports a missing private server as a vanished pane but other probe failures as unknown", async () => {
    const noServer = Object.assign(new Error("Command failed"), {
      stderr: "no server running on /tmp/tmux-501/pi-subagents\n",
    });
    __tmuxTransportTest__.set({ sync() { throw noServer; } });
    try {
      assert.equal(await __pollForExitTest__.surfaceExists("pi-subagents:%5"), false);
      assert.equal(await __pollForExitTest__.surfaceExists("%5"), null);
      __tmuxTransportTest__.set({ sync() { throw new Error("permission denied"); } });
      assert.equal(await __pollForExitTest__.surfaceExists("pi-subagents:%5"), null);
    } finally {
      __tmuxTransportTest__.set(null);
    }
  });

  it("makes subagents available with only the tmux binary and names installing tmux", () => {
    withEnv({ TMUX: undefined }, () => {
      assert.equal(isMuxAvailable(), isCommandAvailable("tmux"));
    });
    assert.match(muxSetupHint(), /Install tmux/);
    assert.match(muxSetupHint(), /tmux -L pi-subagents attach/);
  });

  describe("findLiveTaggedPane", { skip: !isCommandAvailable("tmux") }, () => {
    function lookup(
      env: string | undefined,
      responses: Record<string, string | Error>,
      sessionPath = "/tmp/headless-child.jsonl",
    ) {
      const calls: string[][] = [];
      __tmuxTransportTest__.set({
        sync(args) {
          calls.push(args);
          const key = args[0] === "-V" ? "version" : args[0] === "-L" ? "private" : "attached";
          const response = responses[key] ?? "";
          if (response instanceof Error) throw response;
          return response;
        },
      });
      try {
        return { result: withEnv({ TMUX: env }, () => findLiveTaggedPane(sessionPath)), calls };
      } finally {
        __tmuxTransportTest__.set(null);
      }
    }
    const row = (pane: string, tag: string, done = "", dead = "0") => `${pane}\t${dead}\t${tag}\t${done}\n`;

    it("finds tagged panes on the attached server and on the private socket", () => {
      const attached = lookup("/tmp/tmux-test/default,1,0", {
        version: "tmux 3.8",
        attached: row("%7", "/tmp/other.jsonl") + row("%8", "/tmp/headless-child.jsonl"),
      });
      assert.deepEqual(attached.result, { status: "found", surface: "%8" });

      const detached = lookup(undefined, {
        version: "tmux 3.8",
        private: row("%2", "/tmp/headless-child.jsonl"),
      });
      assert.deepEqual(detached.result, { status: "found", surface: "pi-subagents:%2" });
      assert.equal(detached.calls.some((args) => args[0] === "list-panes"), false, "no attached query without $TMUX");
    });

    it("distinguishes legacy done tags from socket runs without inferring legacy from absence", () => {
      const id = createQuestionId();
      const session = "/tmp/headless-child.jsonl";
      const find = (tag: string) => lookup(undefined, {
        version: "tmux 3.8", private: row("%2", session, tag),
      }).result;
      const base = { status: "found", surface: "pi-subagents:%2" };
      assert.deepEqual(find(`/tmp/subagent-done/${id}.code`), { ...base, legacy: true });
      assert.deepEqual(find(`/tmp/subagent-done/${id}.socket.code`), { ...base, controlRun: id });
      assert.deepEqual(find("/tmp/subagent-done/bad.code"), base);
      assert.deepEqual(find(""), base);
    });

    it("treats completed or dead tagged panes as absent", () => {
      const dir = createTestDir();
      try {
        const doneFile = join(dir, "id.code");
        writeFileSync(doneFile, "0\n");
        const finished = lookup(undefined, {
          version: "tmux 3.8",
          private: row("%2", "/tmp/headless-child.jsonl", doneFile) + row("%3", "/tmp/headless-child.jsonl", "", "1"),
        });
        assert.deepEqual(finished.result, { status: "absent" });
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("treats a missing private server as absent and transport failures as unknown", () => {
      const noServer = Object.assign(new Error("failed"), {
        stderr: "error connecting to /tmp/tmux-501/pi-subagents (No such file or directory)\n",
      });
      assert.deepEqual(lookup(undefined, { version: "tmux 3.8", private: noServer }).result, { status: "absent" });
      assert.equal(lookup(undefined, { version: "tmux 3.8", private: new Error("boom") }).result.status, "unknown");
      assert.equal(
        lookup("/tmp/tmux-test/default,1,0", { version: "tmux 3.8", attached: new Error("lost server") }).result.status,
        "unknown",
      );
      assert.equal(lookup(undefined, { version: "tmux 2.9a" }).result.status, "unknown");
    });
  });
});

describe("surface selection and background profiles", () => {
  const testApi = (subagentsModule as any).__test__;

  it("selects detached without $TMUX, detached background spawns inside tmux, and split otherwise", () => {
    const select = testApi.selectSurfaceKind;
    assert.equal(select({ purpose: "spawn", attached: false }), "detached");
    assert.equal(select({ purpose: "resume", attached: false }), "detached");
    assert.equal(select({ purpose: "spawn", attached: true }), "split");
    assert.equal(select({ purpose: "spawn", attached: true, background: false }), "split");
    assert.equal(select({ purpose: "spawn", attached: true, background: true }), "detached");
    assert.equal(select({ purpose: "resume", attached: true, background: true }), "split");
    withEnv({ TMUX: undefined }, () => assert.equal(select({ purpose: "spawn" }), "detached"));
    withEnv({ TMUX: "/tmp/tmux-test/default,1,0" }, () => assert.equal(select({ purpose: "spawn" }), "split"));
  });

  it("parses background as an optional YAML boolean and diagnoses other values", () => {
    const on = parseAgentDefinition(`---\nname: bg\nbackground: true\n---\nbody`, "/tmp/bg.md", "global");
    assert.equal(on.agent?.background, true);
    const unset = parseAgentDefinition(`---\nname: plain\n---\nbody`, "/tmp/plain.md", "global");
    assert.equal(unset.agent?.background, undefined);
    const invalid = parseAgentDefinition(`---\nname: bad\nbackground: "yes"\n---\nbody`, "/tmp/bad.md", "global");
    assert.equal(invalid.agent, null);
    assert.ok(invalid.diagnostics.some((entry) => entry.field === "background" && /YAML boolean/.test(entry.message)));
    const chain = parseAgentDefinition(
      `---\nname: chained\nbackground: true\nmodel-chain:\n  - cli: pi\n    model: a/b\n  - cli: pi\n    model: c/d\n---\nbody`,
      "/tmp/chained.md",
      "global",
    );
    assert.deepEqual(chain.diagnostics, []);
    assert.equal(chain.agent?.background, true);
  });
});

describe("maxConcurrent cap", () => {
  const testApi = (subagentsModule as any).__test__;

  it("parses an optional positive integer and rejects other values naming the key", () => {
    assert.equal(parseStatusConfig({ status: { enabled: true } }).maxConcurrent, undefined);
    assert.equal(parseStatusConfig({ status: { enabled: true }, maxConcurrent: 3 }).maxConcurrent, 3);
    for (const value of [0, -1, 1.5, "2", null, true]) {
      assert.throws(
        () => parseStatusConfig({ status: { enabled: true }, maxConcurrent: value }),
        /maxConcurrent must be a positive integer/,
      );
    }
  });

  it("is inert when unset and counts running plus in-flight launches when set", () => {
    assert.equal(testApi.runningSubagents.size, 0);
    const unlimited = [1, 2, 3].map(() => testApi.reserveLaunchSlot(undefined));
    assert.ok(unlimited.every((slot: any) => !("error" in slot)));
    assert.equal(testApi.inFlightLaunches, 0);

    const first = testApi.reserveLaunchSlot(2);
    const second = testApi.reserveLaunchSlot(2);
    const third = testApi.reserveLaunchSlot(2);
    assert.ok(!("error" in first) && !("error" in second));
    assert.match(third.error, /maxConcurrent 2/);
    first.release();
    first.release();
    assert.equal(testApi.inFlightLaunches, 1);
    testApi.runningSubagents.set("busy", { id: "busy", name: "busy" });
    try {
      assert.match(testApi.reserveLaunchSlot(2).error, /2 of maxConcurrent 2/);
    } finally {
      testApi.runningSubagents.delete("busy");
      second.release();
    }
    assert.equal(testApi.inFlightLaunches, 0);
  });

  it("rejects an over-cap spawn and resume before any pane is created", async () => {
    await withIsolatedAgentEnv(async ({ projectDir, projectAgentsDir }) => {
      writeAgentFile(projectAgentsDir, "inspector", "name: inspector\nbuiltin-tools: [read]");
      const parentSession = join(projectDir, "parent.jsonl");
      writeFileSync(parentSession, '{"type":"session","id":"test-session"}\n');
      const ctx = createMockContext(projectDir, true);
      ctx.sessionManager.getSessionFile = () => parentSession;

      const sessionPath = join(projectDir, "finished-child.jsonl");
      writeFileSync(sessionPath, '{"type":"session","id":"child-session"}\n');
      writeSubagentLoadout(sessionPath, {
        version: 1,
        capabilityMode: "extension-grants",
        agent: "inspector",
        builtinTools: ["read"],
        extensionPaths: [],
        grantSpawning: false,
        model: null,
        thinking: null,
        systemPromptMode: null,
        identity: null,
        spawnable: null,
        autoExit: true,
        cwd: projectDir,
        agentDir: projectDir,
      });
      registerName(join(projectDir, "artifacts", "test-session"), "done-child", {
        sessionFile: sessionPath,
        sessionId: "child-session",
      });

      const tmuxCalls = recordTmux(() => {
        throw new Error("no pane may be created over the cap");
      });
      testApi.setOrphanPaneOpsForTest({ find: () => ({ status: "absent" }), send() { throw new Error("no steer"); } });
      testApi.setLaunchCapForTest(1);
      testApi.runningSubagents.set("busy", { id: "busy", name: "busy", sessionFile: "/tmp/busy.jsonl" });
      try {
        const { api, registeredTools } = createMockExtensionApi();
        (subagentsModule as any).default(api);
        const spawnTool = registeredTools.find((tool) => tool.name === "subagent");
        const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");

        const spawned = await spawnTool.execute(
          "cap-spawn",
          { agent: "inspector", task: "look" },
          undefined,
          undefined,
          ctx,
        );
        assert.equal(spawned.details?.status, "over-cap");
        assert.match(spawned.content[0].text, /maxConcurrent 1/);

        const resumed = await messageTool.execute(
          "cap-resume",
          { name: "done-child", message: "Continue" },
          undefined,
          undefined,
          ctx,
        );
        assert.equal(resumed.details?.status, "over-cap");
        assert.deepEqual(tmuxCalls, []);
        assert.equal(testApi.inFlightLaunches, 0);
        assert.equal(testApi.reservedNames.size, 0);
      } finally {
        testApi.runningSubagents.delete("busy");
        testApi.setLaunchCapForTest(undefined);
        testApi.setOrphanPaneOpsForTest(null);
        __tmuxTransportTest__.set(null);
      }
    });
  });
});

describe("orphan steering guard", () => {
  const testApi = (subagentsModule as any).__test__;

  async function runMessage(d: string, name: string, message: string) {
    const { api, registeredTools } = createMockExtensionApi();
    (subagentsModule as any).default(api);
    const messageTool = registeredTools.find((tool) => tool.name === "subagent_message");
    return messageTool.execute("orphan", { name, message }, undefined, undefined, createMockContext(d, true));
  }

  function registerPiChild(d: string, name: string): string {
    const sessionPath = join(d, `${name}.jsonl`);
    writeFileSync(sessionPath, '{"type":"session","id":"child-session"}\n');
    registerName(join(d, "artifacts", "test-session"), name, { sessionFile: sessionPath, sessionId: "child-session" });
    return sessionPath;
  }

  it("steers a verified legacy pane from an earlier parent instead of resuming", async () => {
    const d = createTestDir();
    const sent: Array<[string, string]> = [];
    const looked: string[] = [];
    const tmuxCalls = recordTmux(() => {
      throw new Error("no new pane");
    });
    try {
      const sessionPath = registerPiChild(d, "orphan-child");
      testApi.setOrphanPaneOpsForTest({
        find(path: string) {
          looked.push(path);
          return { status: "found", surface: "pi-subagents:%9", legacy: true };
        },
        send(surface: string, text: string) {
          sent.push([surface, text]);
        },
      });
      const result = await runMessage(d, "orphan-child", "keep\n  going");
      assert.deepEqual(looked, [sessionPath]);
      assert.deepEqual(sent, [["pi-subagents:%9", "keep going"]]);
      assert.equal(result.details?.status, "submitted");
      assert.equal(result.details?.orphan, true);
      assert.match(result.content[0].text, /will NOT be delivered to this session automatically/);
      assert.equal(testApi.runningSubagents.size, 0);
      assert.deepEqual(tmuxCalls, []);
    } finally {
      testApi.setOrphanPaneOpsForTest(null);
      __tmuxTransportTest__.set(null);
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("refuses to resume when the live-pane lookup is unknown", async () => {
    const d = createTestDir();
    const tmuxCalls = recordTmux(() => {
      throw new Error("no new pane");
    });
    try {
      registerPiChild(d, "unknown-child");
      testApi.setOrphanPaneOpsForTest({
        find: () => ({ status: "unknown", error: "server unreachable" }),
        send() { throw new Error("must not steer"); },
      });
      const result = await runMessage(d, "unknown-child", "Continue");
      assert.equal(result.details?.status, "unknown");
      assert.match(result.content[0].text, /Cannot safely resume "unknown-child".*server unreachable.*Retry/s);
      assert.equal(testApi.runningSubagents.size, 0);
      assert.deepEqual(tmuxCalls, []);
    } finally {
      testApi.setOrphanPaneOpsForTest(null);
      __tmuxTransportTest__.set(null);
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("continues to the existing resume path when no tagged pane is live", async () => {
    const d = createTestDir();
    try {
      registerPiChild(d, "absent-child");
      testApi.setOrphanPaneOpsForTest({ find: () => ({ status: "absent" }), send() { throw new Error("must not steer"); } });
      const result = await runMessage(d, "absent-child", "Continue");
      // The existing resume path runs and refuses on the missing sandbox snapshot.
      assert.match(result.content[0].text, /no sandbox snapshot found/);
    } finally {
      testApi.setOrphanPaneOpsForTest(null);
      rmSync(d, { recursive: true, force: true });
    }
  });

  it("refuses to steer a live AGY orphan and leaves in-process children to the in-memory paths", async () => {
    const d = createTestDir();
    try {
      const stateFile = join(d, "agy-state.json");
      writeFileSync(stateFile, "{}");
      registerName(join(d, "artifacts", "test-session"), "agy-orphan", { harness: "agy", stateFile });
      testApi.setOrphanPaneOpsForTest({
        find: () => ({ status: "found", surface: "%4" }),
        send() { throw new Error("must not steer AGY"); },
      });
      const result = await runMessage(d, "agy-orphan", "Continue");
      assert.equal(result.details?.status, "unsupported");
      assert.match(result.content[0].text, /still running in tmux pane %4/);

      let lookedUp = false;
      testApi.setOrphanPaneOpsForTest({
        find: () => { lookedUp = true; return { status: "found", surface: "%4" }; },
        send() { throw new Error("must not steer"); },
      });
      const sessionPath = join(d, "mine.jsonl");
      testApi.runningSubagents.set("mine", { id: "mine", name: "other-name", sessionFile: sessionPath });
      try {
        assert.equal(await testApi.guardLiveOrphan("mine", { sessionFile: sessionPath, sessionId: null }, "hi"), null);
        assert.equal(lookedUp, false);
      } finally {
        testApi.runningSubagents.delete("mine");
      }
    } finally {
      testApi.setOrphanPaneOpsForTest(null);
      rmSync(d, { recursive: true, force: true });
    }
  });
});

describe("RPC status, widget, and notify", () => {
  const testApi = (subagentsModule as any).__test__;

  function fakeCtx(mode: "rpc" | "tui") {
    const widgets: any[] = [];
    const statuses: Array<[string, string | undefined]> = [];
    const notes: Array<[string, string | undefined]> = [];
    const ctx = {
      mode,
      hasUI: true,
      ui: {
        setWidget(key: string, content: any, options?: any) { widgets.push({ key, content, options }); },
        setStatus(key: string, text: string | undefined) { statuses.push([key, text]); },
        notify(message: string, type?: string) { notes.push([message, type]); },
      },
    };
    return { ctx, widgets, statuses, notes };
  }

  function running(id: string, extra: Record<string, unknown> = {}) {
    const startTime = Date.now();
    return {
      id,
      name: id,
      task: "",
      agent: "scout",
      surface: "pi-subagents:%1",
      startTime,
      sessionFile: `/tmp/${id}.jsonl`,
      interactive: false,
      statusState: createStatusState({ source: "pi", startTimeMs: startTime }),
      ...extra,
    };
  }

  it("bounds and sanitizes transcript pages, keeps partial UTF-8 lines and skips oversized records", async () => {
    const dir = createTestDir();
    const file = createSessionFile(dir, [SESSION_HEADER]);
    const line = (content: any) => JSON.stringify({ type: "message", message: { role: "assistant", content } }) + "\n";
    const bytes = Buffer.from(line("last 🚀"));
    try {
      await withEnvAsync({ XDG_RUNTIME_DIR: dir }, async () => {
        const binding = reservePiBinding(file, createQuestionId());
        const stop = await servePiControl(binding, SESSION_HEADER.id, () => "rejected");
        try {
          const access = humanAccess({}, "parent", binding)!;
          const read = (offset = 0) => readTranscript(binding, access.verify(), offset);
          fs.appendFileSync(file, "{bad}\n" + line([
            { type: "thinking", text: "private" }, { type: "image", data: "private" },
            { type: "text", text: "public\x1b]52;abc\x07\u202e" },
          ]));
          fs.appendFileSync(file, bytes.subarray(0, -6));
          const first = read();
          assert.deepEqual(first.messages, [{ role: "assistant", text: "public\ufffd]52;abc\ufffd\ufffd" }]);
          assert.equal(read(first.cursor).cursor, first.cursor);
          fs.appendFileSync(file, bytes.subarray(-6));
          const second = read(first.cursor);
          assert.deepEqual(second.messages, [{ role: "assistant", text: "last 🚀" }]);
          fs.appendFileSync(file, line("x".repeat(9000)) + line("y".repeat(70000)) + line("trailing"));
          const capped = read(second.cursor);
          assert.equal(capped.messages[0].text.length, 8192);
          assert.ok(capped.more && capped.truncated);
          const huge = read(capped.cursor);
          assert.equal(huge.cursor - capped.cursor, 65536);
          assert.ok(huge.more && huge.truncated);
          assert.deepEqual(read(huge.cursor).messages, [{ role: "assistant", text: "trailing" }]);
          assert.throws(() => read(Number.MAX_SAFE_INTEGER));
          const other = join(dir, "foreign");
          fs.renameSync(file, other);
          writeFileSync(file, JSON.stringify(SESSION_HEADER) + "\n" + line("foreign"));
          assert.throws(() => read());
          fs.unlinkSync(file);
          symlinkSync(other, file);
          assert.throws(() => read());
          fs.unlinkSync(file);
          fs.renameSync(other, file);
        } finally { stop(); }
      });
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });

  it("binds direct commands to the live parent, run and question without model or resume fallback", async () => {
    const dir = createTestDir();
    const file = createSessionFile(dir, [SESSION_HEADER]);
    const run = createQuestionId();
    const questionId = createQuestionId();
    const { api, registeredCommands, sentMessages, sentUserMessages } = createMockExtensionApi();
    const handlers: Record<string, Function> = {};
    api.on = (event: string, handler: Function) => { handlers[event] = handler; };
    // Shutdown invalidates module state; keep this fixture independent of
    // the v1 widget/notification fixtures below.
    const countKey = Symbol.for("pi-subagents/running-children-count");
    const previousCount = (globalThis as any)[countKey];
    const instance = await import(new URL("../pi-extension/subagents/index.ts?human-command-test", import.meta.url).href);
    const testApi = instance.__test__;
    instance.default(api);
    const command = registeredCommands.find(c => c.name === "subagent-control");
    const { ctx, statuses } = fakeCtx("rpc");
    let session = "parent";
    const manager = { getSessionId: () => session };
    const busy = { ...ctx, sessionManager: manager, isIdle: () => false, hasPendingMessages: () => true };
    handlers.session_start({}, busy);
    const target = { name: "fixture", run };
    const steer = { ...target, op: "steer", text: "continue" };
    const answer = { ...target, op: "answer", text: "yes", questionId };
    let seq = 0;
    async function send(fields: object) {
      const id = "test." + ++seq;
      await command.handler(JSON.stringify({ v: 1, id, ...fields }), busy);
      const replies = statuses.filter(([key, text]) => key === "subagent-control" && text)
        .map(([, text]) => JSON.parse(text!));
      return replies.find(reply => reply.id === id);
    }
    try {
      await withEnvAsync({ XDG_RUNTIME_DIR: dir }, async () => {
        const binding = reservePiBinding(file, run);
        const abort = new AbortController();
        const calls: string[] = [];
        const close = await servePiControl(binding, SESSION_HEADER.id, input => {
          calls.push(input.text);
          if (input.text === "lost") abort.abort();
          return input.type === "answer" ? "delivered" : "submitted";
        });
        const child: any = running(run, {
          name: target.name, control: binding, sessionFile: file, abortController: abort,
          human: humanAccess(manager, session, binding),
        });
        testApi.runningSubagents.set(run, child);
        try {
          for (const bad of [{ ...steer, path: file }, { ...steer, v: 2 }, { ...steer, text: "" },
            { ...target, op: "read", cursor: -1 }, { ...steer, op: "resume" }, { ...answer, questionId: "" }]) {
            assert.equal((await send(bad)).status, "invalid");
          }
          await command.handler("{bad", busy);
          assert.equal(JSON.parse(statuses.at(-2)![1]!).status, "invalid");
          assert.deepEqual(handlers.input({ text: "/subagent-control\t{}", source: "rpc" }), { action: "handled" });
          session = "another";
          assert.deepEqual((await send({ op: "list" })).running, []);
          assert.equal((await send(steer)).status, "unavailable");
          session = "parent";
          const previous = statuses.length;
          await command.handler("", { ...busy, sessionManager: { ...manager } });
          assert.equal(statuses.length, previous);
          assert.equal((await send({ ...steer, name: "other" })).status, "unavailable");
          assert.equal((await send({ ...steer, run: createQuestionId() })).status, "unavailable");
          assert.equal((await send(answer)).status, "rejected");
          assert.deepEqual(calls, []);
          const replay = JSON.stringify({ v: 1, id: "once", ...steer });
          await command.handler(replay, busy);
          await command.handler(replay, busy);
          assert.equal(JSON.parse(statuses.at(-2)![1]!).status, "rejected");
          const pending = { id: questionId, text: "ok?", answerSubmitted: false, confirmationPending: false };
          child.pendingQuestion = pending;
          assert.equal((await send(steer)).status, "rejected");
          const [one, two] = await Promise.all([send(answer), send(answer)]);
          assert.deepEqual([one.status, two.status], ["delivered", "rejected"]);
          assert.equal(one.questionId, questionId);
          assert.equal((await send(answer)).status, "rejected");
          const next = createQuestionId();
          child.pendingQuestion = { ...pending, id: next, answerSubmitted: false };
          assert.equal((await send(answer)).status, "rejected");
          const lost = { ...answer, questionId: next, text: "lost" };
          assert.equal((await send(lost)).status, "unconfirmed");
          child.abortController = new AbortController();
          assert.equal((await send(lost)).status, "rejected");
          assert.deepEqual(calls, ["continue", "yes", "lost"]);
          assert.deepEqual(sentUserMessages, []);
          assert.deepEqual(sentMessages, []);
          const before = statuses.length;
          const inflight = command.handler("", busy);
          handlers.session_shutdown({}, busy);
          await inflight;
          assert.equal(statuses.length, before);
        } finally { close(); }
      });
    } finally {
      testApi.runningSubagents.clear();
      handlers.session_start({}, busy); // replace the shutdown-aborted global watcher signal
      (globalThis as any)[countKey] = previousCount;
      testApi.setLatestCtxForTest(null);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("emits string lines and versioned JSON only on change and clears when idle", () => {
    const { ctx, widgets, statuses } = fakeCtx("rpc");
    testApi.setLatestCtxForTest(ctx);
    try {
      testApi.runningSubagents.set("a", running("a"));
      testApi.runningSubagents.set("b", running("b", { cli: "claude", agent: undefined }));
      testApi.updateWidget();
      testApi.updateWidget();
      assert.equal(widgets.length, 1);
      assert.equal(statuses.length, 1);
      assert.deepEqual(widgets[0].content, ["Subagents: 2 running", "- a (scout): starting", "- b (claude): starting"]);
      assert.ok(widgets[0].content.every((line: string) => typeof line === "string" && !/\x1b/.test(line)));
      assert.equal(statuses[0][0], "subagents");
      assert.deepEqual(JSON.parse(statuses[0][1]!), {
        v: 1,
        running: [
          { name: "a", agent: "scout", state: "starting", sessionFile: "/tmp/a.jsonl" },
          { name: "b", state: "starting" },
        ],
      });

      testApi.runningSubagents.delete("b");
      testApi.updateWidget();
      assert.equal(widgets.length, 2);
      assert.equal(statuses.length, 2);

      testApi.runningSubagents.delete("a");
      testApi.updateWidget();
      testApi.updateWidget();
      assert.deepEqual(widgets.at(-1), { key: "subagent-status", content: undefined, options: undefined });
      assert.deepEqual(statuses.at(-1), ["subagents", undefined]);
      assert.equal(widgets.length, 3);
      assert.equal(statuses.length, 3);
    } finally {
      testApi.runningSubagents.clear();
      testApi.setLatestCtxForTest(null);
    }
  });

  it("keeps the TUI component widget and emits no RPC status in TUI mode", () => {
    const { ctx, widgets, statuses } = fakeCtx("tui");
    testApi.setLatestCtxForTest(ctx);
    try {
      testApi.runningSubagents.set("a", running("a"));
      testApi.updateWidget();
      assert.equal(widgets.length, 1);
      assert.equal(typeof widgets[0].content, "function");
      assert.deepEqual(statuses, []);
    } finally {
      testApi.runningSubagents.clear();
      testApi.updateWidget();
      testApi.setLatestCtxForTest(null);
    }
  });

  it("notifies once per subagent_result in RPC mode only", () => {
    const { api } = createMockExtensionApi();
    const rpc = fakeCtx("rpc");
    testApi.setLatestCtxForTest(rpc.ctx);
    try {
      testApi.deliverSubagentMessage(api, {
        customType: "subagent_result",
        content: "done",
        display: true,
        details: { name: "a", exitCode: 0 },
      });
      testApi.deliverSubagentMessage(api, {
        customType: "subagent_result",
        content: "failed",
        display: true,
        details: { name: "b", exitCode: 1, interrupted: true },
      });
      testApi.deliverSubagentMessage(api, {
        customType: "subagent_status",
        content: "status",
        display: true,
        details: {},
      });
      assert.deepEqual(rpc.notes, [
        ['Subagent "a" finished.', "info"],
        ['Subagent "b" failed.', "error"],
      ]);

      const tui = fakeCtx("tui");
      testApi.setLatestCtxForTest(tui.ctx);
      testApi.deliverSubagentMessage(api, {
        customType: "subagent_result",
        content: "done",
        display: true,
        details: { name: "a", exitCode: 0 },
      });
      assert.deepEqual(tui.notes, []);
    } finally {
      testApi.setLatestCtxForTest(null);
    }
  });
});

describe("parent exit keeps children running", () => {
  const testApi = (subagentsModule as any).__test__;

  function runningEntry(id: string) {
    const startTime = Date.now();
    return {
      id,
      name: id,
      task: "",
      surface: "pi-subagents:%7",
      startTime,
      sessionFile: `/tmp/${id}.jsonl`,
      interactive: false,
      statusState: createStatusState({ source: "pi", startTimeMs: startTime }),
    };
  }

  it("leaves the pane open when the watcher is aborted by session shutdown", async () => {
    const closed: string[] = [];
    const controller = new AbortController();
    const running = runningEntry("abort-keep");
    testApi.runningSubagents.set(running.id, running);
    const result = await testApi.watchSubagent(
      running,
      controller.signal,
      async (_surface: string, signal: AbortSignal) => {
        controller.abort();
        if (signal.aborted) throw new Error("Aborted while waiting for subagent to finish");
        return { reason: "sentinel", exitCode: 0 };
      },
      (surface: string) => closed.push(surface),
    );
    assert.equal(result.error, "cancelled");
    assert.deepEqual(closed, []);
    assert.equal(testApi.runningSubagents.has(running.id), false);
  });

  it("still closes the pane after an unexpected watcher error", async () => {
    const closed: string[] = [];
    const running = runningEntry("error-close");
    testApi.runningSubagents.set(running.id, running);
    const result = await testApi.watchSubagent(
      running,
      new AbortController().signal,
      async () => { throw new Error("boom"); },
      (surface: string) => closed.push(surface),
    );
    assert.match(result.summary, /boom/);
    assert.deepEqual(closed, ["pi-subagents:%7"]);
  });
});
