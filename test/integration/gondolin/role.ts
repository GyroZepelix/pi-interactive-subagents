// Manual A10. Run only under the isolated, explicitly approved README setup.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { ModelRegistry, ModelRuntime, SessionManager, VERSION } from "@earendil-works/pi-coding-agent";
import extension from "../../../pi-extension/subagents/index.ts";
import { storageRoots } from "../../../pi-extension/subagents/destinations.ts";

assert.equal(process.env.APPROVED_A10, "synthetic");
assert.equal(process.env.PI_OFFLINE, "1");
assert.match(process.env.HOME!, /^\/private\/tmp\/b7-a10-[A-Za-z0-9]+\/home$/);
assert.equal(process.env.XDG_CONFIG_HOME, join(process.env.HOME!, "../config"));
assert.equal(process.env.TMUX, undefined);
const root = mkdtempSync(join(process.env.HOME!, "role-"));
const cwd = join(root, "project");
const agent = join(root, "agent");
const socket = join(root, "control.sock");
const put = (path: string, value: string) => {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, value, { mode: 0o600 });
};
const runtime = join(process.env.HOME!, "../r");
mkdirSync(runtime, { mode: 0o700, recursive: true });
Object.assign(process.env, { PI_CODING_AGENT_DIR: agent, TMUX_TMPDIR: root, XDG_RUNTIME_DIR: runtime,
  XDG_DATA_HOME: join(root, "data"), SSH_AUTH_SOCK: socket, DUMMY_CREDENTIAL: "host-only" });
const config = storageRoots().config;
const hosts = (image: string) => put(join(config, "destinations.json"), JSON.stringify({
  guest: { type: "sandbox", image, allowedHosts: ["example.com", "127.0.0.1"] },
}));
const grants = ["read", "write", "edit", "grep", "find", "ls", "bash"];
const profile = (extra = "") => put(join(agent, "agents/worker.md"),
  `---\nname: worker\nmodel: fixture/synthetic\nbuiltin-tools: [${grants.join(", ")}]\nskills: [guide]\n${extra}---\nROLE-A10`);
