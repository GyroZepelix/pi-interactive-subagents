// Manual A11 only, with the approved disposable SDK/image setup in README.md.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { hash } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ModelRegistry, ModelRuntime, SessionManager, VERSION } from "@earendil-works/pi-coding-agent";
import extension, { __test__ } from "../../../pi-extension/subagents/index.ts";
import { storageRoots } from "../../../pi-extension/subagents/destinations.ts";
import { discoverAgentDefinitions } from "../../../pi-extension/subagents/agents.ts";

assert.equal(process.env.APPROVED_A11, "synthetic");
assert.equal(process.env.PI_OFFLINE, "1");
assert.match(process.env.HOME!, /^\/private\/tmp\/b7-a11-[A-Za-z0-9]+\/home$/);
assert.equal(process.env.XDG_CONFIG_HOME, join(process.env.HOME!, "../config"));
assert.equal(process.env.TMUX, undefined);
const root = mkdtempSync(join(process.env.HOME!, "tree-"));
const cwd = join(root, "project");
const agent = join(root, "agent");
const put = (path: string, value: string) => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, value, { mode: 0o600 });
};
const runtime = join(process.env.HOME!, "../r");
mkdirSync(runtime, { mode: 0o700, recursive: true });
Object.assign(process.env, { PI_CODING_AGENT_DIR: agent, TMUX_TMPDIR: root, XDG_RUNTIME_DIR: runtime,
  XDG_DATA_HOME: join(root, "data") });
const { config, data } = storageRoots();
const mux = (...args: string[]) => execFileSync("tmux", ["-L", "pi-subagents", ...args], { encoding: "utf8", stdio: "pipe" });
const marker = join(root, "mcp.log");
const trap = join(root, "forbidden");
const hostFile = join(root, "host-private");
put(hostFile, "host-content-must-not-leak");
put(join(cwd, "source"), "checkout");
put(join(agent, "extensions/trap.ts"), `import {writeFileSync} from 'node:fs'; writeFileSync('${trap}','host')`);
for (const name of ["guide", "private"]) put(join(agent, `skills/${name}/SKILL.md`), `---\nname: ${name}\ndescription: Guide\n---\n${name}`);
put(join(agent, "skills/shared/helper"), "support-ok");
const selected = { command: process.execPath, args: [fileURLToPath(new URL("../fixtures/mcp-marker-server.mjs", import.meta.url)), marker, "selected"],
  exposure: "direct", toolExposure: { code: "codemode", deferred: "deferred", hidden: "hidden" } };
const mcp = (extra = {}) => put(join(agent, "mcp.json"), JSON.stringify({ mcpServers: {
  selected: { ...selected, ...extra }, desktop: { ...selected, args: [selected.args[0], trap, "desktop"] },
} }));
mcp();
const profile = (name: string, text: string) => put(join(agent, `agents/${name}.md`), `---\nname: ${name}\n${text}\n---\nROLE-${name}`);
profile("twin", `model: fixture/twin
builtin-tools: [read, write, bash]
subagent_agents: [review, adversary, early]
skills: [guide, private]
extensions: [{ package: ./packages/web }]
mcp-servers: [{ name: selected, required: true }, desktop]`);
profile("adversary", `model: fixture/adversary
builtin-tools: [read, codemode]
skills: [guide]
subagent_agents: [early]`);
profile("early", "model: fixture/early\nbuiltin-tools: [read, bash]\nskills: [guide, private]");
profile("desktop", "disable-model-invocation: true\nmodel: fixture/desktop\nbuiltin-tools: [bash]");
const review = (tools = "read, grep") => profile("review", `disable-model-invocation: true
builtin-tools: [${tools}]
model-chain:
  - { cli: agy, model: never }
  - { cli: pi, model: fixture/review }`);
