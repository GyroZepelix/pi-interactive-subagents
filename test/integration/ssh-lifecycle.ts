// Manual proof only. Requires an explicitly approved disposable Linux target
// with the synthetic provider fixture, and a dedicated pinned config file.
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";

assert.equal(process.env.APPROVED_A7_SSH, "a7-fixture");
const extended = process.env.APPROVED_A8_SSH === "a7-fixture";
const config = process.env.A7_CONFIG!;
assert.ok(config?.startsWith("/tmp/") && existsSync(config));
const root = mkdtempSync("/tmp/a7-rpc-");
const cli = resolve(import.meta.dirname, "../../node_modules/.bin/pi");
const fixture = join(import.meta.dirname, "fixtures/ssh-client.ts");
const relay = join(import.meta.dirname, "fixtures/ssh-relay.ts");
const env = { HOME: root, TMPDIR: root, TMUX_TMPDIR: root, XDG_RUNTIME_DIR: root, SHELL: "/bin/bash",
  PATH: `${root}:${process.env.PATH}`, LC_ALL: "en_US.UTF-8", TERM: "xterm-256color", PI_OFFLINE: "1",
  PI_CODING_AGENT_DIR: join(root, "agent") };
const options = { cwd: root, env };
const mux = (...args: string[]) => execFileSync("tmux", ["-L", "pi-subagents", ...args], { ...options, encoding: "utf8", stdio: "pipe" }).trim();
const file = (name: string) => join(root, name);
const put = (name: string, value: string) => writeFileSync(file(name), value, { mode: 0o700 });
const log = (name: string) => existsSync(file(name)) ? readFileSync(file(name), "utf8").trim().split("\n") : [];
const events = () => log("events").map(line => JSON.parse(line));
const messages = (type: string) => events().filter(e => e.message?.customType === "subagent_" + type);
const connections = () => log("calls").filter(line => line === "-T").length;
const session = file("parent.jsonl");
let parent: ChildProcess;
let replies: any[] = [];
let count = 0;
const screen = () => {
  try { return mux("capture-pane", "-p", "-J"); } catch { return ""; }
};
async function until<T>(probe: () => T | Promise<T>, phase: string) {
  const end = Date.now() + 20000;
  do {
    const result = await probe();
    if (result) return result;
    await delay(100);
  } while (Date.now() < end);
  throw new Error(JSON.stringify({ phase, connections: connections(), results: messages("result").map(e => {
    const { name, route, exitCode } = e.message.details;
    return { name, route, exitCode };
  }), calls: log("provider") }));
}
async function start() {
  const n = events().filter(e => e.ready).length;
  replies = [];
  parent = spawn(cli, ["--mode", "rpc", "--session", session, "-ne", "--no-mcp", "--no-skills", "--no-builtin-tools", "-e", fixture, ...(extended ? ["-e", relay] : [])], options);
  createInterface({ input: parent.stdout! }).on("line", line => replies.push(JSON.parse(line)));
  parent.stderr!.resume();
  await until(() => events().filter(e => e.ready).length > n, "parent ready");
}
async function stop() {
  if (!parent || parent.exitCode !== null || parent.signalCode !== null) return;
  const closed = once(parent, "close");
  parent.stdin!.end();
  await closed;
}
async function prompt(message: string) {
  const id = String(++count);
  parent.stdin!.write(JSON.stringify({ id, type: "prompt", message }) + "\n");
  const result = await until(() => replies.find(e => e.id === id), "RPC response");
  assert.equal(result.data?.disposition, "handled");
}
async function tool(params: object) {
  const n = events().length;
  await prompt("/fixture " + JSON.stringify({ name: "worker", ...params }));
  return events().slice(n).filter(e => e.details).map(e => e.details);
}
let run: string;
async function control(op: string, fields = {}) {
  const id = "a7-" + ++count;
  await prompt("/subagent-control " + JSON.stringify({ v: 1, id, op, ...(op !== "list" && { name: "worker", run }), ...fields }));
  const reply = replies.filter(e => e.statusKey === "subagent-control" && e.statusText).at(-1);
  const result = JSON.parse(reply.statusText);
  assert.equal(result.id, id);
  return result;
}
const visible = (text: string) => until(async () => (await control("read")).messages?.some((m: any) => m.text === text), text);
async function interrupt(action?: () => Promise<void>) {
  const n = connections();
  put("blocked", "");
  try {
    await until(() => existsSync(file("lost")), "disconnect");
    if (action) await action();
  } finally { unlinkSync(file("blocked")); unlinkSync(file("lost")); }
  await until(() => connections() > n, "replacement SSH");
}
async function proveRelay() {
  const calls = () => log("provider");
  const result = (name: string) => until(() => messages("result").find(e => e.message.details.name === name)?.message, name);
  const launch = async (name: string, model = "relay/stream") => {
    const [opened] = await tool({ name, host: "lab", agent: "relay", task: name + "-a8", model });
    assert.equal(opened.status, "started");
    return opened.id;
  };
  const pane = async (text: string) => until(() => {
    try {
      return mux("list-panes", "-a", "-F", "#{pane_id}").split("\n")
        .find(id => mux("capture-pane", "-p", "-J", "-t", id).includes(text));
    } catch { return undefined; }
  }, "preview " + text);
  await launch("slow");
  await launch("ask");
  const slow = await pane("preview-slow-a8");
  assert.notEqual(await pane("preview-ask-a8"), slow);
  assert.deepEqual((await control("list")).running.map((r: any) => r.route), ["relay", "relay"]);
  mux("send-keys", "-t", slow, "Escape");
  await until(() => calls().includes("canceled-slow-a8"), "upstream cancel");
  mux("send-keys", "-t", slow, "C-d", "C-d");
  await result("slow");
  await interrupt(async () => {
    put("release", "");
    await until(() => calls().includes("sent-final"), "offline final");
  });
  const questions = () => messages("question").filter(e => e.message.details.name === "ask");
  await until(() => questions().length === 1, "relayed tool");
  assert.equal((await tool({ name: "ask", message: "answer-a8" }))[0].status, "delivered");
  assert.match((await result("ask")).content, /finished-answer-a8/);
  assert.equal(questions().length, 1);
  assert.deepEqual(calls().sort(), ["answer-a8", "ask-a8", "canceled-slow-a8", "sent-final", "slow-a8"]);
  console.log("concurrent relayed previews, isolated cancellation, offline final, one child tool dispatch and reply");
  for (const [name, model, route] of [["invalid", "broken/invalid", "direct"], ["exhausted", "quota/exhausted", "direct"],
    ["missing", "missing/unavailable", "relay"]]) {
    await launch(name, model);
    const failed = await result(name);
    assert.equal(failed.details.exitCode, 1);
    assert.equal(failed.details.route, route);
  }
  assert.equal(calls().length, 5);
  await launch("retry");
  assert.match((await result("retry")).content, /finished-retry-a8/);
  assert.deepEqual(calls().slice(5), ["retry-a8", "retry-a8"]);
  console.log("invalid, exhausted and missing-parent denied; Pi retried one transient relay failure");
  await launch("replace");
  await pane("preview-replace-a8");
  await stop();
  await start();
  assert.deepEqual((await control("list")).running, []);
  const [continued] = await tool({ name: "replace", message: "continue-a8" });
  assert.equal(continued.status, "submitted");
  assert.match((await result("replace")).content, /finished-continue-a8/);
  assert.equal(calls().filter(s => s === "replace-a8").length, 1);
  assert.equal(calls().filter(s => s === "continue-a8").length, 1);
  assert.doesNotMatch(JSON.stringify([events(), replies, readFileSync(session, "utf8")]), /PARENT-SENTINEL|DIAGNOSTIC|invalid-only|quota-only|ROLE-A8/);
  console.log("parent replacement, explicit continuation, no duplicate generation or diagnostic leak; connections", log("calls").length);
}
try {
  for (const dir of ["agent/agents", ".config/dgjalic/pi-interactive-subagents"]) mkdirSync(file(dir), { recursive: true });
  put("agent/agents/reader.md", "---\nname: reader\nauto-exit: false\nbuiltin-tools: []\nmodel: fixture/synthetic\n---\nROLE-A7\n");
  put("agent/APPEND_SYSTEM.md", "APPEND-A7");
  if (extended) put("agent/agents/relay.md", "---\nname: relay\nbuiltin-tools: []\nmodel: relay/stream\n---\nROLE-A8\n");
  put("parent.jsonl", JSON.stringify({ type: "session", id: randomUUID(), cwd: root, version: 3, timestamp: new Date().toISOString() }) + "\n");
  const grant = (connection: string) => put(".config/dgjalic/pi-interactive-subagents/destinations.json",
    JSON.stringify({ lab: { type: "ssh", connection, graceSeconds: 7 } }));
  grant("a7-fixture");
  // Interrupt only a child owned by this wrapper. Never inspect other clients,
  // user SSH settings or private key content. Refuse every other alias.
  put("ssh", `#!${process.execPath}
const fs = require('node:fs'), cp = require('node:child_process');
const args = process.argv.slice(2), base = process.env.HOME + '/';
if (args.at(-2) !== 'a7-fixture' || fs.existsSync(base+'blocked')) process.exit(1);
const counter = base+'calls'; fs.appendFileSync(counter, args[0]+'\\n');
if(fs.readFileSync(counter,'utf8').trim().split('\\n').length > ${extended ? 48 : 32}) process.exit(1);
const child = cp.spawn('/usr/bin/ssh', ['-F', ${JSON.stringify(config)}, ...args], {stdio:'inherit'});
const drop = () => child.kill('SIGTERM');
if(args[0]==='-T') setInterval(() => { if(fs.existsSync(base+'blocked')) {drop(); fs.writeFileSync(base+'lost','');} }, 30);
process.on('SIGTERM', drop); child.on('close',code => process.exit(code ?? 1));
`);
  await start();
  const [launched] = await tool({ host: "lab", agent: "reader", task: "begin-a7" });
  assert.equal(launched.status, "started", JSON.stringify(launched));
  run = launched.id;
  await visible("first-visible");
  await until(() => screen().includes("first-visible"), "real viewer");
  assert.ok(!replies.filter(e => e.statusKey === "subagents").some(e => e.statusText?.includes("sessionFile")));
  await interrupt();
  await visible("first-visible");
  mux("send-keys", "-l", "draft-a7");
  assert.equal((await control("steer", { text: "ask-a7" })).status, "submitted");
  await until(() => messages("question").length === 1, "question");
  assert.ok(screen().includes("draft-a7"));
  mux("kill-pane");
  await interrupt();
  const q = await until(async () => (await control("read")).question, "recover question");
  assert.equal(q.text, "Proceed A7?");
  assert.equal((await control("answer", { questionId: randomUUID(), text: "wrong" })).status, "rejected");
  assert.equal((await control("answer", { questionId: q.id, text: "answer-a7" })).status, "delivered");
  await visible("answered-visible");
  assert.equal(messages("question").length, 1);
  console.log("actual tmux viewer, draft, steer, transcript, viewer loss, reconnect before and after question, correlated answer");
  await stop();
  const before = connections();
  await start();
  assert.deepEqual((await control("list")).running, []);
  grant("retargeted");
  assert.ok((await tool({ message: "ask-a7" }))[0].error);
  grant("a7-fixture");
  assert.equal(connections(), before);
  const [live] = await tool({ message: "ask-a7" });
  assert.equal(live.status, "submitted", JSON.stringify(live));
  assert.equal(live.id, run);
  await until(() => messages("question").length === 2, "live continuation");
  assert.equal((await tool({ message: "answer-a7" }))[0].status, "delivered");
  await until(() => screen().split("answered-visible").length >= 3, "second answer");
  await interrupt(async () => {
    mux("send-keys", "C-u", "C-d", "C-d");
    await until(() => !screen(), "offline exit");
  });
  await until(() => messages("result").length === 1, "offline result");
  assert.match(messages("result")[0].message.content, /answered-visible/);
  console.log("parent replacement without scan, retarget refusal, live same-run continuation and offline result");
  const race = await tool({ message: "race" });
  assert.equal(race.filter(r => r.error).length, 1);
  run = race.find(r => !r.error).id;
  assert.notEqual(run, launched.id);
  await until(() => messages("question").length === 3, "resumed question");
  await interrupt(async () => { await until(() => !screen(), "target-enforced grace"); });
  await until(() => messages("result").length === 2, "expiry result");
  assert.match(messages("result")[1].message.details.errorMessage, /expired/);
  await stop();
  await start();
  const [resumed] = await tool({ message: "continue-a7" });
  assert.equal(resumed.status, "started", JSON.stringify(resumed));
  await until(() => messages("result").length === 3, "final continuation");
  assert.match(messages("result")[2].message.content, /continued-visible/);
  assert.equal(messages("question").length, 3);
  assert.deepEqual((await control("list")).running, []);
  console.log("two resumes, single writer, target expiry, explicit post-expiry resume; connections", log("calls").length);
  assert.ok(messages("result").every(e => e.message.details.route === "direct"));
  if (extended) await proveRelay();
} finally {
  await stop();
  try { mux("kill-server"); } catch {}
  rmSync(root, { force: true, recursive: true, maxRetries: 5 });
}
