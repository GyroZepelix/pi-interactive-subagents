// Local launch side effects only. The orchestrator preflights the loadout,
// reserves names and slots, and applies the approved sandbox before submission.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { clearUnreadQuestion } from "./local-control.ts";
import { CONTROL_RUNTIME_ENV, reservePiBinding } from "./pi-control-binding.ts";
import { getSubagentActivityFile } from "./activity.ts";
import { completionSuffix, sendLongCommand, shellEscape, tagSurface, type SurfaceKind } from "./tmux.ts";

/**
 * Wait long enough for a freshly created pane to finish shell startup.
 *
 * Some environments do extra shell-init work before the prompt is ready
 * (for example direnv/devenv), so the delay is configurable for users who hit
 * dropped commands. Keep the historical default at 500ms.
 */
export function getShellReadyDelayMs(): number {
  const raw = process.env.PI_SUBAGENT_SHELL_READY_DELAY_MS?.trim();
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 500;
}

export function waitForShell(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, getShellReadyDelayMs()));
}

/**
 * Choose where a child pane goes. A new spawn uses the private detached
 * server when the parent has no tmux client or its profile sets
 * `background: true`; a resume is detached only without a tmux client
 * (inside tmux a resume always splits). Everything else splits as before.
 */
export function selectSurfaceKind(options: {
  purpose: "spawn" | "resume";
  background?: boolean;
  attached?: boolean;
}): SurfaceKind {
  const attached = options.attached ?? !!process.env.TMUX;
  if (!attached) return "detached";
  if (options.purpose === "spawn" && options.background === true) return "detached";
  return "split";
}

/**
 * Best-effort pane tag recording the child's session (or AGY state) path and
 * completion file, so a later parent can detect a still-live child and steer
 * it instead of resuming a second process on the same session.
 */
export function tagChildSurface(surface: string, sessionPath: string, doneFile?: string): void {
  try {
    tagSurface(surface, { sessionPath, doneFile });
  } catch {
    // Tagging needs tmux 3.0+; a failed tag must never break the launch.
  }
}

/**
 * Per-launch exit-code file written by the launch script (`completionSuffix`)
 * and consumed by `pollForExit`. Every launch and resume uses a fresh id, so a
 * leftover file can never finish a later run. Creates the parent directory.
 */
export function prepareSubagentDoneFile(artifactDir: string, launchId: string): string {
  const doneFile = join(artifactDir, "subagent-done", `${launchId}.code`);
  mkdirSync(dirname(doneFile), { recursive: true });
  return doneFile;
}

export function newSessionPath(cwd: string, agentDir: string): string {
  const safePath = `--${cwd.replace(/^[/\\]/, "").replace(/[/\\:]/g, "-")}--`;
  const sessionDir = join(agentDir, "sessions", safePath);
  if (!existsSync(sessionDir)) {
    mkdirSync(sessionDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 23) + "Z";
  const uuid = randomUUID();
  return join(sessionDir, `${timestamp}_${uuid}.jsonl`);
}

export function prepareActivityFile(artifactDir: string, id: string): string {
  const activityFile = getSubagentActivityFile(artifactDir, id);
  mkdirSync(dirname(activityFile), { recursive: true });
  return activityFile;
}

type ArtifactKind = "sysprompt" | "default-append" | "task" | "message";

export function buildArtifactPath(opts: {
  artifactDir: string;
  subdir: "context" | "subagent-resume";
  name: string;
  fallbackName: string;
  kind: ArtifactKind;
  uniqueId: string;
  now?: Date;
}): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(opts.uniqueId)) {
    throw new Error("Artifact unique ID contains unsupported characters");
  }
  const safeName = opts.name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const timestamp = (opts.now ?? new Date())
    .toISOString()
    .replace(/[:.]/g, "-")
    .slice(0, 23);
  return join(
    opts.artifactDir,
    opts.subdir,
    `${safeName || opts.fallbackName}-${opts.kind}-${timestamp}-${opts.uniqueId}.md`,
  );
}