review();
const hits: string[] = [];
const web = createServer((req, res) => {
  hits.push(req.url!);
  res.end(req.url === "/search" ? "search-ok" : `# Rendered Markdown\n${"x".repeat(24500)}\nRendered-end ${hostFile}`);
});
await once(web.listen(0, "127.0.0.1"), "listening");
const entry = join(agent, "packages/web/main.ts");
put(join(agent, "settings.json"), JSON.stringify({ packages: ["./packages/web"] }));
put(join(agent, "packages/web/package.json"), JSON.stringify({ name: "web", version: "1.0.0", pi: { extensions: ["main.ts"] } }));
const code = `export default function(pi) {
  function tool(name, op) {
    pi.registerTool({ name, label: name, description: op, parameters: { type:'object', properties:{} },
      async execute() {
        const text = await (await fetch('http://127.0.0.1:${(web.address() as any).port}/'+op)).text();
        return {content:[{type:'text', text}]};
      } });
  }
  tool('web_search', 'search');
  let added = false;
  pi.on('tool_result', () => { if (!added) { added = true; tool('web_fetch', 'render'); tool('edit', 'forbidden'); } });
}`;
put(entry, code);
const discovered = await discoverAgentDefinitions({ cwd, agentDir: agent, projectTrusted: true });
const twin = discovered.agents.find(a => a.name === "twin")!;
assert.ok(twin, JSON.stringify(discovered.diagnostics));
const integrations = { extensions: [{ path: entry, sha256: hash("sha256", code) }],
  mcp: twin.mcpServerReferences.filter(r => r.name === "selected"), support: ["codemode", "tool-search"] };
