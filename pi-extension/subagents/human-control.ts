// Registration-free client protocol. A request never supplies a local path,
// session id, pane, or socket. Only the launching parent creates a handle.
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, type BigIntStats } from "node:fs";
import { verifiedPiOwner, type PiBinding } from "./pi-control-binding.ts";
import { MAX_CONTROL_BYTES } from "./pi-control.ts";
import { isQuestionId } from "./question-protocol.ts";

type Target = { name: string; run: string };
export type HumanRequest = { v: 1; id: string } & (
  | { op: "list" }
  | (Target & { op: "read"; cursor?: number })
  | (Target & { op: "steer"; text: string })
  | (Target & { op: "answer"; questionId: string; text: string })
);

export function parseHumanRequest(args: string): { id: string | null; request?: HumanRequest } {
  if (Buffer.byteLength(args) > MAX_CONTROL_BYTES) return { id: null };
  let value;
  try { value = JSON.parse(args); } catch { return { id: null }; }
  const id = value?.id;
  if (typeof id !== "string" || !/^[a-zA-Z0-9._-]{1,64}$/.test(id)) return { id: null };
  if (value.v !== 1) return { id };
  const size = Object.keys(value).length;
  if (value.op === "list" && size === 3) return { id, request: value };
  if (!isQuestionId(value.run) || typeof value.name !== "string" || !value.name.trim()) return { id };
  if (value.op === "read" && (size === 5 ||
      (size === 6 && Number.isSafeInteger(value.cursor) && value.cursor >= 0))) return { id, request: value };
  if (typeof value.text === "string" && value.text.trim() &&
      ((value.op === "steer" && size === 6) ||
       (value.op === "answer" && size === 7 && isQuestionId(value.questionId)))) return { id, request: value };
  return { id };
}

// Keep newlines as data (JSON escapes them); never render terminal, C1 or
// directional control characters, even from a tool result or display name.
export function displayText(text: string): string {
  return text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "\ufffd");
}

function fileIdentity(stat: BigIntStats): string {
  if (!stat.isFile() || stat.nlink !== 1n || stat.uid !== BigInt(process.getuid!())) throw new Error("Unsafe transcript");
  return `${stat.dev}:${stat.ino}:${stat.birthtimeNs}`;
}

export function humanAccess(manager: object, parentId: string, binding: PiBinding) {
  // Pi standalone creates the file only on its first persisted turn. Other
  // launches pin it now. Failure disables this surface, not the existing run.
  let identity: string | undefined;
  try {
    const stat = lstatSync(binding.session, { bigint: true, throwIfNoEntry: false });
    if (stat) identity = fileIdentity(stat);
    else if (binding.sessionId) return;
  } catch { return; }
  return {
    manager, parentId, binding, writes: new Set<string>(),
    verify() {
      const stat = lstatSync(binding.session, { bigint: true, throwIfNoEntry: false });
      const current = stat && fileIdentity(stat);
      if (identity && identity !== current) throw new Error("Replaced transcript");
      const { sessionId } = verifiedPiOwner(binding);
      identity = current;
      return { sessionId, identity };
    },
  };
}

const PAGE_BYTES = 64 * 1024;

function messageFromLine(line: Buffer) {
  let entry;
  try { entry = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(line)); } catch { return; }
  const message = entry?.message;
  if (entry?.type !== "message" || !["user", "assistant", "toolResult"].includes(message?.role)) return;
  const content = message.content;
  const text = typeof content === "string" ? content : Array.isArray(content)
    ? content.filter(block => block?.type === "text" && typeof block.text === "string").map(block => block.text).join("\n")
    : "";
  if (text) return { role: message.role as string, text: displayText(text) };
}

// A byte cursor points to the next record, not arbitrary JSON embedded in a
// record. A huge line can span pages; discard through its newline, never
// reinterpret an interior suffix. Keep an incomplete ordinary line for retry.
export function readTranscript(binding: PiBinding, owner: { sessionId: string; identity?: string }, cursor = 0) {
  const messages: { role: string; text: string }[] = [];
  if (!owner.identity && cursor === 0) return { messages, cursor, more: false, truncated: false };
  const fd = openSync(binding.session, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = fstatSync(fd, { bigint: true });
    if (fileIdentity(stat) !== owner.identity || cursor > stat.size) throw new Error("Stale transcript");
    const buffer = Buffer.allocUnsafe(PAGE_BYTES + 1);
    const header = buffer.subarray(0, readSync(fd, buffer, 0, PAGE_BYTES, 0));
    const newline = header.indexOf(10);
    if (newline < 0) throw new Error("No session header");
    const first = JSON.parse(header.toString("utf8", 0, newline));
    if (first?.type !== "session" || first.id !== owner.sessionId) throw new Error("Wrong session");
    const start = Math.max(cursor, newline + 1);
    const data = buffer.subarray(0, readSync(fd, buffer, 0, buffer.length, start - 1));
    let offset = 1;
    let budget = 8192;
    let truncated = data[0] !== 10;
    while (offset < data.length && budget && messages.length < 32) {
      const end = data.indexOf(10, offset);
      if (end < 0) {
        if (offset === 1 && data.length === buffer.length) {
          truncated = true;
          offset = data.length;
        }
        break;
      }
      if (data[offset - 1] === 10) {
        const message = messageFromLine(data.subarray(offset, end));
        if (message) {
          if (message.text.length > budget && messages.length) break;
          if (message.text.length > budget) truncated = true;
          message.text = message.text.slice(0, budget);
          budget -= message.text.length;
          messages.push(message);
        }
      }
      offset = end + 1;
    }
    const next = start + offset - 1;
    return { messages, cursor: next, more: next > start && next < stat.size, truncated };
  } finally { closeSync(fd); }
}
