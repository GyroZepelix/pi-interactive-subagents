// Deterministic parent extension provider. No HTTP client or external model.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createAssistantMessageEventStream } from "@earendil-works/pi-ai";
import { appendFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { emptyMessage } from "../../../pi-extension/subagents/inference.ts";

export default function synthetic(pi: ExtensionAPI) {
  const root = process.env.HOME!;
  const record = (label: string) => appendFileSync(join(root, "provider"), label + "\n");
  let retry = false;
  for (const [provider, id] of [["fixture", "synthetic"], ["broken", "invalid"], ["quota", "exhausted"], ["relay", "stream"]]) {
    pi.registerProvider(provider, {
      api: "fixture-stream", baseUrl: "http://127.0.0.1:1/parent", apiKey: "PARENT-SENTINEL",
      models: [{ id, name: id, input: ["text"], reasoning: false, contextWindow: 32000, maxTokens: 2000,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }],
      streamSimple(model, context, options) {
        const stream = createAssistantMessageEventStream();
        const last = context.messages.at(-1)!;
        const text = JSON.stringify(last.content);
        const op = text.includes("noauth") && text.includes("launched") ? "ack-child"
          : text.includes("noauth") && text.includes("failed") ? "failed-child"
          : ["nest-a8", "slow-a8", "ask-a8", "answer-a8", "retry-a8", "replace-a8", "continue-a8"].find(s => text.includes(s));
        const valid = provider === "relay" && model.id === "stream" && model.baseUrl.endsWith("/parent") &&
          options?.apiKey === "PARENT-SENTINEL" && JSON.stringify(context.messages).includes("ROLE-A8");
        record(valid && op ? op : "unexpected");
        const partial = emptyMessage(model);
        const finish = (abort = false) => {
          options?.signal?.removeEventListener("abort", cancel);
          if (abort || !valid || !op || (op === "retry-a8" && !retry)) {
            if (abort) record("canceled-" + op);
            retry ||= op === "retry-a8";
            const error = emptyMessage(model, "503 overloaded PARENT-DIAGNOSTIC");
            if (abort) error.stopReason = "aborted";
            stream.push({ type: "error", reason: abort ? "aborted" : "error", error });
          } else {
            const ask = op === "ask-a8";
            const nest = op === "nest-a8";
            partial.stopReason = ask || nest ? "toolUse" : "stop";
            partial.content = nest ? [{ type: "toolCall", id: "nest_8", name: "subagent", arguments: { agent: "noauth", task: "no-borrow" } }]
              : op === "failed-child" ? [{ type: "text", text: "no-borrow" }]
              : ask ? [{ type: "toolCall", id: "ask_8", name: "ask_question", arguments: { question: "Proceed A8?" } }]
              : [{ type: "text", text: `finished-${op}` }];
            stream.push({ type: "done", reason: partial.stopReason, message: partial });
          }
          stream.end();
        };
        const cancel = () => finish(true);
        options?.signal?.addEventListener("abort", cancel, { once: true });
        stream.push({ type: "start", partial });
        partial.content = [{ type: "text", text: `preview-${op}` }];
        stream.push({ type: "text_delta", contentIndex: 0, delta: `preview-${op}`, partial });
        if (op === "ask-a8") {
          const timer = setInterval(() => {
            if (options?.signal?.aborted) clearInterval(timer);
            else if (existsSync(join(root, "release"))) { clearInterval(timer); finish(); record("sent-final"); }
          }, 20);
        } else if (op !== "slow-a8" && op !== "replace-a8") finish();
        return stream;
      },
    });
  }
}