function piCommandArgs(sessionFile: string, sandboxArgs: readonly string[]) {
  const restricted = process.env.PI_SUBAGENT_TREE
    ? ["--no-approve", "--no-mcp", "--no-prompt-templates", "--no-context-files"] : [];
  return ["pi", ...restricted, "--session", shellEscape(sessionFile), ...sandboxArgs];
}

interface PiCommand {
  model?: string | null;
  id: string;
  name: string;
  agent?: string | null;
  surface: string;
  sessionFile: string;
  artifactDir: string;
  activityFile: string;
  sandboxArgs: readonly string[];
  agentDir: string;
  capabilityEnvironment: readonly string[];
  autoExit: boolean;
  cwd: string | null;
}

export function sendPiSpawn(options: PiCommand & {
  chainAttempt?: boolean;
  taskDelivery: "direct" | "artifact";
  fullTask: string;
}) {
  const {
    id, name, agent, surface, sessionFile, artifactDir, activityFile, sandboxArgs,
    agentDir, capabilityEnvironment, autoExit, cwd, taskDelivery, fullTask,
  } = options;
  const parts = piCommandArgs(sessionFile, sandboxArgs);
  // Build env prefix: subagent identity + config dir propagation + spawn allowlist
  const envParts: string[] = [];

  if (agentDir) {
    envParts.push(`PI_CODING_AGENT_DIR=${shellEscape(agentDir)}`);
  }
  envParts.push(...capabilityEnvironment);
  if (process.env.PI_SUBAGENT_TREE) envParts.push(`PI_SUBAGENT_TARGET_MODEL=${shellEscape(options.model ?? "")}`);
  envParts.push(`PI_SUBAGENT_NAME=${shellEscape(name)}`);
  if (agent) {
    envParts.push(`PI_SUBAGENT_AGENT=${shellEscape(agent)}`);
  }
  // The prepared snapshot carries the resolved auto-exit (Pi defaults applied).
  if (autoExit) {
    envParts.push(`PI_SUBAGENT_AUTO_EXIT=1`);
  }
  envParts.push(`PI_SUBAGENT_SESSION=${shellEscape(sessionFile)}`);
  envParts.push(`PI_SUBAGENT_ID=${shellEscape(id)}`);
  envParts.push(`PI_SUBAGENT_ACTIVITY_FILE=${shellEscape(activityFile)}`);
  envParts.push(`PI_SUBAGENT_SURFACE=${shellEscape(surface)}`);
  if (!options.chainAttempt) {
    envParts.push(`${CONTROL_RUNTIME_ENV}=${shellEscape(process.env.XDG_RUNTIME_DIR ?? "")}`);
  }
  const envPrefix = envParts.join(" ") + " ";

  // Pass the task to the sub-agent. Profile skills are discoverable through
  // `--skill` flags in the sandbox and are never invoked at startup.
  // Only full-context fork mode gets a direct task argument because it already
  // inherits the parent conversation. Blank-session modes use artifact-backed
  // handoff so the wrapper instructions arrive as the initial user message.
  let taskArg: string;
  if (taskDelivery === "direct") {
    taskArg = fullTask;
  } else {
    const artifactPath = buildArtifactPath({
      artifactDir,
      subdir: "context",
      name,
      fallbackName: "subagent",
      kind: "task",
      uniqueId: id,
    });
    mkdirSync(dirname(artifactPath), { recursive: true });
    writeFileSync(artifactPath, fullTask, "utf8");
    taskArg = `@${artifactPath}`;
  }

  parts.push(shellEscape(taskArg));

  const cdPrefix = cwd ? `cd ${shellEscape(cwd)} && ` : "";

  const piCommand = cdPrefix + envPrefix + parts.join(" ");
  const doneFile = prepareSubagentDoneFile(artifactDir, options.chainAttempt ? id : `${id}.socket`);
  const control = options.chainAttempt ? undefined : reservePiBinding(sessionFile, id);
  tagChildSurface(surface, sessionFile, doneFile);
  const command = `${piCommand}${completionSuffix(doneFile)}`;
  const launchScriptName = `${(name || "subagent")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "subagent"}-${id}.sh`;
  const launchScriptFile = join(artifactDir, "subagent-scripts", launchScriptName);
  sendLongCommand(surface, command, {
    scriptPath: launchScriptFile,
    scriptPreamble: [
      `# Subagent launch script for ${name}`,
      `# Generated: ${new Date().toISOString()}`,
      `# Session: ${sessionFile}`,
      `# Surface: ${surface}`,
    ].join("\n"),
  });
  return { launchScriptFile, doneFile, control };
}