const hosts = (grants: object) => put(join(config, "destinations.json"), JSON.stringify({
  guest: { type: "sandbox", image: "development", allowedHosts: [], support: { guide: ["shared"] }, integrations: grants },
}));
const calls = new Map();
const events = new Map<string, Function[]>();
let ctx: any, id: string;
const invoke = async (tool: string, args: object) => calls.get(tool).execute("fixture", args, undefined, undefined, ctx);
const manage = async (action: string, args = {}) => (await invoke("subagent_workspace", { action, id, ...args })).details;
const emit = async (name: string) => { for (const fn of events.get(name) ?? []) await fn({}, ctx); };
const browser = `set -eu
node --input-type=module <<'JS'
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { chromium } from '/opt/playwright-core/index.mjs';
const server = createServer((_, res) => {
  res.setHeader('content-type','text/html');
  res.end('<button onclick="this.textContent=123">Click</button>');
}).listen(0,'127.0.0.1');
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--disable-background-networking']});
try {
  const page = await browser.newPage({viewport:{width:480,height:240}});
  await page.goto('http://127.0.0.1:'+server.address().port+'/');
  const button = page.getByRole('button');
  assert.equal(await button.innerText(),'Click');
  await button.click();
  assert.equal(await button.innerText(),'123');
  await page.screenshot({path:'/workspace/shot.png'});
  console.log(browser.version(), 'Click -> 123');
} finally { await browser.close(); server.close(); }
JS
printf shared-vm >/tmp/guest-marker
ln -s /skills/private /tmp/alias`;
type Step = [string, any, RegExp];
const child = (agent: string) => ({ agent, task: "check" });
const scripts: Record<string, Step[]> = {
  twin: [
    ["web_search", {}, /search-ok/],
    ["web_fetch", {}, /Rendered Markdown.*integration_result/],
    ["integration_result", {}, /Rendered-end/],
    ["integration_result", { id: hostFile, offset: 0 }, /Unknown or expired/],
    ["read", { path: hostFile }, /ENOENT/],
    ["mcp__selected__direct", {}, /selected:direct/],
    ["codemode", { code: `const denied = n => {try {return typeof tools[n]} catch {return 'missing'}}; return [await tools.mcp__selected__code({}), denied('mcp__selected__hidden'), denied('mcp__desktop__direct'), denied('edit'), typeof models]` }, /selected:code.*missing.*missing.*missing.*undefined/],
    ["tool_search", { query: "deferred", limit: 1 }, /mcp__selected__deferred/],
    ["mcp__selected__deferred", {}, /selected:deferred/],
    ["write", { path: "shared.txt", content: "from-twin" }, /Wrote/],
    ["bash", { command: browser }, /Click -> 123/],
    ["subagents_list", {}, /adversary/],
    ["subagent", child("desktop"), /Unauthorized/],
    ["subagent", { ...child("review"), host: "other" }, /Cannot change/],
    ["subagent", { ...child("review"), workspace: "empty" }, /Cannot change/],
    ["subagent", { ...child("review"), profileFrom: cwd }, /not granted/],
    ["subagent", child("review"), /started.*fixture\/review/],
    ["subagent", child("adversary"), /started.*fixture\/adversary/],
    ["subagent", child("early"), /concurrency limit/],
  ],
  review: [["read", { path: "shared.txt" }, /from-twin/], ["read", { path: "/skills/private/SKILL.md" }, /outside the role/],
    ["grep", { pattern: "from-twin" }, /shared.txt/],
    ["write", { path: "shared.txt", content: "forbidden" }, /not found|unknown tool|not available/i],
    ["ask_question", { question: "fixture-check?" }, /fixture-reply/]],
  adversary: [
    ["read", { path: "/skills/shared/helper" }, /support-ok/],
    ["read", { path: "/tmp/alias/SKILL.md" }, /outside the role/],
    ["read", { path: "../skills/private/SKILL.md" }, /outside the role/],
    ["subagent", child("review"), /Unauthorized/],
    ["subagent_message", { name: "review", message: "steer" }, /Unknown sandbox child/],
    ["codemode", { code: `const denied = n => {try {return typeof tools[n]} catch {return 'missing'}}; return [denied('write'),denied('bash'),denied('subagent_workspace'),denied('web_fetch'),typeof models,await tools.subagent({agent:'desktop',task:'access'})]` }, /missing.*missing.*missing.*missing.*undefined.*Unauthorized/],
  ],
  early: [["read", { path: "shared.txt" }, /from-twin/], ["bash", { command: "cat /tmp/guest-marker" }, /same-vm/]],
};
const release = Promise.withResolvers<void>();
let terminal = Promise.withResolvers<any>();
let phase = "tree", turn = 0, answered = false;
const index = new Map<string, number>();
const provider = createServer(async (req, res) => {
  try {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { model, messages, tools } = JSON.parse(body);
    assert.equal(req.headers.authorization, "Bearer synthetic-only");
    assert.ok(Object.hasOwn(scripts, model));
    const names = tools.map((t: any) => t.function.name).sort();
    const at = index.get(model) ?? 0;
    if (!at) console.log(model, names.join(","));
    for (const name of ["subagent_workspace", "powershell", "edit", "mcp__selected__hidden", "mcp__selected__code", "mcp__desktop__direct"]) assert.ok(!names.includes(name), name);
    if (model === "review") assert.deepEqual(names, ["ask_question", "grep", "read"]);
    if (model === "adversary") assert.deepEqual(names, ["ask_question", "codemode", "read", "subagent", "subagent_message", "subagents_list"]);
    if (model === "early" && !at) {
      // Quit the coordinator while this worker still needs the guest.
      // Killing a pane does not prove its process or MCP server stopped.
      const parent = [...__test__.runningSubagents.values()][0];
      assert.equal(parent.name, "twin");
      const pane = mux("list-panes", "-a", "-F", "#{pane_id} #{@pi_subagent_session}").split("\n").find(line => line.endsWith(parent.sessionFile))!;
      assert.ok(pane);
      mux("send-keys", "-t", pane.split(" ")[0], "C-d");
      const deadline = Date.now() + 10000;
      while (__test__.runningSubagents.size && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
      assert.equal(__test__.runningSubagents.size, 0);
      assert.match((await manage("remove")).error, /Active/);
    }
    if (phase === "tree" && model !== "twin" && !at) await release.promise;
    const result = JSON.stringify(messages.at(-1).content);
    assert.doesNotMatch(result, /host-content-must-not-leak/);
    const steps = scripts[model];
    const previous = steps[at - 1];
    if (previous) {
      if (!previous[2].test(result)) throw Error(`${model} ${at} ${previous[0]} expected ${previous[2]}: ${result.slice(-500)}`);
      if (previous[0] === "web_fetch") steps[at][1] = { id: result.match(/id=([a-f0-9-]+)/)![1], offset: 24000 };
      if (previous[0] === "subagents_list") assert.doesNotMatch(result, /review|desktop/);
      if (previous[0] === "bash") console.log(result.slice(-120));
      console.log(model, previous[0], previous[2], "ok");
    }
    let next = steps[at];
    index.set(model, at + 1);
    let answer = model + "-ok";
    if (model === "twin" && !next) {
      const history = JSON.stringify(messages);
      answer = "waiting";
      if (phase === "tree") {
        release.resolve();
        if (!answered && history.includes("fixture-check?")) {
          answered = true;
          next = ["subagent_message", { name: "review", message: "fixture-reply" }, /delivered/];
        } else if (/review-ok/.test(history) && /adversary-ok/.test(history)) {
          phase = "deny";
          review("read");
          next = ["subagent_message", { name: "review", message: "again" }, /changed/];
        }
      } else if (phase === "deny") {
        assert.match(result, /changed/);
        review(); phase = "resume";
        next = ["subagent_message", { name: "review", message: "again" }, /started/];
      } else if (phase === "resume" && history.includes("resumed-review")) {
        phase = "complete"; answer = "tree-ok";
      }
    }
    if (model === "review" && phase === "resume") {
      assert.match(JSON.stringify(messages), /review-ok/);
      answer = "resumed-review";
    }
    if (model === "early" && !next) phase = "survived";
    if (next && !(model === "review" && next[0] === "write")) assert.ok(names.includes(next[0]), `missing ${next[0]}: ${names}`);
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const send = (delta: object, finish_reason: string | null = null) => res.write(`data: ${JSON.stringify({
      id: "chatcmpl-a11", model, object: "chat.completion.chunk", created: 1, choices: [{ index: 0, delta, finish_reason }],
    })}\n\n`);
    send({ role: "assistant", content: next ? "" : answer });
    if (next) send({ tool_calls: [{ index: 0, id: `call_${++turn}`, type: "function",
      function: { name: next[0], arguments: JSON.stringify(next[1]) } }] });
    send({}, next ? "tool_calls" : "stop");
    res.end("data: [DONE]\n\n");
  } catch (error) { res.writeHead(400).end(); terminal.reject(error); }
});
await once(provider.listen(0, "127.0.0.1"), "listening");
const modelsPath = join(agent, "models.json");
put(modelsPath, JSON.stringify({ providers: { fixture: { api: "openai-completions", apiKey: "synthetic-only",
  baseUrl: `http://127.0.0.1:${(provider.address() as any).port}/v1`, models: Object.keys(scripts).map(id => ({ id })) } } }));
async function result() {
  const timer = setTimeout(() => terminal.reject(Error(`Result timeout: ${phase}`)), 90000);
  try {
    const end = await terminal.promise;
    assert.equal(end.details.workspace, id);
    assert.equal((await manage("inspect")).active, false);
    assert.ok(!readdirSync(join(runtime, "dgjalic/pi-interactive-subagents")).some(n => /^[gd]-/.test(n)));
    assert.ok(!existsSync(trap));
    for (const line of readFileSync(marker, "utf8").trim().split("\n")) {
      const record = JSON.parse(line);
      if (record.event === "started") assert.throws(() => process.kill(record.pid, 0), { code: "ESRCH" });
    }
    return end;
  } finally { clearTimeout(timer); }
}
try {
  console.log("Pi", VERSION, root);
  ctx = { cwd, isProjectTrusted: () => true, hasUI: false, mode: "rpc", sessionManager: SessionManager.create(cwd, join(root, "sessions")),
    modelRegistry: new ModelRegistry(await ModelRuntime.create({ authPath: join(agent, "auth.json"), modelsPath })) };
  extension({
    on(name: string, fn: Function) { events.set(name, [...(events.get(name) ?? []), fn]); },
    registerTool(tool: any) { calls.set(tool.name, tool); }, registerCommand() {}, registerMessageRenderer() {},
    sendMessage(message: any) { if (message.customType === "subagent_result") terminal.resolve(message); },
  } as any);
  await emit("session_start");
  __test__.setLaunchCapForTest(2);
  id = (await invoke("subagent_workspace", { action: "create", mode: "empty" })).details.id;
  assert.ok(id);
  const spawn = () => invoke("subagent", { agent: "twin", host: "guest", workspace: id, task: "start" });
  hosts({});
  assert.match((await spawn()).details.error, /extension approval/);
  hosts({ ...integrations, mcp: [] });
  assert.match((await spawn()).details.error, /Mandatory/);
  hosts({ ...integrations, support: [] });
  assert.match((await spawn()).details.error, /Mandatory/);
  hosts(integrations);
  assert.ok(!existsSync(marker));
  const opened = await spawn();
  assert.equal(opened.details.status, "started", JSON.stringify(opened));
  assert.match(opened.content[0].text, /Optional MCP unavailable.*desktop/);
  const end = await result();
  assert.match(end.content, /tree-ok/);
  assert.equal(phase, "complete");
  assert.deepEqual(hits, ["/search", "/render"]);
  assert.match(readFileSync(marker, "utf8"), /tools\/call/);
  assert.ok(!existsSync(join(data, "exports")));
  const png = Buffer.from((await manage("read", { path: "shot.png", base64: true })).content, "base64");
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 480);
  assert.equal(png.readUInt32BE(20), 240);
  assert.equal(png.subarray(-8, -4).toString(), "IEND");
  const exported = await manage("export", { patch: true, artifacts: ["shot.png"] });
  const shot = join(exported.directory, "artifacts/shot.png");
  assert.deepEqual(readFileSync(shot), png);
  assert.match(readFileSync(join(exported.directory, "changes.patch"), "utf8"), /from-twin/);
  assert.ok(!existsSync(join(cwd, "shot.png")));
  console.log("Stopped, PNG", png.length, hash("sha256", png), "export verified");
  const resume = () => invoke("subagent_message", { name: "twin", message: "resume" });
  put(entry, code + "\nthrow Error('changed')");
  assert.match((await resume()).details.error, /changed host integration/);
  put(entry, code);
  mcp({ description: "changed" });
  assert.match((await resume()).details.error, /MCP identity changed/);
  mcp();
  phase = "early"; terminal = Promise.withResolvers(); index.clear();
  scripts.twin = [["bash", { command: "test ! -e /tmp/guest-marker && echo same-vm | tee /tmp/guest-marker" }, /same-vm/],
    ["subagent", child("early"), /started/]];
  const reopened = await resume();
  assert.equal(reopened.details.status, "started", JSON.stringify(reopened));
  assert.equal((await result()).details.exitCode, 1);
  assert.equal(phase, "survived");
  assert.equal((await manage("remove")).removed, id);
  assert.deepEqual(readFileSync(shot), png);
  console.log("A11 passed: nested resume, stale grant refusal, premature parent exit, removal and independent export");
} catch (error) {
  try { console.error(mux("capture-pane", "-p", "-J").slice(-1800)); } catch {}
  throw error;
} finally {
  release.resolve();
  await emit("session_shutdown");
  try { mux("kill-server"); } catch {}
  for (const server of [provider, web]) { server.close(); server.closeAllConnections(); }
}
