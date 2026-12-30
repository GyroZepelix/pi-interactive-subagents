// Pi-side adapter. The provider hook is installed only in a remote child
// with a known model and positive evidence of *absent* target credentials.
import type { ModelRegistry } from "@earendil-works/pi-coding-agent";
import { createAssistantMessageEventStream, isContextOverflow, isRetryableAssistantError, type Api, type AssistantMessage, type Context, type Model } from "@earendil-works/pi-ai";
import { isQuestionId as uuid } from "./question-protocol.ts";
import { MAX_INFERENCE_BYTES } from "./pi-control.ts";

type Selection = Pick<Model<Api>, "provider" | "id">;
export type Update = { epoch: string; serial: number; text?: string; final?: AssistantMessage };
export type Request = { epoch: string; serial: number; settled: number; model?: Selection; messages?: Context["messages"] };

export async function targetRoute(registry: ModelRegistry, model: Model<Api>, selected: string) {
  const { provider, id } = model;
  if ((selected && selected !== id && selected !== `${provider}/${id}`) || model.api === "pi-virtual" ||
      registry.getError() || !registry.find(provider, id) || !registry.getProvider(provider)) return;
  const status = registry.getProviderAuthStatus(provider);
  const configured = registry.hasConfiguredAuth(model);
  if (configured && status?.configured) return "direct";
  // In newer Pi, an unresolved stored credential reports configured:false
  // AND source:stored. In older Pi it can report configured:true. Neither
  // is absence. Resolve as well: e.g. a missing models.json $VAR throws.
  if (configured !== false || status?.configured !== false || Object.keys(status).length !== 1 ||
      await registry.getProviderAuth(provider) !== undefined) return;
  const auth = await registry.getApiKeyAndHeaders(model);
  if (!auth.ok || auth.apiKey !== undefined || auth.headers || auth.env || auth.baseUrl || registry.getError()) return;
  return "relay";
}

export function emptyMessage(model: Selection & { api: Api }, errorMessage?: string): AssistantMessage {
  return {
    role: "assistant", provider: model.provider, model: model.id, api: model.api,
    timestamp: Date.now(), content: [], stopReason: errorMessage ? "error" : "pending", errorMessage,
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
  };
}

// Pi recognizes retryable errors and overflows by message. Preserve those
// classes, not an upstream body, request headers, diagnostic or partial tool.
export function safeFailure(error: AssistantMessage) {
  const reason = error.stopReason === "aborted" ? "Canceled" : isContextOverflow(error)
    ? "context_length_exceeded" : isRetryableAssistantError(error)
    ? "Transient provider error: overloaded" : "Inference failed";
  const safe = emptyMessage({ provider: error.provider, id: error.model, api: error.api }, reason);
  if (error.stopReason === "aborted") safe.stopReason = "aborted";
  return safe;
}

// One outstanding turn per Pi. Polls carry cumulative text previews, never
// executable tool deltas. Only an authoritative final can resolve the stream.
export function installRelay(registry: ModelRegistry, model: Model<Api>) {
  const { provider, id, api } = model;
  let serial = 0;
  let settled = 0;
  let pending: ((update: Update) => Request) | undefined;
  registry.registerProvider(provider, {
    api, apiKey: "pi-local-relay-placeholder", models: [model],
    streamSimple(actual, context, options) {
      const stream = createAssistantMessageEventStream();
      const fail = (reason: string, aborted = false) => {
        const error = emptyMessage(model, reason);
        if (aborted) error.stopReason = "aborted";
        stream.push({ type: "error", reason: aborted ? "aborted" : "error", error });
        stream.end();
        return stream;
      };
      if (options?.signal?.aborted) return fail("Canceled", true);
      if (pending || actual.provider !== provider || actual.id !== id || actual.api !== api ||
          Buffer.byteLength(JSON.stringify(context.messages)) > MAX_INFERENCE_BYTES - 4096) return fail("Relay request denied");
      const turn = ++serial;
      let epoch: string | undefined;
      const partial = emptyMessage(model);
      const block = { type: "text" as const, text: "" };
      const finish = () => {
        options?.signal?.removeEventListener("abort", cancel);
        settled = turn;
        pending = undefined;
        if (block.text) stream.push({ type: "text_end", partial, contentIndex: 0, content: block.text });
      };
      const cancel = () => { finish(); fail("Canceled", true); };
      options?.signal?.addEventListener("abort", cancel, { once: true });
      pending = update => {
        epoch ??= update.epoch;
        if (epoch !== update.epoch || update.serial > turn) {
          finish();
          fail("Relay interrupted: controller changed");
        } else if (turn === update.serial) {
          if (update.final) {
            finish();
            const message = update.final;
            const reason = message.stopReason;
            if ((reason === "stop" || reason === "length" || reason === "toolUse") && message.provider === provider && message.model === id) {
              stream.push({ type: "done", reason, message });
            } else if (reason === "aborted" || reason === "error") {
              stream.push({ type: "error", reason, error: { ...message, provider, model: id, api } });
            } else fail("Relay interrupted");
            stream.end();
          } else if (update.text && update.text.startsWith(block.text) && update.text.length > block.text.length) {
            if (!block.text) {
              partial.content.push(block);
              stream.push({ type: "text_start", partial, contentIndex: 0 });
            }
            const delta = update.text.slice(block.text.length);
            block.text = update.text;
            stream.push({ type: "text_delta", partial, contentIndex: 0, delta });
          }
        }
        return { epoch: update.epoch, serial, settled, ...(settled < turn && update.serial < turn
          ? { model: { provider, id }, messages: context.messages } : {}) };
      };
      stream.push({ type: "start", partial });
      return stream;
    },
  });
  return (update: Update) => {
    if (!uuid(update?.epoch) || !Number.isSafeInteger(update.serial) || update.serial < 0) throw new Error();
    return pending ? pending(update) : { epoch: update.epoch, serial, settled };
  };
}
