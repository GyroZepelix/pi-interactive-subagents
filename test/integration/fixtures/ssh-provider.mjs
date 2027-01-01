// Disposable target ONLY. No upstream or model. Emits deterministic chat
// completion events and records non-sensitive call labels, never requests.
import { createServer } from "node:http";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const home = process.env.HOME;
if (home !== "/home/node" || process.env.APPROVED_A7_PROVIDER !== "synthetic") throw new Error("fixture only");
const agent = join(home, ".pi/agent");
mkdirSync(agent, { recursive: true, mode: 0o700 });
const a8 = process.env.APPROVED_A8_PROVIDER === "synthetic";
const bootstrap = process.env.APPROVED_BOOTSTRAP_TREE === "synthetic";
if (bootstrap) {
  mkdirSync(join(agent, "agents"), { recursive: true });
  writeFileSync(join(agent, "agents/leaf.md"),
    "---\nname: leaf\nmodel: fixture/synthetic\nbuiltin-tools: []\n---\nTARGET-LEAF\n", { flag: "wx" });
}
const target = (id, apiKey) => ({ api: "openai-completions", apiKey, baseUrl: "http://127.0.0.1:18473/v1", models: [{ id }] });
writeFileSync(join(agent, "models.json"), JSON.stringify({ providers: {
  fixture: { api: "openai-completions", apiKey: "synthetic-only", baseUrl: "http://127.0.0.1:18473/v1",
    models: [{ id: "synthetic" }] },
  ...(a8 && { relay: target("stream"), missing: target("unavailable"),
    broken: target("invalid", "invalid-only"), quota: target("exhausted", "quota-only") }),
} }), { flag: "wx", mode: 0o600 });
writeFileSync(join(agent, "APPEND_SYSTEM.md"), "AMBIENT-MUST-NOT-APPEAR", { flag: "wx" });
const label = text => appendFileSync(join(home, "a7-calls"), text + "\n");
createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const { model, messages, tools } = JSON.parse(body);
  if (a8 && (model === "invalid" || model === "exhausted")) {
    const bad = model === "invalid";
    label(req.headers.authorization === "Bearer " + (bad ? "invalid-only" : "quota-only") ? model : "wrong-account");
    res.writeHead(bad ? 401 : 402, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: { message: (bad ? "invalid" : "quota exceeded") + " TARGET-DIAGNOSTIC" } }));
    return;
  }
  const last = messages.at(-1);
  const text = JSON.stringify(last.content);
  const system = JSON.stringify(messages[0]);
  const valid = req.url === "/v1/chat/completions" && model === "synthetic" &&
    req.headers.authorization === "Bearer synthetic-only" && system.includes("APPEND-A7") &&
    system.indexOf("ROLE-A7") > system.indexOf("APPEND-A7") && !system.includes("AMBIENT-MUST-NOT-APPEAR") &&
    tools.length === 1 && tools[0].function.name === "ask_question";
  const answer = last.role === "tool" && text.includes("answer-a7");
  const ask = last.role === "user" && text.includes("ask-a7");
  const delegate = bootstrap && system.includes("ROLE-delegator") &&
    tools?.some(t => t.function.name === "subagent");
  const spawn = delegate && last.role === "user" && text.includes("delegate-fixture");
  const leaf = bootstrap && system.includes("TARGET-LEAF") && text.includes("synthetic-child");
  const response = leaf ? "child-replied" : spawn ? "calling-leaf" :
    delegate ? (text.includes("child-replied") ? "delegation-confirmed" : "waiting") :
    !valid ? "invalid" : answer ? "answered-visible" : ask ? "question-visible" :
    text.includes("continue-a7") ? "continued-visible" : text.includes("begin-a7") ? "first-visible" : "unexpected";
  label(response);
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  function send(delta, finish_reason = null) {
    res.write(`data: ${JSON.stringify({ id: "chatcmpl-a7", object: "chat.completion.chunk", model,
      created: Math.floor(Date.now() / 1000), choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  }
  send({ role: "assistant", content: response });
  if (spawn) send({ tool_calls: [{ index: 0, id: "call_leaf", type: "function",
    function: { name: "subagent", arguments: JSON.stringify({ agent: "leaf", task: "synthetic-child" }) } }] });
  if (ask && valid) send({ tool_calls: [{ index: 0, id: "call_a7", type: "function",
    function: { name: "ask_question", arguments: JSON.stringify({ question: "Proceed A7?" }) } }] });
  send({}, spawn || ask && valid ? "tool_calls" : "stop");
  res.end("data: [DONE]\n\n");
}).listen(18473, "127.0.0.1", () => label("ready"));
