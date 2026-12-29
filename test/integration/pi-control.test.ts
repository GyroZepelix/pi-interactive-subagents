// Non-model A3 checks. All sockets, sessions and tmux servers are disposable.
import assert from "node:assert/strict";
import { it } from "node:test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
  chmodSync, existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync,
  renameSync, rmSync, symlinkSync, writeFileSync,
} from "node:fs";
import { watch } from "node:fs/promises";
import { createConnection } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { __test__ as parent } from "../../pi-extension/subagents/index.ts";
import runtimeControl from "../../pi-extension/subagents/subagent-runtime-control.ts";
import {
  CONTROL_RUNTIME_ENV, lookupPiBinding, releasePiBinding, reservePiBinding, verifiedEndpoint,
} from "../../pi-extension/subagents/pi-control-binding.ts";
import { MAX_CONTROL_BYTES, sendPiControl, servePiControl } from "../../pi-extension/subagents/pi-control.ts";
import { sendPiResume, sendPiSpawn } from "../../pi-extension/subagents/local-launch.ts";
import { createStatusState } from "../../pi-extension/subagents/status.ts";
import { findLiveTaggedPane, shellEscape } from "../../pi-extension/subagents/tmux.ts";
import { encodeQuestionAnswer, questionRequestPath, readQuestionRequest } from "../../pi-extension/subagents/question-protocol.ts";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const name = "fixture";

async function isolated(run: (root: string, session: string, id: string) => Promise<void>, fallback = false) {
  const root = mkdtempSync("/tmp/pc-");
  const saved = { ...process.env };
  try {
    if (fallback) delete process.env.XDG_RUNTIME_DIR;
    else process.env.XDG_RUNTIME_DIR = root;
    process.env.TMUX_TMPDIR = root;
    delete process.env.TMUX;
    delete process.env.TMUX_PANE;
    const session = join(root, "session.jsonl");
    const id = randomUUID();
    writeFileSync(session, JSON.stringify({ type: "session", version: 3, id, cwd: root, timestamp: new Date().toISOString() }) + "\n");
    await run(root, session, id);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
    parent.setOrphanPaneOpsForTest(null);
    rmSync(root, { force: true, recursive: true });
  }
}

function raw(path: string, data: Buffer | string) {
  return new Promise<string>((resolve, reject) => {
    let reply = "";
    const socket = createConnection(path, () => socket.end(data));
    socket.on("data", chunk => { reply += chunk; });
    socket.on("close", () => resolve(reply));
    socket.on("error", (error: any) => { if (error.code !== "ECONNRESET") reject(error); });
  });
}

it("uses a private short fallback, bounded frames, one command per id and exact receipts", () => isolated(async (_, file, sessionId) => {
  const binding = reservePiBinding(file, randomUUID());
  const seen: string[] = [];
  const abort = new AbortController();
  const close = await servePiControl(binding, sessionId, input => {
    seen.push(input.text);
    if (input.text === "lost") abort.abort(); // after execution, before reading the receipt
    return "submitted";
  });
  const path = verifiedEndpoint(binding);
  try {
    assert.ok(path.startsWith("/tmp/") && Buffer.byteLength(path) < 104);
    assert.equal(lstatSync(dirname(path)).mode & 0o777, 0o700);
    assert.equal(lstatSync(path).mode & 0o777, 0o600);
    assert.equal(lstatSync(path).uid, process.getuid!());
    const cmd = { version: 1, id: randomUUID(), run: binding.run, type: "steer", text: "hello" };
    for (const data of ["{", "[]", Buffer.from([255]), JSON.stringify({ ...cmd, version: 2 }),
      JSON.stringify({ ...cmd, run: randomUUID() }), JSON.stringify({ ...cmd, id: "bad" }),
      JSON.stringify({ ...cmd, extra: true }), JSON.stringify({ ...cmd, text: "x".repeat(MAX_CONTROL_BYTES) }),
      JSON.stringify(cmd) + JSON.stringify(cmd)]) assert.equal(await raw(path, data), "");
    assert.deepEqual(seen, []);
    assert.equal(await sendPiControl(binding, { type: "steer", text: "🚀".repeat(20000) }), "rejected");
    const steer = { type: "steer" as const, text: "lost" };
    assert.equal(await sendPiControl(binding, steer, { id: cmd.id, signal: abort.signal }), "unconfirmed");
    assert.equal(await sendPiControl(binding, steer, { id: cmd.id }), "rejected");
    assert.deepEqual(seen, ["lost"]);
    chmodSync(path, 0o666);
    assert.equal(await sendPiControl(binding, steer), "unavailable");
    chmodSync(path, 0o600);
  } finally { close(); }
  assert.equal(existsSync(path), false);
  assert.equal(lookupPiBinding(file), null);
}, true));

