import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { SshControl } from "../pi-extension/subagents/ssh-control.ts";
import { DEFAULT_GRACE_SECONDS, deadline } from "../pi-extension/subagents/ssh-owner.ts";
import type { SshNameRegistryEntry } from "../pi-extension/subagents/session.ts";

test("only a timely heartbeat can renew the same target-clock deadline", () => {
  const end = deadline(DEFAULT_GRACE_SECONDS, undefined, 120);
  assert.equal(end, 1920);
  assert.equal(deadline(10, end!, 1919), 1929);
  assert.equal(deadline(10, end!, 1920), null);
  assert.equal(deadline(10, end!, 1921), null);
  for (const bad of [0, -1, 1.5, NaN, 86401, Infinity]) assert.equal(deadline(bad), null);
});

function fixture(response: (command: any, connection: number) => object | Promise<object>) {
  const saved: SshNameRegistryEntry = {
    harness: "ssh", host: "a7", parentId: "parent", agent: "reader", sessionId: randomUUID(), endpoint: randomUUID(),
    model: null, cwd: null, digest: "b".repeat(64), profileFrom: null, defaultAppend: null,
  };
  const controller = new AbortController();
  const sent: any[] = [];
  let connections = 0;
  const open = () => {
    const n = ++connections;
    return {
      send(cmd: any) { sent.push(cmd); },
      stop() {},
      async receive() {
        const cmd = sent.at(-1);
        return { version: 1, sessionId: saved.sessionId, id: cmd.id, run: cmd.run, question: null, ...await response(cmd, n) };
      },
    } as any;
  };
  const control = new SshControl(saved, 5, controller.signal, open(), async () => open());
  return { sent, controller, control };
}

test("lost launch and input receipts reconnect by run only, recover one offline result, never resend", async () => {
  const { control, sent } = fixture((cmd, n) => {
    if (n === 1 || cmd.op === "input") throw new Error("lost receipt");
    if (n === 2) return { launched: false };
    return { terminal: { code: 0, expired: false, summary: "offline" } };
  });
  await control.start({}, "original", false);
  assert.equal(await control.input({ type: "steer", text: "uncertain" }), "unconfirmed");
  assert.equal(await control.input({ type: "steer", text: "offline" }), "unavailable");
  const result = await control.watch(() => assert.fail("no extra events"));
  assert.equal(result?.summary, "offline");
  assert.deepEqual(sent.map(c => c.op), ["open", "open", "input", "open"]);
  assert.equal(sent.filter(c => c.task).length, 1);
  for (const i of [1, 3]) {
    assert.equal(sent[i].run, control.run);
    assert.equal(sent[i].create, undefined);
    assert.equal(sent[i].resume, undefined);
  }
});

test("wrong-run receipts cannot authorize transcript access or delivery", async () => {
  for (const op of ["read", "input"]) {
    const { control } = fixture(cmd => cmd.op === "open" ? { launched: true } : {
      run: randomUUID(), status: "delivered", page: { cursor: 0, more: false, truncated: false, messages: [] },
    });
    await control.start({}, "original", false);
    if (op === "read") await assert.rejects(control.read());
    else assert.equal(await control.input({ type: "answer", questionId: randomUUID(), text: "answer" }), "unconfirmed");
  }
});

test("shutdown fences a late terminal receipt and never reconnects", async () => {
  const { control, controller, sent } = fixture(cmd => {
    if (cmd.op === "open") return { launched: true };
    controller.abort();
    return { terminal: { code: 0, expired: false, summary: "stale" } };
  });
  await control.start({}, "original", false);
  assert.equal(await control.watch(() => assert.fail("stale")), undefined);
  assert.deepEqual(sent.map(c => c.op), ["open", "poll"]);
});
