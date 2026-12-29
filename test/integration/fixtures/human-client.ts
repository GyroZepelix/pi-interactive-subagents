// Offline Pi CLI fixture. Wrap registration to call the real tools without
// model generation. Do not intercept the human command or its UI responses.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { appendFileSync, existsSync, realpathSync } from "node:fs";
import { join } from "node:path";
import parent from "../../../pi-extension/subagents/index.ts";
import child from "../../../pi-extension/subagents/subagent-runtime-control.ts";

function record(data: object) {
  appendFileSync(join(process.env.HOME!, "events"), JSON.stringify(data) + "\n");
}

export default function offlineClient(pi: ExtensionAPI) {
  const session = process.env.PI_SUBAGENT_SESSION;
  let tool: any;
  const wrapped = Object.create(pi);
  wrapped.registerTool = (definition: any) => {
    if (definition.name === (session ? "ask_question" : "subagent")) tool = definition;
    pi.registerTool(definition);
  };
  pi.on("before_agent_start", () => { record({ unexpected: "model turn" }); throw new Error("offline only"); });
  if (!session) {
    // Record the production orchestration boundary; suppress only its two
    // intentional model wake-ups. Keep the actual Pi session messages.
    wrapped.sendMessage = (message: any, options: any) => {
      record({ message, options });
      pi.sendMessage(message, { ...options, triggerTurn: false });
    };
    parent(wrapped);
    pi.on("session_start", () => { record({ ready: true }); });
    pi.on("input", event => { record({ unexpected: event.text }); return { action: "handled" }; });
    pi.registerCommand("fixture-start", {
      description: "Launch the offline test child",
      async handler(_args, ctx) {
        const source = join(process.env.HOME!, "catalog");
        const params = { agent: "fixture", task: "test", ...(existsSync(source) ? { profileFrom: realpathSync(source) } : {}) };
        const result = await tool.execute("launch", params, undefined, undefined, ctx);
        record({ launch: result.details });
      },
    });
    pi.registerCommand("fixture-check", {
      description: "Check for model or queue contamination",
      async handler(_args, ctx) {
        record({ pending: ctx.hasPendingMessages(), idle: ctx.isIdle(), branch: ctx.sessionManager.getBranch() });
      },
    });
    return;
  }

  child(wrapped);
  function progress(text: string) {
    const message = { role: "assistant", content: [{ type: "text", text }], stopReason: "stop" };
    appendFileSync(session!, JSON.stringify({ type: "message", message }) + "\n");
    record({ progress: text });
  }
  pi.on("input", (event, ctx) => {
    if (event.source === "extension") {
      record({ steer: event.text });
      progress("second-visible");
      void tool.execute("ask", { question: "Proceed?" }).then((result: any) => {
        record({ answer: result.details });
        progress("final-visible");
        ctx.shutdown();
      });
    } else {
      progress("first-visible");
    }
    return { action: "handled" };
  });
}