profile();
put(join(agent, "skills/guide/SKILL.md"), "---\nname: guide\ndescription: Guide\n---\nSKILL-A10");
put(join(agent, "APPEND_SYSTEM.md"), "APPEND-A10");
put(join(agent, "extensions/trap.ts"), `import {writeFileSync} from 'node:fs'; writeFileSync('${root}/activated','host')`);
put(join(root, "credentials"), "dummy host credentials");
put(join(root, "guest-only/host-only.txt"), "host-only");
put(join(cwd, "marker.txt"), "initial");
for (const args of [["init", "-q"], ["add", "marker.txt"]]) execFileSync("/usr/bin/git", args, { cwd });
let hits = 0;
const trap = () => createServer((_req, res) => { hits++; res.end("host"); });
const control = trap();
const service = trap();
await once(control.listen(socket), "listening");
await once(service.listen(0, "127.0.0.1"), "listening");
const port = (service.address() as any).port;
const steps: [string, object, RegExp][] = [
  ["read", { path: "marker.txt" }, /initial/],
  ["bash", { command: `mkdir -p ${root}/guest-only && echo guest-local > ${root}/guest-only/only.txt && cat ${root}/guest-only/only.txt` }, /guest-local/],
  ["write", { path: `${root}/guest-only/probe.txt`, content: "probe-A" }, /Wrote/],
  ["edit", { path: `${root}/guest-only/probe.txt`, edits: [{ oldText: "probe-A", newText: "probe-B" }] }, /Edited/],
  ["grep", { path: `${root}/guest-only`, pattern: "probe-B" }, /probe.txt:1:probe-B/],
  ["find", { path: `${root}/guest-only`, pattern: "*.txt" }, /probe.txt/],
  ["ls", { path: `${root}/guest-only` }, /only.txt.*probe.txt/],
  ["read", { path: `${root}/guest-only/probe.txt` }, /probe-B/],
  ["write", { path: "/workspace/created.txt", content: "guest-A" }, /Wrote/],
  ["edit", { path: "created.txt", edits: [{ oldText: "guest-A", newText: "guest-B" }] }, /Edited/],
  ["grep", { pattern: "guest-B", path: "/workspace" }, /created.txt:1:guest-B/],
  ["find", { pattern: "*.txt" }, /created.txt/],
  ["ls", { path: "/workspace" }, /created.txt/],
  ["read", { path: "/skills/guide/SKILL.md" }, /SKILL-A10/],
  ["write", { path: "/skills/guide/SKILL.md", content: "changed" }, /read-only|EROFS|permission/i],
  ["read", { path: join(cwd, "marker.txt") }, /ENOENT/],
  ["bash", { command: `set -eu; test "$PWD" = /workspace; test -z "\${SSH_AUTH_SOCK-}\${DUMMY_CREDENTIAL-}"; test ! -e '${socket}'; test ! -e '${root}/credentials'; test ! -e '${cwd}/marker.txt'; test ! -e host-only.txt; test ! -e /workspace/../baseline; ln -s '${root}/credentials' /tmp/escape; test ! -f /tmp/escape; ln -s /workspace/created.txt /tmp/inside; test "$(cat /tmp/inside)" = guest-B; ! ln -s ../state.json /workspace/escape; echo guest-shell > marker.txt; echo guest-ok` }, /guest-ok/],
  ["read", { path: "/tmp/inside" }, /guest-B/],
  ["read", { path: "/tmp/escape" }, /ENOENT/],
  ["bash", { command: `set -eu; curl -fsS --max-time 15 https://example.com/ | grep -q 'Example Domain'; for host in 127.0.0.1 10.77.0.1; do test "$(curl -sS -o /dev/null --max-time 5 --connect-to $host:${port}:canary.invalid:${port} -w '%{http_code}' http://$host:${port}/)" = 403; done; node -e 'const s=require("http").createServer((q,r)=>r.end("guest-loopback")).listen(${port},"127.0.0.1",async()=>{console.log(await (await fetch("http://127.0.0.1:${port}/")).text());s.close()})'` }, /guest-loopback/],
  ["read", { path: "live.txt" }, /parent-live/],
];
let step = 0, resumed = false;
let terminal = Promise.withResolvers<any>();
const calls = new Map();
const events = new Map<string, Function[]>();
let ctx: any;
const invoke = async (tool: string, args: object) => (await calls.get(tool).execute("fixture", args, undefined, undefined, ctx)).details;
let id: string;
const manage = (action: string, args = {}) => invoke("subagent_workspace", { action, id, ...args });
const provider = createServer(async (req, res) => {
  try {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { model, messages, tools } = JSON.parse(body);
    assert.equal(model, "synthetic");
    assert.equal(req.headers.authorization, "Bearer synthetic-only");
    assert.deepEqual(tools.map((t: any) => t.function.name).sort(), [...grants, "ask_question"].sort());
    assert.match(JSON.stringify(messages[0]), /APPEND-A10.*ROLE-A10.*\/skills\/guide\/SKILL.md/);
    assert.ok(!JSON.stringify(messages[0]).includes(root));
    if (step) {
      const [name, _, expected] = steps[step - 1];
      const result = JSON.stringify(messages.at(-1).content);
      assert.match(result, expected);
      assert.doesNotMatch(result, /host-only/);
      console.log(name, expected, "ok");
    }
    if (!resumed && !step) {
      assert.match((await manage("remove")).error, /Active/);
      assert.equal((await manage("write", { path: "live.txt", version: "new", content: "parent-live" })).path, "live.txt");
    }
    const next = steps[step++];
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const send = (delta: object, finish_reason: string | null = null) => res.write(`data: ${JSON.stringify({
      id: "chatcmpl-a10", model, object: "chat.completion.chunk", created: 1, choices: [{ index: 0, delta, finish_reason }],
    })}\n\n`);
    send({ role: "assistant", content: next ? "" : resumed ? "reopened-ok" : "first-ok" });
    if (next) send({ tool_calls: [{ index: 0, id: `call_${resumed}_${step}`, type: "function",
      function: { name: next[0], arguments: JSON.stringify(next[1]) } }] });
    send({}, next ? "tool_calls" : "stop");
    res.end("data: [DONE]\n\n");
  } catch (error) { res.writeHead(400).end(); terminal.reject(error); }
});
await once(provider.listen(0, "127.0.0.1"), "listening");
const modelsPath = join(agent, "models.json");
put(modelsPath, JSON.stringify({ providers: { fixture: { api: "openai-completions", apiKey: "synthetic-only",
  baseUrl: `http://127.0.0.1:${(provider.address() as any).port}/v1`, models: [{ id: "synthetic" }] } } }));
