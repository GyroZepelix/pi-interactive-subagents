// One bounded, half-closed Unix stream per command. No retries: losing the
// receipt after writing is indistinguishable from losing it after execution.
import { chmodSync } from "node:fs";
import { createConnection, createServer, type Socket } from "node:net";
import { randomUUID } from "node:crypto";
import type { Request, Update } from "./inference.ts";
import { isQuestionId } from "./question-protocol.ts";
import {
  listenPath, publishPiOwner, releasePiBinding, verifiedEndpoint, type PiBinding,
} from "./pi-control-binding.ts";

export const MAX_CONTROL_BYTES = 64 * 1024;
export const MAX_INFERENCE_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 2500;
export type PiInput = { type: "steer"; text: string } | { type: "answer"; questionId: string; text: string };
type Command = PiInput & { version: 1; run: string; id: string };
type Receipt = "submitted" | "delivered" | "rejected";
export type Delivery = Receipt | "unconfirmed" | "unavailable";

function validCommand(value: any, run: string): value is Command {
  return value?.version === 1 && value.run === run && isQuestionId(value.id) && value.id === value.id.toLowerCase() &&
    typeof value.text === "string" && !!value.text.trim() &&
    ((value.type === "steer" && Object.keys(value).length === 5) ||
      (value.type === "answer" && isQuestionId(value.questionId) && Object.keys(value).length === 6));
}

function readFrame(socket: Socket, limit: number, done: (value: any, bytes: number) => void): void {
  let length = 0;
  const chunks: Buffer[] = [];
  socket.on("data", (chunk: Buffer) => {
    length += chunk.length;
    if (length > limit) socket.destroy();
    else chunks.push(chunk);
  });
  socket.once("end", () => {
    if (socket.destroyed || length > limit) return;
    try {
      done(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks))), length);
    } catch {
      socket.destroy();
    }
  });
}

export async function servePiControl(
  binding: PiBinding, sessionId: string, dispatch: (input: PiInput) => Receipt,
  inference?: (update: Update) => Request,
): Promise<(terminal?: boolean) => void> {
  const path = listenPath(binding);
  const seen = new Set<string>();
  const clients = new Set<Socket>();
  let closed = false;
  const server = createServer({ allowHalfOpen: true }, (socket) => {
    if (closed) return socket.destroy();
    clients.add(socket);
    const timer = setTimeout(() => socket.destroy(), TIMEOUT_MS);
    socket.on("error", () => socket.destroy());
    socket.on("close", () => { clearTimeout(timer); clients.delete(socket); });
    readFrame(socket, inference ? MAX_INFERENCE_BYTES : MAX_CONTROL_BYTES, (cmd, bytes) => {
      if (closed || verifiedEndpoint(binding) !== path) return socket.destroy();
      if (inference && cmd?.type === "inference" && cmd.version === 1 && cmd.run === binding.run && isQuestionId(cmd.id)) {
        try {
          const request = inference(cmd.update);
          socket.end(JSON.stringify({ version: 1, id: cmd.id, run: binding.run, request }));
        } catch { socket.destroy(); }
        return;
      }
      if (bytes > MAX_CONTROL_BYTES || !validCommand(cmd, binding.run)) return socket.destroy();
      let status: Receipt = "rejected";
      // Do not evict even a failed dispatch: a late duplicate must never run.
      if (!seen.has(cmd.id) && seen.size < 16384) {
        seen.add(cmd.id);
        status = dispatch(cmd);
      }
      socket.end(JSON.stringify({ version: 1, run: binding.run, id: cmd.id, status }));
    });
  });
  server.maxConnections = 32;
  const close = (terminal = true) => {
    if (closed) return;
    closed = true;
    for (const socket of clients) if (!socket.writableEnded) socket.destroy();
    server.close();
    // A listener failure or Pi reload is not proof the writer has exited.
    if (terminal) releasePiBinding(binding, "child");
  };
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(path, () => {
      server.off("error", reject);
      server.on("error", () => close(false));
      resolve();
    });
  });
  try {
    chmodSync(path, 0o600);
    publishPiOwner(binding, sessionId);
    server.unref();
    return close;
  } catch (error) {
    server.close();
    throw error;
  }
}

// Inference polls are idempotent by generation, not user input receipts.
// They use the same verified owner, socket and per-exchange run fencing.
export async function pollInference(binding: PiBinding, update: Update): Promise<Request> {
  const path = verifiedEndpoint(binding);
  const id = randomUUID();
  return new Promise((resolve, reject) => {
    const socket = createConnection({ path });
    const timer = setTimeout(() => socket.destroy(), TIMEOUT_MS);
    socket.on("error", () => socket.destroy());
    socket.once("close", () => { clearTimeout(timer); reject(new Error("Inference unavailable")); });
    socket.once("connect", () => {
      try {
        if (verifiedEndpoint(binding) !== path) return socket.destroy();
        socket.end(JSON.stringify({ type: "inference", version: 1, run: binding.run, id, update }));
      } catch { socket.destroy(); }
    });
    readFrame(socket, MAX_INFERENCE_BYTES, reply => {
      if (reply?.version === 1 && reply.run === binding.run && reply.id === id && reply.request) resolve(reply.request);
      else socket.destroy();
    });
  });
}

export async function sendPiControl(
  binding: PiBinding, input: PiInput,
  options: { id?: string; timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<Delivery> {
  const command = { ...input, version: 1, run: binding.run, id: options.id ?? randomUUID() };
  const frame = JSON.stringify(command);
  if (!validCommand(command, binding.run) || Buffer.byteLength(frame) > MAX_CONTROL_BYTES) return "rejected";
  if (options.signal?.aborted) return "unavailable";
  let path: string;
  try { path = verifiedEndpoint(binding); } catch { return "unavailable"; }
  return new Promise((resolve) => {
    let written = false;
    const socket = createConnection({ path });
    const finish = (status: Delivery) => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", failed);
      socket.destroy();
      resolve(status);
    };
    const failed = () => finish(written ? "unconfirmed" : "unavailable");
    const timer = setTimeout(failed, options.timeoutMs ?? TIMEOUT_MS);
    options.signal?.addEventListener("abort", failed, { once: true });
    socket.once("error", failed);
    socket.once("close", failed);
    socket.once("connect", () => {
      try {
        if (options.signal?.aborted || verifiedEndpoint(binding) !== path) return failed();
        written = true;
        socket.end(frame);
      } catch { failed(); }
    });
    readFrame(socket, 1024, (reply) => {
      const expected = input.type === "answer" ? "delivered" : "submitted";
      if (reply?.version !== 1 || reply.run !== binding.run || reply.id !== command.id ||
          Object.keys(reply).length !== 4 || (reply.status !== "rejected" && reply.status !== expected)) return failed();
      finish(reply.status);
    });
  });
}