it("preserves pending questions across parent shutdown and resolves exactly one racing answer", () => isolated(async (_, file, sessionId) => {
  const binding = reservePiBinding(file, randomUUID());
  Object.assign(process.env, {
    [CONTROL_RUNTIME_ENV]: binding.runtime, PI_SUBAGENT_SESSION: file, PI_SUBAGENT_ID: binding.run,
    PI_SUBAGENT_NAME: name, PI_SUBAGENT_AUTO_EXIT: "1",
  });
  const handlers: Record<string, Function> = {};
  let tool: any;
  let shutdowns = 0;
  const steers: unknown[] = [];
  runtimeControl({
    on(event: string, handler: Function) { handlers[event] = handler; },
    registerTool(t: any) { tool = t; }, getAllTools: () => [], registerShortcut() {},
    sendUserMessage(...args: unknown[]) { steers.push(args); },
  } as any);
  const ctx = {
    ui: { setWidget() {} }, shutdown() { shutdowns++; }, hasPendingMessages: () => false,
    sessionManager: { getSessionFile: () => file, getSessionId: () => sessionId },
  };
  await handlers.session_start({}, ctx);
  const path = verifiedEndpoint(binding);
  const ask = () => tool.execute("ask", { question: "Proceed?" });
  const send = (questionId: string, text: string) => sendPiControl(binding, { type: "answer", questionId, text });
  try {
    const first = ask();
    const id = readQuestionRequest(questionRequestPath(file))!.id;
    const running = {
      name, control: binding, id: binding.run, sessionFile: file, surface: "%3", startTime: Date.now(),
      statusState: createStatusState({ source: "pi", startTimeMs: Date.now() }), task: "", interactive: false,
    };
    parent.deliverPendingQuestion(running);
    const controller = new AbortController();
    controller.abort();
    await parent.watchSubagent(running, controller.signal);
    assert.equal(readQuestionRequest(questionRequestPath(file))!.id, id);
    handlers.agent_settled({}, ctx);
    assert.equal(shutdowns, 0);
    assert.equal(handlers.input({ text: encodeQuestionAnswer(id, "forged") }).action, "handled");
    assert.equal(await send(randomUUID(), "wrong"), "rejected");
    assert.equal(await sendPiControl(binding, { type: "steer", text: "not an answer" }), "rejected");
    const answers = ["first\nanswer", "other answer"];
    parent.runningSubagents.set(binding.run, running);
    const results = await Promise.all([
      parent.handleSubagentSteer({ name, message: answers[0] }).then(result => (result.details as any).status),
      send(id, answers[1]),
    ]);
    assert.deepEqual([...results].sort(), ["delivered", "rejected"]);
    assert.equal((await first).details.answer, answers[results.indexOf("delivered")]);
    parent.runningSubagents.delete(binding.run);
    const next = ask();
    assert.equal(await send(id, "stale"), "rejected");
    const orphan = await parent.guardLiveOrphan(name, { sessionFile: file, sessionId }, "after restart");
    assert.equal(orphan?.details.status, "delivered");
    assert.equal((await next).details.answer, "after restart");
    assert.deepEqual(steers, []);
    parent.runningSubagents.set(binding.run, running);
    parent.reconcilePendingQuestion(running);
    const message = "!not a shell command\n/quit";
    const response = await parent.handleSubagentSteer({ name, message });
    assert.equal((response.details as any).status, "submitted");
    assert.deepEqual(steers, [[message, { deliverAs: "steer", expandPromptTemplates: false }]]);
    parent.runningSubagents.delete(binding.run);
    handlers.agent_settled({}, { ...ctx, hasPendingMessages: () => true });
    assert.equal(shutdowns, 0);
    handlers.agent_settled({}, ctx);
    assert.equal(shutdowns, 1);
    assert.equal(existsSync(path), false);
  } finally {
    parent.runningSubagents.delete(binding.run);
    handlers.session_shutdown({ reason: "quit" });
  }
}));

it("fails closed on binding, runtime, session, pane and endpoint drift; cleanup cannot claim a successor", () => isolated(async (root, file, sessionId) => {
  const binding = reservePiBinding(file, randomUUID());
  let calls = 0;
  const close = await servePiControl(binding, sessionId, () => { calls++; return "submitted"; });
  const path = verifiedEndpoint(binding);
  const marker = `${realpathSync(file)}.control/${binding.run}`;
  const entry = { sessionFile: file, sessionId };
  const send = () => parent.guardLiveOrphan(name, entry, "never fall back");
  let run = binding.run;
  parent.setOrphanPaneOpsForTest({ find: () => ({ status: "found", controlRun: run, surface: "%9" }), send: () => { calls++; } });
  try {
    assert.ok(path.startsWith(root));
    assert.throws(() => reservePiBinding(file, randomUUID()));
    assert.throws(() => lookupPiBinding(file, ""));
    assert.equal((await parent.guardLiveOrphan(name, { ...entry, sessionId: randomUUID() }, "wrong"))?.details.status, "unknown");
    renameSync(marker, marker + ".bad");
    assert.equal((await send())?.details.status, "unknown");
    renameSync(marker + ".bad", marker);
    run = randomUUID();
    assert.equal((await send())?.details.status, "unknown");
    run = binding.run;
    renameSync(path, path + "-moved");
    symlinkSync(path + "-moved", path);
    assert.equal((await send())?.details.status, "unavailable");
    rmSync(path);
    renameSync(path + "-moved", path);
    assert.equal(calls, 0);
  } finally { close(); }
  assert.equal((await send())?.details.status, "unknown");
  const successor = reservePiBinding(file, randomUUID());
  assert.equal(releasePiBinding(binding, "completed"), false);
  assert.deepEqual(lookupPiBinding(file), successor);
  assert.equal(releasePiBinding(successor, "completed"), true);
}));

