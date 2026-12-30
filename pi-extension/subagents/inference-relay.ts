// Parent only. All children use the same registry-backed handler. A channel
// is a capability, never looked up by an identifier supplied by a child.
import { randomUUID } from "node:crypto";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { AssistantMessage, Context, SimpleStreamOptions } from "@earendil-works/pi-ai";
import { emptyMessage, safeFailure, type Request, type Update } from "./inference.ts";
import { MAX_INFERENCE_BYTES } from "./pi-control.ts";

type Authority = Pick<ExtensionContext, "modelRegistry" | "model">;

function selectedModel({ modelRegistry: registry, model }: Authority, selected: string | null) {
  if (registry.getError()) return;
  if (!selected) return model && registry.find(model.provider, model.id);
  const matches = registry.getAll().filter(m => `${m.provider}/${m.id}` === selected || m.id === selected);
  if (matches.length === 1) return matches[0];
}

// Pass transcript data, not a child-provided Context/options object. Drop
// diagnostics, tool details, provider handles and other side-channel data.
function transcript(messages: Context["messages"]): Context {
  if (!Array.isArray(messages) || !messages.length || Buffer.byteLength(JSON.stringify(messages)) > MAX_INFERENCE_BYTES) throw new Error();
  return { messages: messages.map(message => {
    const { timestamp } = message;
    switch (message.role) {
      case "system": {
        const { sections, toolsAdded, toolsRemoved } = message;
        return { role: message.role, content: message.content, timestamp, sections, toolsAdded, toolsRemoved };
      }
      case "user": return { role: message.role, content: message.content, timestamp };
      case "assistant": return assistant(message);
      case "toolResult": {
        const { toolCallId, toolName, isError } = message;
        return { role: message.role, content: message.content, timestamp, toolCallId, toolName, isError };
      }
      default: throw new Error();
    }
  }) };
}

function assistant(message: AssistantMessage): AssistantMessage {
  const { provider, model, api, timestamp, stopReason } = message;
  const { input, output, totalTokens, cacheRead, cacheWrite, cacheWrite1h, reasoning, cost } = message.usage;
  const usage = { input, output, totalTokens, cacheRead, cacheWrite, cacheWrite1h, reasoning,
    cost: { input: cost.input, output: cost.output, cacheRead: cost.cacheRead, cacheWrite: cost.cacheWrite, total: cost.total } };
  const content = message.content.map(part => {
    switch (part.type) {
      case "text": return { type: part.type, text: part.text, textSignature: part.textSignature };
      case "thinking": return { type: part.type, thinking: part.thinking, thinkingSignature: part.thinkingSignature, redacted: part.redacted };
      case "toolCall": return { type: part.type, id: part.id, name: part.name, arguments: part.arguments,
        thoughtSignature: part.thoughtSignature, namespace: part.namespace };
      default: throw new Error();
    }
  });
  return { role: "assistant", provider, model, api, timestamp, content, usage, stopReason };
}

export function bindInference(ctx: Authority, selected: string | null, thinking: SimpleStreamOptions["reasoning"] | "off" | null,
  verify: () => Promise<unknown>, signal: AbortSignal, grace: number) {
  const registry = ctx.modelRegistry;
  const initial = selectedModel(ctx, selected);
  const epoch = randomUUID();
  let serial = 0;
  let current: AbortController | undefined;
  let update: Update = { epoch, serial };
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const clear = () => {
    clearTimeout(timer);
    if (!update.final) current?.abort();
    current = undefined;
    update = { epoch, serial };
  };
  const close = () => {
    closed = true;
    signal.removeEventListener("abort", close);
    clear();
  };
  signal.addEventListener("abort", close, { once: true });

  async function generate(request: Request, controller: AbortController) {
    const { signal } = controller;
    const denied = emptyMessage(initial ?? { provider: "relay", id: "unknown", api: "relay" }, "Parent inference unavailable");
    try {
      if (!initial || initial.api === "pi-virtual" || request.model?.id !== initial.id || request.model.provider !== initial.provider) return denied;
      await verify();
      signal.throwIfAborted();
      const model = selectedModel({ modelRegistry: registry, model: initial }, selected);
      if (!model || model.id !== initial.id || model.provider !== initial.provider || model.api !== initial.api ||
          !registry.hasConfiguredAuth(model)) return denied;
      const stream = registry.streamSimple(model, transcript(request.messages!), {
        signal, reasoning: thinking && thinking !== "off" ? thinking : undefined,
      });
      for await (const event of stream) {
        signal.throwIfAborted();
        if (event.type === "text_delta") {
          // Coalesce previews instead of queueing unbounded events while offline.
          if ((update.text?.length ?? 0) < 65536) update.text = ((update.text ?? "") + event.delta).slice(0, 65536);
        } else if (event.type === "error") {
          return safeFailure({ ...event.error, model: model.id, provider: model.provider, api: model.api });
        } else if (event.type === "done") {
          const final = assistant(event.message);
          if (final.provider !== model.provider || final.model !== model.id || !["stop", "length", "toolUse"].includes(final.stopReason) ||
              Buffer.byteLength(JSON.stringify(final)) > MAX_INFERENCE_BYTES - 4096) return denied;
          return final;
        }
      }
    } catch { /* No upstream diagnostics cross the boundary. */ }
    return denied;
  }

  return {
    close,
    get closed() { return closed; },
    poll: () => update,
    receive(request: Request) {
      if (closed || signal.aborted || request?.epoch !== epoch || !Number.isSafeInteger(request.serial) ||
          !Number.isSafeInteger(request.settled) || request.settled < 0 || request.serial < serial ||
          request.serial < request.settled || request.serial > request.settled + 1) throw new Error("Invalid inference receipt");
      // Settled is cumulative: completion and cancellation are both terminal.
      // Never restart a serial, even if a request or final receipt went missing.
      if (request.settled >= serial && (current || request.settled !== serial)) {
        clear();
        serial = request.settled;
        update = { epoch, serial };
      }
      if (request.serial > serial) {
        serial = request.serial;
        update = { epoch, serial };
        const controller = current = new AbortController();
        void generate(request, controller).then(final => {
          if (!controller.signal.aborted) update = { epoch, serial, final };
        });
      }
      if (current) {
        clearTimeout(timer);
        timer = setTimeout(close, grace * 1000).unref();
      }
    },
  };
}

export type Inference = ReturnType<typeof bindInference>;
