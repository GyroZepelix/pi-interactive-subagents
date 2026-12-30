// Pane and sidecar I/O for one local run. No extension registration, running
// map, retry policy, parent messages or session lifecycle hooks live here.
import { existsSync, realpathSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { sendPiControl } from "./pi-control.ts";
import type { PiBinding } from "./pi-control-binding.ts";
import { readSubagentActivityFile, type ActivityReadResult } from "./activity.ts";
import { findLiveTaggedPane, pollForExit, submitText, type LiveTaggedPaneLookup } from "./tmux.ts";
import {
  countSessionEntryLines,
  findLastAssistantMessage,
  findLastAssistantProviderError,
  getNewEntries,
  getSessionId,
  summarizeSessionStats,
} from "./session.ts";
import {
  encodeQuestionAnswer,
  questionAcknowledgmentPath,
  questionRequestPath,
  readQuestionAcknowledgment,
  readQuestionRequest,
  removeMatchingQuestionAcknowledgment,
  removeMatchingQuestionRequest,
} from "./question-protocol.ts";

export interface LocalRun {
  surface: string;
  sessionFile: string;
  control?: PiBinding;
  launchScriptFile?: string;
  activityFile?: string;
  sentinelFile?: string;
  /** Exit-code file written by the launch script after the child exits. */
  doneFile?: string;
}

export function canonicalSessionPath(sessionPath: string): string {
  try {
    return realpathSync(sessionPath);
  } catch {
    return resolve(sessionPath);
  }
}

type Send = (surface: string, text: string) => void;

export const orphanPaneOps: {
  find: (sessionPath: string) => LiveTaggedPaneLookup;
  send: Send;
} = { find: findLiveTaggedPane, send: submitText };

// Each newline would submit a separate turn in the child's editor.
export function flattenMessage(message: string): string {
  return message.replace(/\s*\n\s*/g, " ").trim();
}

export function submitMessage(run: LocalRun, message: string, send: Send = submitText): void {
  send(run.surface, flattenMessage(message));
}

export function submitAnswer(run: LocalRun, id: string, message: string, send: Send = submitText): void {
  send(run.surface, encodeQuestionAnswer(id, message));
}

export async function submitPiInput(
  binding: PiBinding, name: string, text: string, questionId?: string, signal?: AbortSignal,
) {
  const status = await sendPiControl(binding, questionId
    ? { type: "answer", questionId, text }
    : { type: "steer", text }, { signal });
  return describeDelivery(binding.run, name, status, questionId);
}

export function describeDelivery(run: string, name: string, status: Awaited<ReturnType<typeof sendPiControl>>, questionId?: string) {
  const target = questionId ? `question ${questionId} from "${name}"` : `subagent "${name}"`;
  const error = status === "unavailable" || status === "rejected";
  const message = status === "delivered" ? `Answer delivered to ${target}.`
    : status === "submitted" ? `Message submitted to ${target}. Pi accepted the submission, not a completed generation.`
    : status === "unconfirmed" ? `Delivery to ${target} is unconfirmed. Do not resend or terminate automatically; it may still be processed.`
    : `Cannot submit to ${target}: private Pi control ${status}. No fallback or automatic retry.`;
  return {
    content: [{ type: "text" as const, text: message }],
    details: { id: run, name, status, ...(questionId ? { questionId } : {}), ...(error ? { error: message } : {}) },
  };
}

export function readActivity(
  run: LocalRun & { id: string },
  read: typeof readSubagentActivityFile = readSubagentActivityFile,
): ActivityReadResult {
  return run.activityFile ? read(run.activityFile, run.id) : { ok: false, reason: "missing" };
}

export function readQuestion(run: LocalRun) {
  const askFile = questionRequestPath(run.sessionFile);
  if (!existsSync(askFile)) return;
  const request = readQuestionRequest(askFile);
  if (!request) {
    // Atomic publication means an invalid complete payload cannot become valid
    // later. Contain it rather than repeatedly surfacing untrusted content.
    try { unlinkSync(askFile); } catch {}
    return;
  }
  return request;
}

export function dismissRequest(run: LocalRun, id: string): void {
  removeMatchingQuestionRequest(questionRequestPath(run.sessionFile), id);
}

export function clearQuestion(run: LocalRun, id: string): void {
  dismissRequest(run, id);
  removeMatchingQuestionAcknowledgment(questionAcknowledgmentPath(run.sessionFile), id);
}

export function clearUnreadQuestion(run: LocalRun): void {
  const request = readQuestionRequest(questionRequestPath(run.sessionFile));
  if (request) clearQuestion(run, request.id);
}

export function readAnswerId(
  run: LocalRun,
  read: (path: string) => string | null = readQuestionAcknowledgment,
): string | null {
  return read(questionAcknowledgmentPath(run.sessionFile));
}

export function pollRun(
  run: LocalRun,
  signal: AbortSignal,
  onTick: () => void,
  poll: typeof pollForExit = pollForExit,
) {
  return poll(run.surface, signal, {
    interval: 1000,
    sessionFile: run.sessionFile,
    sentinelFile: run.sentinelFile,
    doneFile: run.doneFile,
    onTick,
  });
}

export function readPiOutcome({ sessionFile }: LocalRun) {
  const entries = existsSync(sessionFile) ? getNewEntries(sessionFile, 0) : null;
  return {
    providerError: entries ? findLastAssistantProviderError(entries) : null,
    message: entries ? findLastAssistantMessage(entries) : null,
    stats: existsSync(sessionFile) ? summarizeSessionStats(sessionFile) : null,
    sessionId: existsSync(sessionFile) ? getSessionId(sessionFile) : null,
  };
}

// A continuation can report only the messages appended by the new run.
export function resumeCursor(sessionPath: string, sessionId: string | null | undefined, name: string) {
  return {
    sessionId: sessionId ?? getSessionId(sessionPath) ?? name,
    entryCount: countSessionEntryLines(sessionPath),
  };
}

export function readResumeMessage(sessionPath: string, entryCount: number) {
  return findLastAssistantMessage(getNewEntries(sessionPath, entryCount));
}