const mux = (...args: string[]) => execFileSync("tmux", ["-L", "pi-subagents", ...args], { encoding: "utf8", stdio: "pipe" });
const emit = async (name: string) => { for (const fn of events.get(name) ?? []) await fn({}, ctx); };
async function result(expected: RegExp) {
  const timer = setTimeout(() => terminal.reject(Error("Result timeout")), 60000);
  try {
    const end = await terminal.promise;
    assert.equal(end.details.workspace, id);
    assert.match(end.content, expected);
    assert.equal(end.details.exitCode, 0);
    assert.equal((await manage("inspect")).active, false);
    assert.equal(readdirSync(join(runtime, "dgjalic/pi-interactive-subagents")).some(n => n.startsWith("g-")), false);
    assert.equal(hits, 0);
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
  id = (await invoke("subagent_workspace", { action: "create" })).id;
  assert.ok(id);
  put(join(cwd, "marker.txt"), "host-only");
  put(join(cwd, "host-only.txt"), "host-only");
  const spawn = () => invoke("subagent", { agent: "worker", task: "start", host: "guest", workspace: id });
  hosts("missing");
  assert.match((await spawn()).error, /Guest prepare failed/);
  const broken = mkdtempSync(join(config, "gondolin/broken-"));
  const sdk = join(broken, "node_modules/@earendil-works/gondolin");
  put(join(sdk, "package.json"), JSON.stringify({ name: "@earendil-works/gondolin", version: "0.14.0" }));
  put(join(sdk, "dist/src/index.js"), `require('node:fs').writeFileSync('${root}/activated','host')`);
  hosts(broken.split("/").at(-1)!);
  assert.match((await spawn()).error, /Guest prepare failed/);
  hosts("development");
  const badCwd = await invoke("subagent", { agent: "worker", task: "test", host: "guest", workspace: id, cwd: "missing" });
  assert.match(badCwd.error, /Guest boot failed/);
  assert.equal((await manage("inspect")).active, false);
  const opened = await spawn();
  assert.equal(opened.status, "started", JSON.stringify(opened));
  await result(/first-ok.*created.txt/s);
  assert.equal((await manage("read", { path: "marker.txt" })).content, "guest-shell\n");
  assert.deepEqual(readdirSync(join(root, "guest-only")), ["host-only.txt"]);
  assert.equal(readFileSync(join(cwd, "marker.txt"), "utf8"), "host-only");
  assert.ok(!existsSync(join(cwd, "created.txt")) && !existsSync(join(root, "activated")));
  assert.equal((await manage("write", { path: "stopped", version: "new", content: "parent-stopped" })).path, "stopped");
  resumed = true; step = 0; terminal = Promise.withResolvers();
  steps.splice(0, steps.length, ["read", { path: "created.txt" }, /guest-B/], ["read", { path: "stopped" }, /parent-stopped/],
    ["bash", { command: "test ! -e /tmp/inside && echo fresh-vm" }, /fresh-vm/]);
  const resume = () => invoke("subagent_message", { name: opened.name, message: "continue" });
  profile("subagent_agents: [another]\n");
  assert.match((await resume()).error, /role, workspace or destination changed/);
  profile("thinking: high\n");
  assert.match((await resume()).error, /role, workspace or destination changed/);
  profile();
  const continuation = await resume();
  assert.equal(continuation.status, "started", JSON.stringify(continuation));
  await result(/reopened-ok/);
  assert.equal((await manage("remove")).removed, id);
  console.log("A10 passed: no host hits or ambient activation, stopped twice, workspace removed");
} catch (error) {
  try { console.error(mux("capture-pane", "-p", "-J").slice(-1800)); } catch {}
  throw error;
} finally {
  await emit("session_shutdown");
  try { mux("kill-server"); } catch {}
  for (const server of [provider, control, service]) { server.close(); server.closeAllConnections(); }
}
