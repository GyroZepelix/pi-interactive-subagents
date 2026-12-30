// Manual synthetic V3. Run after ssh-roles.mjs on the same isolated account.
import { createServer } from "node:http";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const home = process.env.HOME;
if (home !== "/home/node" || process.env.APPROVED_TREE !== "synthetic") throw new Error("fixture only");
const agent = join(home, ".pi/agent");
const catalog = join(agent, "agents");
const root = join(agent, "npm/node_modules/remote-tree");
const log = label => appendFileSync(join(home, "tree-calls"), label + "\n");
const put = (path, data) => writeFileSync(path, typeof data === "string" ? data : JSON.stringify(data), { flag: "wx" });
const settings = join(agent, "settings.json");
if (JSON.stringify(JSON.parse(readFileSync(settings)).packages) !== '["npm:remote-web"]') throw new Error("need fresh roles fixture");
mkdirSync(root);
writeFileSync(settings, JSON.stringify({ packages: ["npm:remote-web", "npm:remote-tree", "npm:pi-interactive-subagents"] }));
put(join(root, "package.json"), { name: "remote-tree", version: "1.0.0", pi: { extensions: ["provider.ts"] } });
put(join(root, "provider.ts"), `import { appendFileSync } from 'node:fs';
export default pi => {
  const env = process.env;
  if (!env.PI_SUBAGENT_TREE || (env.PI_SUBAGENT_AGENT !== "twin" && (env.PI_SUBAGENT_DIRECT !== undefined || env.PI_SUBAGENT_SPAWNING_PATH))) throw Error("leak");
  appendFileSync("/home/node/tree-pids", [env.PI_SUBAGENT_NAME, process.pid, env.PI_SUBAGENT_TREE].join(" ") + "\\n");
  pi.registerProvider("tree", { api: "openai-completions", apiKey: "fixture-access",
    baseUrl: "http://127.0.0.1:18475/v1", models: ["twin", "worker", "branch", "leaf"].map(id => ({
      id, name: id, input: ["text"], reasoning: false, contextWindow: 32000, maxTokens: 2000,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } })) });
}`);
const profile = (name, fields) => put(join(catalog, name + ".md"), `---\nname: ${name}\n${fields}\n---\nSERVER-${name}\n`);
const provider = "extensions: [{ package: 'npm:remote-tree' }]";
profile("worker", `model: tree/worker\nbuiltin-tools: [read]\nbackground: true\nsubagent_agents: [leaf]\nmcp-servers: [{ name: context7, required: true }]\n${provider.slice(0, -1)}, { package: 'npm:remote-web', paths: [web.ts] }]`);
profile("branch", `model: tree/branch\nsubagent_agents: [leaf]\n${provider}`);
profile("leaf", `model: tree/leaf\nbackground: true\n${provider}`);
profile("noauth", "model: relay/stream");
profile("gui", "extensions: [{ package: 'npm:missing-gui' }]");
profile("denied", "model: tree/worker");
for (const [name, model] of [["scout", "success"], ["flash-reviewer", "exhausted"], ["login", "no-login"]]) {
  profile(name, `builtin-tools: [read]\nmodel-chain:\n  - { cli: agy, model: ${model} }\n  - cli: pi\n    model: remote/review\n    extensions: [{ package: 'npm:remote-web', paths: [provider.ts] }]`);
}
put(join(home, "agy"), `#!/usr/bin/env node
const model = process.argv[process.argv.indexOf("--model") + 1];
if (!process.env.PI_SUBAGENT_TREE || process.env.PI_SUBAGENT_DIRECT || process.env.SSH_CONNECTION) process.exit(2);
require("node:fs").appendFileSync("/home/node/tree-calls", "agy " + model + "\\n");
console.log(JSON.stringify(model === "success" ? { status: "SUCCESS", conversation_id: "agy-test", response: "native-agy" } :
  { status: "ERROR", error: model === "exhausted" ? "RESOURCE_EXHAUSTED" : "Authentication required" }));`);

createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const { model, messages, tools = [] } = JSON.parse(body);
  const names = tools.map(t => t.function.name);
  const last = messages.at(-1);
  const text = JSON.stringify(last.content);
  const call = (name, args) => ({ name, arguments: JSON.stringify(args) });
  const spawn = (agent, name = agent, extra = {}) => call("subagent", { agent, name, task: "do-" + name, ...extra });
  const ask = question => call("ask_question", { question });
  let reply = "invalid";
  const valid = req.headers.authorization === "Bearer fixture-access" && !/WRONG-CATALOG|PARENT-SENTINEL/.test(body) &&
    !names.some(n => /ambient|__hidden|__deferred|__code|^bash$/.test(n));
  if (valid && model === "worker" && ["web_search", "subagent", "mcp__context7__direct"].every(n => names.includes(n))) {
    reply = text.includes("unit-answer") ? "unit-done" : ask("unit-question");
  }
  if (valid && model === "branch") reply = last.role === "tool" ? ask("park-branch") : spawn("leaf");
  if (valid && model === "leaf") reply = ask("park-leaf");
  if (valid && model === "twin" && ["codemode", "web_search", "subagent", "mcp__context7__direct"].every(n => names.includes(n))) {
    if (text.includes("begin-tree")) reply = spawn("denied");
    else if (text.includes("may not spawn") && text.includes("denied")) reply = spawn("gui");
    else if (text.includes("may not spawn") && text.includes("missing-gui")) reply = spawn("worker", "bad", { host: "other" });
    else if (text.includes("cannot change host")) reply = spawn("worker", "unit");
    else if (text.includes("unit-question")) reply = call("subagent_message", { name: "unit", message: "unit-answer" });
    else if (text.includes("unit-done")) reply = spawn("scout");
    else if (text.includes("native-agy") && text.includes("target 1/2")) reply = spawn("flash-reviewer");
    else if (text.includes("review-on-target") && text.includes("target 2/2")) reply = spawn("login");
    else if (text.includes("AGY is not logged in") && text.includes("target 1")) reply = "tree-passed";
    else if (text.includes("expire-tree")) reply = spawn("branch");
    else if (text.includes("park-branch")) reply = spawn("worker", "second");
    else if (text.includes("after-expiry")) reply = "new-turn-only";
    else if (last.role === "tool") reply = "waiting";
  }
  log([model, reply.name ?? reply, reply.arguments ?? "", last.role, text.slice(0, 100)].join(" "));
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ id: "chatcmpl-fixture", model,
    object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  send({ role: "assistant", content: reply.name ? "" : reply });
  if (reply.name) send({ tool_calls: [{ index: 0, type: "function", id: "call_" + messages.length, function: reply }] });
  send({}, reply.name ? "tool_calls" : "stop");
  res.end("data: [DONE]\n\n");
}).listen(18475, "127.0.0.1", () => log("ready"));