export function sendPiResume(options: PiCommand & { message: string }) {
  const {
    id, name, agent, surface, sessionFile, artifactDir, activityFile, sandboxArgs,
    agentDir, capabilityEnvironment, autoExit, cwd, message,
  } = options;
  const parts = piCommandArgs(sessionFile, sandboxArgs);
  let resumeMsgFile: string | undefined;
  if (message) {
    resumeMsgFile = buildArtifactPath({
      artifactDir,
      subdir: "subagent-resume",
      name,
      fallbackName: "resume",
      kind: "message",
      uniqueId: id,
    });
    mkdirSync(dirname(resumeMsgFile), { recursive: true });
    writeFileSync(resumeMsgFile, message, "utf8");
    parts.push(shellEscape(`@${resumeMsgFile}`));
  }

  // Build env prefix from the snapshot only. New-mode capability values
  // use the same encoding as initial launch; both modes explicitly
  // override nested-agent inheritance, including deny-all.
  const resumeEnvParts: string[] = [];
  resumeEnvParts.push(`PI_CODING_AGENT_DIR=${shellEscape(agentDir)}`);
  resumeEnvParts.push(...capabilityEnvironment);
  if (process.env.PI_SUBAGENT_TREE) resumeEnvParts.push(`PI_SUBAGENT_TARGET_MODEL=${shellEscape(options.model ?? "")}`);
  if (agent) {
    resumeEnvParts.push(`PI_SUBAGENT_AGENT=${shellEscape(agent)}`);
  }
  resumeEnvParts.push(`PI_SUBAGENT_NAME=${shellEscape(name)}`);
  resumeEnvParts.push(`PI_SUBAGENT_SESSION=${shellEscape(sessionFile)}`);
  resumeEnvParts.push(`PI_SUBAGENT_ID=${shellEscape(id)}`);
  resumeEnvParts.push(`PI_SUBAGENT_ACTIVITY_FILE=${shellEscape(activityFile)}`);
  if (autoExit) {
    resumeEnvParts.push(`PI_SUBAGENT_AUTO_EXIT=1`);
  }
  resumeEnvParts.push(`${CONTROL_RUNTIME_ENV}=${shellEscape(process.env.XDG_RUNTIME_DIR ?? "")}`);
  const resumeEnvPrefix = resumeEnvParts.join(" ") + " ";

  // Resume in the subagent's original cwd so its tools and edits operate
  // where they did before.
  const resumeCdPrefix = cwd ? `cd ${shellEscape(cwd)} && ` : "";

  const doneFile = prepareSubagentDoneFile(artifactDir, `${id}.socket`);
  const control = reservePiBinding(sessionFile, id);
  // A killed orphan may have left an unanswered request for the old run.
  // Clear it only after acquiring exclusive ownership and before child input.
  clearUnreadQuestion({ sessionFile, surface });
  tagChildSurface(surface, sessionFile, doneFile);
  const command = `${resumeCdPrefix}${resumeEnvPrefix}${parts.join(" ")}${completionSuffix(doneFile)}`;
  const launchScriptFile = join(
    artifactDir,
    "subagent-scripts",
    `${name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "resume"}-resume-${Date.now()}.sh`,
  );
  sendLongCommand(surface, command, {
    scriptPath: launchScriptFile,
    scriptPreamble: [
      `# Subagent resume script for ${name}`,
      `# Generated: ${new Date().toISOString()}`,
      `# Session: ${sessionFile}`,
      `# Surface: ${surface}`,
      ...(resumeMsgFile ? [`# Resume message file: ${resumeMsgFile}`] : []),
    ].join("\n"),
  });
  return { launchScriptFile, doneFile, control };
}
