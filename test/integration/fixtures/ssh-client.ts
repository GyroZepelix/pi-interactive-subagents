// Exercise the working-tree extension through an offline RPC parent. Keep
// its actual command surface, but record instead of dispatching model turns.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import parent from "../../../pi-extension/subagents/index.ts";

export default function fixture(pi: ExtensionAPI) {
  const tools = new Map();
  const record = (data: object) => appendFileSync(join(process.env.HOME!, "events"), JSON.stringify(data) + "\n");
  const wrapped = Object.create(pi);
  wrapped.registerTool = (tool: any) => { tools.set(tool.name, tool); pi.registerTool(tool); };
  wrapped.sendMessage = (message: any, options: any) => record({ message, options });
  parent(wrapped);
  pi.on("session_start", () => { record({ ready: true }); });
  pi.on("input", () => ({ action: "handled" }));
  pi.registerCommand("fixture", {
    description: "Invoke a real parent tool without generating a model turn",
    async handler(args, ctx) {
      const params = JSON.parse(args);
      const tool = tools.get(params.host ? "subagent" : "subagent_message");
      const calls = params.message === "race" ? 2 : 1;
      if (calls === 2) params.message = "ask-a7";
      await Promise.all(Array.from({ length: calls }, async () => {
        const result = await tool.execute("fixture", { ...params }, undefined, undefined, ctx);
        record({ details: result.details, acknowledgment: result.content[0]?.text });
      }));
    },
  });
}