async function published(path: string) {
  const changes = watch(dirname(path), { signal: AbortSignal.timeout(15000) });
  try {
    if (!existsSync(path)) for await (const _ of changes) if (existsSync(path)) break;
    return readFileSync(path, "utf8");
  } finally { await changes.return?.(); }
}

it("steers real fresh and resumed Pi in disposable tmux without consuming the editor draft or invoking a provider", () => isolated(async (root, sessionFile, sessionId) => {
  const env = {
    HOME: root, TMPDIR: root, TMUX_TMPDIR: root, LC_ALL: "en_US.UTF-8", TERM: "xterm-256color",
    PATH: `${repo}/node_modules/.bin:${process.env.PATH}`, SHELL: "/bin/bash", PI_OFFLINE: "1",
  };
  const tmux = (...args: string[]) => execFileSync("tmux", ["-L", "pi-subagents", "-f", "/dev/null", ...args], { env, cwd: root, encoding: "utf8" }).trim();
  const fixture = join(root, "fixture.ts");
  // Intercept ALL inputs before Pi selects a model. Observe the actual TUI editor.
  writeFileSync(fixture, `import {writeFileSync,renameSync} from "node:fs";
    export default (pi) => {
      pi.on("session_start", (_,ctx) => ctx.ui.setEditorText("unfinished draft"));
      pi.on("input", (event,ctx) => {
        const path = process.env.PI_SUBAGENT_ACTIVITY_FILE + "." + event.source;
        writeFileSync(path + ".tmp", JSON.stringify({draft: ctx.ui.getEditorText(), text: event.text, pid: process.pid, session:ctx.sessionManager.getSessionFile(), id:ctx.sessionManager.getSessionId()}));
        renameSync(path + ".tmp", path);
        return {action:"handled"};
      });
    };`);
  let oldRun = "";
  for (const resume of [false, true]) {
    const pane = tmux("new-session", "-d", "-s", "control", "-P", "-F", "#{pane_id}", "exec /bin/bash --noprofile --norc -i");
    const id = randomUUID();
    const surface = `pi-subagents:${pane}`;
    const activityFile = join(root, id);
    const options = {
      id, name, agent: name, sessionFile, surface, activityFile, artifactDir: root, agentDir: join(root, "agent"),
      sandboxArgs: ["--no-extensions", "--no-builtin-tools", "--no-skills", "-e", shellEscape(join(repo, "pi-extension/subagents/subagent-runtime-control.ts")), "-e", shellEscape(fixture)],
      capabilityEnvironment: [], autoExit: false, cwd: root,
    };
    try {
      const launch = resume ? sendPiResume({ ...options, message: "continue" }) : sendPiSpawn({ ...options, taskDelivery: "artifact", fullTask: "start" });
      const binding = launch.control!;
      const initial = JSON.parse(await published(activityFile + ".interactive"));
      assert.match(initial.text, resume ? /continue/ : /start/);
      assert.equal(initial.draft, "unfinished draft");
      assert.equal(initial.id, sessionId);
      assert.equal(realpathSync(initial.session), realpathSync(sessionFile));
      assert.deepEqual(findLiveTaggedPane(sessionFile), { status: "found", surface, controlRun: id });
      const text = "!touch unexpected\n/quit\n$(echo hello)";
      if (resume) {
        assert.equal(await raw(verifiedEndpoint(binding), JSON.stringify({ version: 1, id: randomUUID(), run: oldRun, type: "steer", text })), "");
      }
      const result = await parent.guardLiveOrphan(name, { sessionFile, sessionId }, text);
      assert.equal(result?.details.status, "submitted");
      assert.deepEqual(JSON.parse(await published(activityFile + ".extension")), { ...initial, text });
      assert.equal(existsSync(join(root, "unexpected")), false);
      // Kill only our isolated child. The script's completion file confirms exit.
      process.kill(initial.pid, "SIGKILL");
      assert.notEqual(Number(await published(launch.doneFile)), 0);
      assert.equal((await parent.guardLiveOrphan(name, { sessionFile, sessionId }, "do not replay"))?.details.status, "unknown");
      assert.equal(lookupPiBinding(sessionFile), null);
      assert.equal(await parent.guardLiveOrphan(name, { sessionFile, sessionId }, "explicit continuation"), null);
      oldRun = id;
    } finally { tmux("kill-session", "-t", "control"); }
  }
}));
