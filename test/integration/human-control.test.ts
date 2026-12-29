// Real working-tree Pi CLI clients, no credentials, inference or shared tmux.
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { it } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { shellEscape } from "../../pi-extension/subagents/tmux.ts";

const repo = resolve(import.meta.dirname, "../..");
const cli = join(repo, "node_modules/.bin/pi");
const fixture = join(import.meta.dirname, "fixtures/human-client.ts");
const runtime = join(repo, "pi-extension/subagents/subagent-runtime-control.ts");

async function until<T>(probe: () => T | Promise<T>, diagnostic: () => string): Promise<NonNullable<T>> {
  const deadline = Date.now() + 20000;
  do {
    const value = await probe();
    if (value) return value;
    await delay(50);
  } while (Date.now() < deadline);
  throw new Error(diagnostic());
}

for (const mode of ["rpc", "tui"]) it(`controls one live regular Pi run directly from ${mode}`, async () => {
  const root = mkdtempSync("/tmp/hc-");
  const env = {
    HOME: root, TMPDIR: root, TMUX_TMPDIR: root, XDG_RUNTIME_DIR: root, LC_ALL: "en_US.UTF-8",
    TERM: "xterm-256color", PATH: `${root}:${process.env.PATH}`, SHELL: "/bin/bash", PI_OFFLINE: "1",
    PI_CODING_AGENT_DIR: join(root, "agent"),
  };
  const options = { cwd: root, env };
  const tmux = (...args: string[]) => execFileSync("tmux", ["-L", "human", "-f", "/dev/null", ...args],
    { ...options, encoding: "utf8" }).trim();
  const rpc = mode === "rpc";
  const output: any[] = [];
  const file = join(root, "events");
  const events = (): any[] => existsSync(file) ? readFileSync(file, "utf8").trim().split("\n").map(line => JSON.parse(line)) : [];
  let pane = "";
  let client: ChildProcess | undefined;
  let errors = "";
  const screen = () => tmux("capture-pane", "-p", "-J", "-t", pane).replace(/\s/g, "");
  const diagnostic = () => JSON.stringify({ errors, events: events(), output: output.slice(-6), screen: pane && screen() });
  const event = (test: (e: any) => boolean) => until(() => events().find(test), diagnostic);
  try {
    mkdirSync(join(env.PI_CODING_AGENT_DIR, "agents"), { recursive: true });
    writeFileSync(join(env.PI_CODING_AGENT_DIR, "agents/fixture.md"), "---\nname: fixture\nbuiltin-tools: []\n---\nOffline test.");
    if (rpc) {
      // A different trusted catalog, never the child cwd. The TUI exercises
      // the unchanged default route against the global role of the same name.
      const source = join(realpathSync(root), "catalog");
      mkdirSync(join(source, ".pi/agents"), { recursive: true });
      writeFileSync(join(source, ".pi/agents/fixture.md"), "---\nname: fixture\nbuiltin-tools: []\n---\nAlternate role.");
      writeFileSync(join(source, ".pi/APPEND_SYSTEM.md"), "Source instructions.");
      writeFileSync(join(env.PI_CODING_AGENT_DIR, "trust.json"), JSON.stringify({ [source]: true }));
    }
    // The parent uses the production launch path. Replace only the runtime
    // extension argument with the test wrapper importing that same module.
    writeFileSync(join(root, "pi"), `#!/bin/bash
args=()
for arg in "$@"; do
  if [[ "$arg" == ${shellEscape(runtime)} ]]; then arg=${shellEscape(fixture)}; fi
  args+=("$arg")
done
exec ${shellEscape(cli)} "\${args[@]}"
`, { mode: 0o700 });
    const args = ["-ne", "--no-skills", "--no-builtin-tools", "-e", fixture];
    if (rpc) {
      client = spawn(cli, [...args, "--mode", "rpc"], options);
      createInterface({ input: client.stdout! }).on("line", line => output.push(JSON.parse(line)));
    } else {
      pane = tmux("new-session", "-d", "-s", "terminal", "-P", "-F", "#{pane_id}", cli, ...args);
      const attach = ["tmux", "-L", "human", "attach-session", "-t", "terminal"];
      client = spawn("python3", ["-c", "import pty,sys; pty.spawn(sys.argv[1:])", ...attach], options);
      client.stdout!.resume();
      await until(() => tmux("list-clients", "-F", "#{client_pid}"), diagnostic);
      tmux("resize-window", "-x", "600", "-y", "60");
    }
    client.stderr!.on("data", chunk => { errors += chunk; });
    await event(e => e.ready);
    let counter = 0;
    async function prompt(message: string) {
      if (!rpc) {
        tmux("send-keys", "-t", pane, "-l", message);
        tmux("send-keys", "-t", pane, "Enter");
        return;
      }
      const id = `outer-${++counter}`;
      client!.stdin!.write(JSON.stringify({ id, type: "prompt", message }) + "\n");
      const result = await until(() => output.find(e => e.type === "response" && e.id === id), diagnostic);
      assert.equal(result.data?.disposition, "handled", JSON.stringify(result));
    }
    async function command(op: string, fields = {}) {
      const id = `inner-${++counter}`;
      await prompt("/subagent-control " + JSON.stringify({ v: 1, id, op, ...fields }));
      if (!rpc) {
        const prefix = `{"v":1,"id":"${id}","status":`;
        return until(() => {
          const text = screen();
          const start = text.indexOf(prefix);
          if (start < 0) return;
          const end = text.lastIndexOf("}");
          try { return JSON.parse(text.slice(start, end + 1)); } catch { return; }
        }, diagnostic);
      }
      const replies = output.filter(e => e.method === "setStatus" && e.statusKey === "subagent-control");
      assert.equal(replies.at(-1)?.statusText, undefined);
      const reply = JSON.parse(replies.at(-2).statusText);
      assert.equal(reply.v, 1);
      assert.equal(reply.id, id);
      return reply;
    }

    await prompt("/fixture-start");
    const { launch } = await event(e => e.launch);
    assert.equal(launch.status, "started", diagnostic());
    await event(e => e.progress === "first-visible");
    const saved = JSON.parse(readFileSync(launch.sessionFile + ".loadout.json", "utf8"));
    assert.equal(saved.identity, rpc ? "Alternate role." : "Offline test.");
    if (rpc) {
      assert.equal(saved.defaultAppendSystem, "Source instructions.");
      assert.equal(realpathSync(saved.cwd), realpathSync(root));
    }
    await until(async () => (await command("list")).running[0]?.activity, diagnostic);
    const listed = (await command("list")).running[0];
    const target = { name: listed.name, run: listed.run };
    assert.deepEqual(target, { name: "fixture", run: launch.id });
    const first = await command("read", target);
    assert.equal(first.activity.event, "input");
    assert.deepEqual(first.messages, [{ role: "assistant", text: "first-visible" }]);
    assert.equal((await command("steer", { ...target, text: "continue" })).status, "submitted");
    await event(e => e.message?.customType === "subagent_question");
    const second = await command("read", { ...target, cursor: first.cursor });
    assert.deepEqual(second.messages, [{ role: "assistant", text: "second-visible" }]);
    assert.equal(second.question.text, "Proceed?");
    assert.equal(second.activity.event, "ask_question");
    assert.ok(!events().some(e => e.message?.customType === "subagent_result"));
    assert.equal((await command("answer", { ...target, questionId: launch.id, text: "wrong" })).status, "rejected");
    const answer = { ...target, questionId: second.question.id, text: "yes" };
    const receipt = await command("answer", answer);
    assert.equal(receipt.questionId, answer.questionId);
    assert.equal(receipt.status, "delivered");
    const { message } = await event(e => e.message?.customType === "subagent_result");
    assert.equal(message.details.exitCode, 0, diagnostic());
    assert.match(message.content, /final-visible/);
    assert.equal((await command("answer", answer)).status, "unavailable");
    assert.deepEqual((await command("list")).running, []);
    await prompt("/fixture-check");
    const check = await event(e => e.branch);
    assert.equal(check.pending, false);
    assert.equal(check.idle, true);
    assert.doesNotMatch(JSON.stringify(check.branch), /first-visible|second-visible|subagent-control/);
    assert.deepEqual(events().filter(e => e.unexpected), []);
    assert.deepEqual(events().filter(e => e.steer), [{ steer: "continue" }]);
    assert.deepEqual(events().filter(e => e.answer), [{ answer: { id: answer.questionId, question: "Proceed?", answer: "yes" } }]);
    const messages = events().filter(e => e.message);
    assert.deepEqual(messages.map(e => e.message.customType), ["subagent_question", "subagent_result"]);
    assert.ok(messages.every(e => e.options.triggerTurn && e.options.deliverAs === "steer"));
    if (rpc) {
      const statuses = output.filter(e => e.statusKey === "subagents");
      assert.deepEqual(JSON.parse(statuses[0].statusText), { v: 1, running: [
        { name: "fixture", agent: "fixture", state: "starting", sessionFile: launch.sessionFile },
      ] });
      assert.equal(statuses.at(-1).statusText, undefined);
      const widgets = output.filter(e => e.method === "setWidget" && e.widgetKey === "subagent-status");
      assert.equal(widgets[0].widgetLines[0], "Subagents: 1 running");
      assert.equal(widgets.at(-1).widgetLines, undefined);
      assert.equal(output.filter(e => e.method === "notify" && /finished/.test(e.message)).length, 1);
      assert.ok(!output.some(e => e.type === "agent_start"));
    }
  } finally {
    for (const server of ["human", "pi-subagents"]) {
      try { execFileSync("tmux", ["-L", server, "kill-server"], { ...options, stdio: "ignore" }); } catch {}
    }
    if (client && client.exitCode === null && client.signalCode === null) {
      const closed = once(client, "close");
      client.kill();
      await closed;
    }
    rmSync(root, { force: true, recursive: true, maxRetries: 5 });
  }
});
