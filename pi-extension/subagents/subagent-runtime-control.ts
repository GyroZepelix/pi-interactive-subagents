/**
 * Runtime control extension loaded into subagents.
 * - Shows agent identity + available tools as a styled widget above the editor (toggle with Ctrl+Alt+O)
 * - Provides `ask_question` for flat/native Pi runs; chain attempts omit it to preserve one final delivery
 *
 * Subagents do NOT self-terminate via a tool. Auto-exit agents shut down
 * automatically after Pi reports that the agent is settled; interactive agents
 * end when the human exits the pane.
 *
 * `ask_question` keeps its tool promise pending after atomically publishing a
 * correlated request. Regular Pi accepts answers on its private socket;
 * pre-cutover runs keep their protected input envelope.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Box, Text } from "@earendil-works/pi-tui";
import { Type } from "typebox";
import { writeFileSync } from "node:fs";
import { canonicalSession, CONTROL_RUNTIME_ENV, lookupPiBinding } from "./pi-control-binding.ts";
import { fileURLToPath } from "node:url";
import { CONTROL_TOOLS, SPAWNING_TOOLS, resolveProfileActiveTools } from "./capability-rules.ts";
import { servePiControl } from "./pi-control.ts";
import { installRelay, safeFailure, targetRoute } from "./inference.ts";
import { createSubagentActivityRecorder } from "./activity.ts";
import { parseMcpServerReferences, SUBAGENT_MODEL_CHAIN_ENV } from "./subagent-protocol.ts";
import {
  QUESTION_PROTOCOL_VERSION,
  createQuestionId,
  parseQuestionAnswer,
  questionAcknowledgmentPath,
  questionRequestPath,
  removeMatchingQuestionAcknowledgment,
  removeMatchingQuestionRequest,
  writeQuestionAcknowledgment,
  writeQuestionRequest,
} from "./question-protocol.ts";

export function shouldMarkUserTookOver(agentStarted: boolean): boolean {
  return agentStarted;
}

/**
 * Number of child subagents this session itself still has in flight.
 *
 * When this extension is loaded inside a subagent that can spawn its own
 * children (for example, a coordinator delegating to configured agents), `index.ts` runs in
 * the same process and publishes a live count through a shared process-global
 * symbol. A subagent that spawns children and then writes a "waiting for
 * results" message would otherwise auto-exit the instant that turn ends —
 * killing the session before its children report back. Reading this count lets
 * the settlement handler keep the session open until every child has finished
 * and its result has been delivered.
 *
 * Returns 0 when the spawning tools are not loaded, so non-spawning agents
 * auto-exit exactly as before.
 */
export function runningChildrenCount(): number {
  const fn = (globalThis as any)[Symbol.for("pi-subagents/running-children-count")];
  if (typeof fn !== "function") return 0;
  try {
    const n = fn();
    return typeof n === "number" && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function shouldFinalizeOnAgentSettled(
  _userTookOver: boolean,
  messages: any[] | undefined,
): boolean {
  // Manual input should not strand an auto-exit subagent. If the latest agent
  // turn completed normally, close the session. Escape/abort still leaves it
  // open for inspection or another prompt.
  //
  // stopReason: "error" (e.g. exhausted retries on a provider overload) also
  // returns true — we want to shut down so the parent is woken up — but we
  // pair this with findLatestAssistantError() so the parent learns it was an
  // error, not a clean completion.
  if (messages) {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg?.role === "assistant") {
        return msg.stopReason !== "aborted";
      }
    }
  }

  return true;
}

export interface SubagentErrorInfo {
  errorMessage: string;
  stopReason: "error";
}

/**
 * If the last assistant message in the turn ended with `stopReason: "error"`
 * (typically auto-retry exhausted on an overload / rate limit / server error),
 * return its error info so the parent orchestrator can surface a clear
 * failure instead of silently treating the run as completed.
 *
 * Returns `null` when the latest assistant turn completed normally or was
 * aborted by the user (handled separately by shouldFinalizeOnAgentSettled).
 */
