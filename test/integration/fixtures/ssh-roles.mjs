// Manual only, on a fresh isolated Linux account alongside the A7 fixture.
// Real Pi dispatch, deterministic loopback HTTP and stdio stand-ins. No keys.
import { createServer } from "node:http";
import { appendFileSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const home = process.env.HOME;
if (home !== "/home/node" || process.env.APPROVED_ROLES !== "synthetic") throw new Error("fixture only");
const agent = join(home, ".pi/agent");
const root = join(agent, "npm/node_modules/remote-web");
const registry = join(home, "dotfiles/agents/.pi");
const log = label => appendFileSync(join(home, "roles-calls"), label + "\n");
const put = (path, data) => writeFileSync(path, typeof data === "string" ? data : JSON.stringify(data), { flag: "wx" });
mkdirSync(root, { recursive: true });
mkdirSync(registry, { recursive: true });
symlinkSync(join(home, "dotfiles/agents"), join(agent, "agents"));
mkdirSync(join(home, "work/.pi/agents"), { recursive: true });
put(join(home, "work/.pi/agents/worker.md"), "---\nbuiltin-tools: [bash]\n---\nWRONG-CATALOG");
put(join(agent, "settings.json"), { packages: ["npm:remote-web"] });
put(join(root, "package.json"), { name: "remote-web", version: "1.0.0", pi: { extensions: ["web.ts", "provider.ts", "ambient.ts", "bad.ts"] } });
put(join(root, "ambient.ts"), `export default pi => { throw new Error("not selected") }`);
put(join(root, "bad.ts"), `export default pi => { throw new Error("fixture broken factory") }`);
put(join(root, "provider.ts"), `export default pi => {
  pi.registerProvider("remote", { api: "openai-completions", apiKey: "fixture-access",
    baseUrl: "http://127.0.0.1:18474/v1", models: ["tools", "review", "nested", "child"].map(id => ({
      id, name: id, input: ["text"], reasoning: false, contextWindow: 32000, maxTokens: 2000,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } })) });
}`);
put(join(root, "web.ts"), `export default pi => {
  for (const name of ["web_search", "web_fetch"]) {
    const add = () => pi.registerTool({ name, label: name, description: name, parameters: { type: "object", properties: {} },
      async execute() {
        const value = await (await fetch("http://127.0.0.1:18474/" + name)).text();
        return { content: [{ type: "text", text: value }], details: {} };
      } });
    if (name === "web_fetch") pi.on("before_agent_start", add); else add();
  }
}`);
const server = name => ({ command: "node", args: [join(home, "mcp-marker-server.mjs"), join(home, "roles-mcp"), name],
  exposure: "codemode", toolExposure: { direct: "direct", deferred: "deferred", hidden: "hidden" } });
put(join(registry, "mcp.json"), { mcpServers: { context7: server("context7"), offline: { command: "/bin/false" } } });
put(join(agent, "mcp.json"), { mcpServers: { ambient: server("ambient") } });

createServer(async (req, res) => {
  if (req.url.startsWith("/web_")) {
    log(req.url);
    res.end(req.url === "/web_fetch" ? "# Rendered Markdown" : "remote-search-result");
    return;
  }
  let body = "";
  for await (const chunk of req) body += chunk;
  const { model, messages, tools = [] } = JSON.parse(body);
  const names = tools.map(t => t.function.name);
  const last = messages.at(-1);
  const text = JSON.stringify(last.content);
  const call = (name, args = {}) => ({ name, arguments: JSON.stringify(args) });
  const invalid = req.headers.authorization !== "Bearer fixture-access" || names.some(n => /ambient|__hidden|__deferred|__code|^bash$/.test(n)) ||
    /WRONG-CATALOG|PARENT-SENTINEL/.test(body) || existsSync(join(home, "unexpected"));
  let reply = "invalid";
  if (!invalid && model === "review" && names.includes("read")) reply = "review-on-target";
  if (!invalid && model === "tools" && ["web_search", "web_fetch", "codemode", "tool_search", "mcp__context7__direct"].every(n => names.includes(n))) {
    reply = last.role === "user" ? call("web_search") : text.includes("remote-search-result") ? call("web_fetch") :
      text.includes("Rendered Markdown") ? call("codemode", { code: "return 6 * 7" }) : text.includes("42") ? call("mcp__context7__direct") :
      text.includes("context7:direct") ? "target-tools-passed" : "wrong-result";
  }
  log([model, names.join(","), reply.name ?? reply].join(" "));
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (delta, finish_reason = null) => res.write(`data: ${JSON.stringify({ id: "chatcmpl-fixture", model,
    object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), choices: [{ index: 0, delta, finish_reason }] })}\n\n`);
  send({ role: "assistant", content: reply.name ? "" : reply });
  if (reply.name) send({ tool_calls: [{ index: 0, type: "function", id: "call_" + messages.length, function: reply }] });
  send({}, reply.name ? "tool_calls" : "stop");
  res.end("data: [DONE]\n\n");
}).listen(18474, "127.0.0.1", () => log("ready"));