export function findLatestAssistantError(
  messages: any[] | undefined,
): SubagentErrorInfo | null {
  if (!messages) return null;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg?.role !== "assistant") continue;
    if (msg.stopReason !== "error") return null;
    const raw = typeof msg.errorMessage === "string" ? msg.errorMessage.trim() : "";
    return {
      errorMessage: raw || "Subagent agent loop ended with stopReason=error (no errorMessage field).",
      stopReason: "error",
    };
  }
  return null;
}


export function parseDeniedTools(rawValue: string | undefined): string[] {
  return (rawValue ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

// The direct writer is the last control. Require successful factories even
// for providers/hooks with no tools. MCP discovery is asynchronous in Pi;
// never activate indirect/hidden tools just to prove they're registered.
function directReady(pi: ExtensionAPI) {
  const count = Number(process.env.PI_SUBAGENT_ENTRIES ?? "0");
  for (let i = 0; i < count; i++) {
    if (process.env["PI_SUBAGENT_LOADED_" + i] !== "1") return false;
  }
  const references = parseMcpServerReferences(process.env.PI_SUBAGENT_MCP_REFERENCES ?? "[]");
  if (!references || (references.length && process.env.PI_SUBAGENT_MCP_READY !== "1")) return false;
  const tools = pi.getAllTools();
  const active = new Set(pi.getActiveTools());
  const expected = resolveProfileActiveTools(process.env.PI_SUBAGENT_BUILTIN_TOOLS, tools,
    process.env.PI_SUBAGENT_MCP_SUPPORT_TOOLS);
  if (!expected || expected.some(name => !active.has(name))) return false;
  if (tools.some(tool => active.has(tool.name) && tool.sourceInfo.source === "builtin" && !expected.includes(tool.name))) return false;
  if (!CONTROL_TOOLS.every(name => active.has(name) &&
      tools.find(t => t.name === name)?.sourceInfo.path === fileURLToPath(import.meta.url))) return false;
  const spawning = process.env.PI_SUBAGENT_SPAWNING_PATH;
  if (spawning && (process.env.PI_SUBAGENT_SPAWNING_READY !== "1" || !process.env.PI_SUBAGENT_ALLOWED)) return false;
  return SPAWNING_TOOLS.every(name => spawning
    ? active.has(name) && tools.find(t => t.name === name)?.sourceInfo.path === spawning
    : !tools.some(t => t.name === name));
}

export default function (pi: ExtensionAPI) {
  let toolNames: string[] = [];
  let denied: string[] = [];
  let expanded = false;

  // Read subagent identity from env vars (set by parent orchestrator)
  const subagentName = process.env.PI_SUBAGENT_NAME ?? "";
  const subagentAgent = process.env.PI_SUBAGENT_AGENT ?? "";
  const deniedToolsValue = process.env.PI_DENY_TOOLS;
  const autoExit = process.env.PI_SUBAGENT_AUTO_EXIT === "1";
  const modelChainAttempt = process.env[SUBAGENT_MODEL_CHAIN_ENV] === "1";
  const runtime = modelChainAttempt ? undefined : process.env[CONTROL_RUNTIME_ENV];
  const sessionFile = process.env.PI_SUBAGENT_SESSION;
  const run = process.env.PI_SUBAGENT_ID;
  let stopControl: ((terminal?: boolean) => void) | undefined;
  const recorder = createSubagentActivityRecorder({
    runningChildId: process.env.PI_SUBAGENT_ID,
    activityFile: process.env.PI_SUBAGENT_ACTIVITY_FILE,
  });

  function renderWidget(ctx: { ui: { setWidget: Function } }, _theme: any) {
    ctx.ui.setWidget(
      "subagent-tools",
      (_tui: any, theme: any) => {
        const box = new Box(1, 0, (text: string) => theme.bg("toolSuccessBg", text));

        const label = subagentAgent || subagentName;
        const agentTag = label ? theme.bold(theme.fg("accent", `[${label}]`)) : "";

        if (expanded) {
          // Expanded: full tool list + denied
          const countInfo = theme.fg("dim", ` — ${toolNames.length} available`);
          const hint = theme.fg("muted", "  (Ctrl+Alt+O to collapse)");

          const toolList = toolNames
            .map((name: string) => theme.fg("dim", name))
            .join(theme.fg("muted", ", "));

          let deniedLine = "";
          if (denied.length > 0) {
            const deniedList = denied
              .map((name: string) => theme.fg("error", name))
              .join(theme.fg("muted", ", "));
            deniedLine = "\n" + theme.fg("muted", "denied: ") + deniedList;
          }

          const content = new Text(
            `${agentTag}${countInfo}${hint}\n${toolList}${deniedLine}`,
            0,
            0,
          );
          box.addChild(content);
        } else {
          // Collapsed: one-line summary
          const countInfo = theme.fg("dim", ` — ${toolNames.length} tools`);
          const deniedInfo =
            denied.length > 0
              ? theme.fg("dim", " · ") + theme.fg("error", `${denied.length} denied`)
              : "";
          const hint = theme.fg("muted", "  (Ctrl+Alt+O to expand)");

          const content = new Text(`${agentTag}${countInfo}${deniedInfo}${hint}`, 0, 0);
          box.addChild(content);
        }

        return box;
      },
      { placement: "aboveEditor" },
    );
  }

  let targetDenied = false;
  let userTookOver = false;
  let agentStarted = false;
  let latestAgentEndMessages: any[] | undefined;
  let finalized = false;
  interface PendingQuestion {
    id: string;
    sessionFile: string;
    signal?: AbortSignal;
    abortHandler?: () => void;
    resolve(answer: string): void;
    reject(error: Error): void;
  }
  let pendingQuestion: PendingQuestion | null = null;

  function clearPendingQuestion(record: PendingQuestion): void {
    if (record.signal && record.abortHandler) {
      record.signal.removeEventListener("abort", record.abortHandler);
    }
    if (pendingQuestion === record) pendingQuestion = null;
  }

  function abortError(): Error {
    const error = new Error("ask_question was aborted before an answer arrived");
    error.name = "AbortError";
    return error;
  }

  function acceptAnswer(id: string, text: string): boolean {
    const record = pendingQuestion;
    if (!record || record.id !== id || record.signal?.aborted) return false;
    try {
      writeQuestionAcknowledgment(questionAcknowledgmentPath(record.sessionFile), id);
    } catch {
      return false;
    }
    // Consume synchronously before resolving: only this request can win.
    clearPendingQuestion(record);
    recorder.input();
    removeMatchingQuestionRequest(questionRequestPath(record.sessionFile), id);
    record.resolve(text);
    return true;
  }

  pi.on("session_start", async (_event, ctx) => {
    recorder.sessionStart();
    toolNames = pi.getAllTools().map((tool) => tool.name).sort();
    denied = parseDeniedTools(deniedToolsValue);
    renderWidget(ctx, null);
    if (process.env.PI_SUBAGENT_TREE && process.env.PI_SUBAGENT_DIRECT === undefined) {
      // A server-local child has no inference channel. Fail even autonomous
      // attempts before initial input instead of leaving Pi at a login prompt.
      try {
        if (!ctx.model || await targetRoute(ctx.modelRegistry, ctx.model, process.env.PI_SUBAGENT_TARGET_MODEL ?? "") !== "direct") {
          throw new Error();
        }
      } catch {
        targetDenied = true;
        try {
          if (sessionFile) writeFileSync(sessionFile + ".exit", JSON.stringify({
            type: "error", errorMessage: "Target model or account access unavailable", stopReason: "error",
          }));
        } finally { ctx.shutdown(); }
        return;
      }
    }
    if (runtime === undefined) return;
    const binding = sessionFile && lookupPiBinding(sessionFile, runtime);
    const file = ctx.sessionManager.getSessionFile();
    if (!binding || binding.run !== run || !file || canonicalSession(file) !== binding.session) {
      throw new Error("Cannot bind Pi control to this session");
    }
    const selected = process.env.PI_SUBAGENT_DIRECT;
    let inference: ReturnType<typeof installRelay> | undefined;
    if (selected !== undefined) {
      try {
        const model = ctx.model;
        if (!model || !directReady(pi)) throw new Error();
        const route = await targetRoute(ctx.modelRegistry, model, selected);
        if (!route) throw new Error();
        if (route === "relay") inference = installRelay(ctx.modelRegistry, model);
        writeFileSync(`${sessionFile}.route-${run}`, JSON.stringify(route), { flag: "wx", mode: 0o600 });
      } catch {
        ctx.shutdown();
        return;
      }
    }
    const sessionId = ctx.sessionManager.getSessionId();
    stopControl = await servePiControl(binding, sessionId, (input) => {
      const current = ctx.sessionManager.getSessionFile();
      if (finalized || !current || canonicalSession(current) !== binding.session ||
          ctx.sessionManager.getSessionId() !== sessionId) return "rejected";
      if (input.type === "answer") return acceptAnswer(input.questionId, input.text) ? "delivered" : "rejected";
      if (pendingQuestion || parseQuestionAnswer(input.text).private) return "rejected";
      // Pi's ExtensionAPI returns void. This confirms submission only, not
      // queue consumption, provider success or a completed generation.
      pi.sendUserMessage(input.text, { deliverAs: "steer", expandPromptTemplates: false });
      return "submitted";
    }, inference);
  });

  pi.on("input", (event) => {
    if (targetDenied) return { action: "handled" };
    const parsed = parseQuestionAnswer((event as any).text ?? "");
    if (parsed.private) {
      // Contain old envelopes even on socket runs, without allowing the
      // editor to bypass run identity and duplicate-command checks.
      if (runtime === undefined && parsed.answer) acceptAnswer(parsed.answer.id, parsed.answer.answer);
      return { action: "handled" };
    }

    recorder.input();
    // Ignore the initial task message that starts an autonomous subagent.
    // Only ordinary inputs after the first agent run has started count as user takeover.
    if (shouldMarkUserTookOver(agentStarted)) userTookOver = true;
    return { action: "continue" };
  });

  pi.on("before_agent_start", () => {
    recorder.beforeAgentStart();
  });

  pi.on("agent_start", () => {
    agentStarted = true;
    recorder.agentStart();
  });

  pi.on("agent_end", (event) => {
    // agent_end closes one low-level run, but Pi may still retry, compact and
    // recover, or drain queued work. Keep only the latest run outcome and leave
    // the recorder enabled for any subsequent lifecycle events.
    latestAgentEndMessages = (event as any).messages as any[] | undefined;
    recorder.agentEndWaiting();
    if (autoExit) {
      // Reset any recorded manual input marker. Auto-exit is decided by whether
      // the latest agent run completed normally, not by who initiated it.
      userTookOver = false;
    }
  });

  pi.on("agent_settled", (_event, ctx) => {
    if (finalized || !autoExit) return;

    // Never shut down while this session still has work in flight:
    //  - pendingQuestion: an ask_question is pending the orchestrator's reply.
    //  - runningChildrenCount(): this subagent spawned its own children and is
    //    waiting for their results (delivered as steered turns). Exiting now
    //    would strand those children and drop their results.
    //  - ctx.hasPendingMessages(): Pi has accepted steering/follow-up input
    //    that its current loop has not drained yet.
    // A later run can replace latestAgentEndMessages before Pi settles again.
    const hasPendingChildren = runningChildrenCount() > 0;
    const hasPendingMessages = ctx.hasPendingMessages();
    if (
      pendingQuestion ||
      hasPendingChildren ||
      hasPendingMessages ||
      !shouldFinalizeOnAgentSettled(userTookOver, latestAgentEndMessages)
    ) {
      return;
    }

    // Surface a final stopReason: "error" to the parent via the existing .exit
    // sidecar. Transient errors never reach this path because each later
    // agent_end replaces the captured outcome before settlement.
    const errorInfo = findLatestAssistantError(latestAgentEndMessages);
    const sessionFile = process.env.PI_SUBAGENT_SESSION;
    if (errorInfo && sessionFile) {
      try {
        writeFileSync(
          `${sessionFile}.exit`,
          JSON.stringify({
            type: "error",
            errorMessage: process.env.PI_SUBAGENT_DIRECT === undefined ? errorInfo.errorMessage : "Target inference failed",
            stopReason: errorInfo.stopReason,
          }),
        );
      } catch {
        // Best effort — even without the sidecar, watcher's session-file
        // fallback can still recover the errorMessage.
      }
    }

    finalized = true;
    stopControl?.();
    recorder.agentSettledDone();
    ctx.shutdown();
  });

  pi.on("turn_start", (event) => {
    recorder.turnStart((event as any).turnIndex);
  });

  pi.on("turn_end", (event) => {
    recorder.turnEnd((event as any).turnIndex);
  });

  pi.on("before_provider_request", () => {
    recorder.beforeProviderRequest();
  });

  pi.on("after_provider_response", () => {
    recorder.afterProviderResponse();
  });

  if (runtime !== undefined && process.env.PI_SUBAGENT_DIRECT !== undefined) {
    // Sanitize native target errors before Pi persists or renders them too.
    pi.on("message_end", ({ message }) => {
      if (message.role === "assistant" && (message.stopReason === "error" || message.stopReason === "aborted")) {
        return { message: safeFailure(message) };
      }
    });
  }

  pi.on("message_update", (event) => {
    recorder.messageUpdate((event as any).assistantMessageEvent?.type);
  });

  pi.on("tool_execution_start", (event) => {
    recorder.toolExecutionStart((event as any).toolCallId, (event as any).toolName);
  });

  pi.on("tool_call", (event) => {
    recorder.toolCall((event as any).toolCallId, (event as any).toolName);
  });

  pi.on("tool_execution_update", (event) => {
    recorder.toolExecutionUpdate((event as any).toolCallId, (event as any).toolName);
  });

  pi.on("tool_result", (event) => {
    recorder.toolResult((event as any).toolCallId, (event as any).toolName);
  });

  pi.on("tool_execution_end", (event) => {
    recorder.toolExecutionEnd((event as any).toolCallId, (event as any).toolName);
  });

  pi.on("session_shutdown", (event) => {
    stopControl?.(event.reason === "quit");
    const record = pendingQuestion;
    if (record) {
      removeMatchingQuestionRequest(questionRequestPath(record.sessionFile), record.id);
      removeMatchingQuestionAcknowledgment(questionAcknowledgmentPath(record.sessionFile), record.id);
      clearPendingQuestion(record);
      record.reject(abortError());
    }
    recorder.sessionShutdown((event as any).reason);
  });

  // Toggle expand/collapse with Ctrl+Alt+O
  pi.registerShortcut("ctrl+alt+o", {
    description: "Toggle subagent tools widget",
    handler: (ctx) => {
      expanded = !expanded;
      renderWidget(ctx, null);
    },
  });

  if (!modelChainAttempt) pi.registerTool({
    name: "ask_question",
    label: "ask_question",
    description:
      "Ask the orchestrator (the parent agent that spawned you) your open questions and pause until they reply. " +
      "Use this when requirements are ambiguous, a decision would materially affect your work, you're blocked, " +
      "or you need information or confirmation only the orchestrator has. Prefer asking over guessing. " +
      "Your tool call stays pending while you wait; the matching answer is returned as its result, then you continue. " +
      "Only one ask_question call can be pending at a time, so combine every question you have open at this point into one call, numbered Q1, Q2, ... " +
      "Make a later call only for a question that depends on an earlier answer.",
    promptSnippet:
      "Use this tool to ask the orchestrator your clarifying, missing-requirement, preference, or decision questions before continuing — instead of guessing; combine all open questions into one call.",
    promptGuidelines: [
      "Only one ask_question call can be pending at a time; never make parallel ask_question calls.",
      "When several questions are open at the same point, combine them into one ask_question call and number them Q1, Q2, ...",
      "Make a later ask_question call only for a question that depends on the answer to an earlier one.",
      "Prefer this tool over guessing when requirements, preferences, or implementation choices are unclear.",
      "Use it when multiple valid paths exist and the right one depends on the orchestrator's intent.",
      "Give enough context in the question that the orchestrator can answer without re-reading your whole task.",
      "After asking, wait for this tool call to return the orchestrator's answer.",
    ],
    parameters: Type.Object({
      question: Type.String({
        description:
          "Your question, or all of your open questions numbered Q1, Q2, ..., for the orchestrator. Include enough context to answer each directly.",
      }),
    }),
    async execute(_toolCallId, params, signal, _onUpdate, _ctx) {
      const sessionFile = process.env.PI_SUBAGENT_SESSION;
      if (!sessionFile) {
        throw new Error(
          "ask_question is only available in subagent contexts. " +
            "PI_SUBAGENT_SESSION environment variable is not set.",
        );
      }
      if (pendingQuestion) {
        throw new Error("only one ask_question can be pending; combine your questions into one call");
      }
      if (params.question.trim() === "") throw new Error("ask_question requires a non-empty question");
      if (signal?.aborted) throw abortError();

      const id = createQuestionId();
      const requestFile = questionRequestPath(sessionFile);
      const acknowledgmentFile = questionAcknowledgmentPath(sessionFile);
      removeMatchingQuestionAcknowledgment(acknowledgmentFile, id);

      const answer = new Promise<string>((resolve, reject) => {
        const record: PendingQuestion = {
          id,
          sessionFile,
          signal,
          resolve,
          reject,
        };
        record.abortHandler = () => {
          if (pendingQuestion !== record) return;
          removeMatchingQuestionRequest(requestFile, id);
          removeMatchingQuestionAcknowledgment(acknowledgmentFile, id);
          clearPendingQuestion(record);
          reject(abortError());
        };
        pendingQuestion = record;
        signal?.addEventListener("abort", record.abortHandler, { once: true });
      });

      try {
        writeQuestionRequest(requestFile, {
          version: QUESTION_PROTOCOL_VERSION,
          id,
          name: process.env.PI_SUBAGENT_NAME?.trim() || "subagent",
          agent: process.env.PI_SUBAGENT_AGENT ?? "",
          question: params.question,
        });
        recorder.askQuestion();
      } catch (error) {
        const failure = error instanceof Error ? error : new Error(String(error));
        const record = pendingQuestion;
        if (record?.id === id) {
          clearPendingQuestion(record);
          record.reject(failure);
        }
        await answer.catch(() => undefined);
        throw failure;
      }

      const orchestratorAnswer = await answer;
      return {
        content: [{
          type: "text",
          text: `The orchestrator replied:\n\n${orchestratorAnswer}`,
        }],
        details: { id, question: params.question, answer: orchestratorAnswer },
      };
    },

    renderCall(args, theme) {
      const text =
        theme.fg("toolTitle", theme.bold("ask_question ")) +
        theme.fg("muted", String((args as any).question ?? ""));
      return new Text(text, 0, 0);
    },
  });

}
