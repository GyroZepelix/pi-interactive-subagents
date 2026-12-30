import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as flush } from "node:timers/promises";
import { createAssistantMessageEventStream, isRetryableAssistantError } from "@earendil-works/pi-ai";
import { emptyMessage, installRelay, targetRoute } from "../pi-extension/subagents/inference.ts";
import { bindInference } from "../pi-extension/subagents/inference-relay.ts";
import { MAX_INFERENCE_BYTES } from "../pi-extension/subagents/pi-control.ts";

const model = { provider: "fixture", id: "model", api: "fixture", baseUrl: "parent-endpoint" } as any;
const other = { ...model, provider: "other" };
const done = { ...emptyMessage(model), stopReason: "toolUse" as const,
  content: [{ type: "toolCall" as const, id: "one", name: "read", arguments: { path: "test" } }] };
const transcript = { messages: [{ role: "user", content: "child", timestamp: 1 }] };

function pair(options: { selected?: string | null; models?: any[]; missing?: boolean; denied?: boolean } = {}) {
  const calls: any[] = [];
  const models = options.models ?? [model];
  const controller = new AbortController();
  const registry = {
    getAll: () => models, getError: () => undefined, hasConfiguredAuth: () => !options.missing,
    find: (provider: string, id: string) => models.find(m => m.provider === provider && m.id === id),
    streamSimple(actual: any, context: any, opts: any) {
      const stream = createAssistantMessageEventStream();
      calls.push({ actual, context, opts, stream });
      return stream;
    },
  };
  const make = () => bindInference({ modelRegistry: registry as any, model },
    options.selected === undefined ? "fixture/model" : options.selected, "low", async () => {
      if (options.denied) throw new Error("revoked private grants");
    }, controller.signal, 5);
  const parent = make();
  let adapter: any;
  const receive = installRelay({ registerProvider(_: string, input: any) { adapter = input; } } as any, model);
  const child = (update: Parameters<typeof receive>[0]) => receive(JSON.parse(JSON.stringify(update)));
  const start = (signal?: AbortSignal, context = transcript) => adapter.streamSimple(model, context, {
    signal, headers: { authorization: "private" }, apiKey: "child-key", env: { KEY: "child-key" },
  });
  const poll = () => parent.receive(child(parent.poll()));
  return { calls, controller, parent, child, start, poll, make };
}

test("only a positively absent authentication can use a relay, never broken or unknown state", async () => {
  const registry: any = { getError: () => undefined, getProvider: () => ({}), find: () => model,
    getProviderAuthStatus: () => ({ configured: false }), hasConfiguredAuth: () => false,
    getProviderAuth: async () => undefined, getApiKeyAndHeaders: async () => ({ ok: true }) };
  assert.equal(await targetRoute(registry, model, model.id), "relay");
  for (const change of [
    { getError: () => "credential store failed" }, { find: () => undefined }, { getProvider: () => undefined },
    { getProviderAuthStatus: () => ({ configured: false, source: "stored" }) },
    { getProviderAuthStatus: () => ({ configured: true }) }, { getProviderAuthStatus: () => ({}) },
    { getProviderAuth: async () => ({ auth: {} }) }, { getApiKeyAndHeaders: async () => ({ ok: false }) },
    { getApiKeyAndHeaders: async () => ({ ok: true, headers: { key: "broken" } }) },
  ]) assert.equal(await targetRoute({ ...registry, ...change }, model, model.id), undefined);
});

test("the parent binds explicit, short and default selections, with no child authority over provider options", async () => {
  for (const selected of ["fixture/model", "model", null]) {
    const { parent, child, calls, start } = pair({ selected });
    start();
    const request = child(parent.poll());
    assert.doesNotMatch(JSON.stringify(request), /private|child-key/);
    const attack = { ...request, model: { ...model, baseUrl: "elsewhere", headers: { private: true } },
      headers: { private: true }, env: { private: true }, apiKey: "secret", options: { private: true } };
    parent.receive(attack);
    await flush();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].actual, model);
    assert.deepEqual(calls[0].context, transcript);
    assert.deepEqual(Object.keys(calls[0].opts).sort(), ["reasoning", "signal"]);
    parent.close();
  }
  for (const options of [{ selected: "mod" }, { models: [] }, { selected: "model", models: [model, other] },
    { selected: "other/model", models: [model, other] }, { missing: true }, { denied: true }, { selected: null }]) {
    const { parent, child, calls, start, poll } = pair(options);
    const response = start();
    const request = child(parent.poll());
    parent.receive(options.selected === null ? { ...request, model: other } : request);
    await flush();
    poll();
    assert.equal(calls.length, 0);
    assert.equal((await response.result()).stopReason, "error");
    parent.close();
  }
});

test("cross-channel spoofing fails, canceling a preview aborts only its provider", async () => {
  const a = pair(), b = pair();
  const controller = new AbortController();
  const first = a.start(controller.signal), second = b.start();
  assert.throws(() => b.parent.receive(a.child(a.parent.poll())));
  a.poll(); b.poll();
  await flush();
  a.calls[0].stream.push({ type: "toolcall_delta", contentIndex: 0, delta: "partial", partial: done });
  b.calls[0].stream.push({ type: "text_delta", contentIndex: 0, delta: "preview", partial: emptyMessage(model) });
  await flush();
  assert.doesNotMatch(JSON.stringify(a.parent.poll()), /partial|toolCall/);
  assert.equal(b.parent.poll().text, "preview");
  controller.abort(); a.poll(); b.poll();
  assert.ok(a.calls[0].opts.signal.aborted && !b.calls[0].opts.signal.aborted);
  assert.equal((await first.result()).stopReason, "aborted");
  b.calls[0].stream.push({ type: "done", reason: "toolUse", message: done });
  await flush(); b.poll();
  assert.deepEqual((await second.result()).content, done.content);
  a.parent.close(); b.parent.close();
});

test("lost request and final receipts neither regenerate nor repeat dispatch, including on the next turn", async () => {
  const { parent, child, calls, start, poll } = pair();
  const response = start();
  const request = child(parent.poll());
  parent.receive(request); parent.receive(request);
  await flush();
  assert.equal(calls.length, 1);
  calls[0].stream.push({ type: "done", reason: "toolUse", message: { ...done, diagnostics: [{ secret: true }] } });
  await flush();
  const final = parent.poll();
  assert.doesNotMatch(JSON.stringify(final), /secret/);
  child(final); // lose the acknowledgment
  assert.equal(parent.poll(), final);
  const next = start();
  poll();
  await flush();
  assert.equal(calls.length, 2);
  const dispatched = [];
  for await (const event of response) if (event.type === "done") dispatched.push(...event.message.content);
  assert.deepEqual(dispatched, done.content);
  assert.throws(() => parent.receive(request));
  assert.equal(child(final).serial, 2);
  calls[1].stream.push({ type: "done", reason: "stop", message: { ...emptyMessage(model), stopReason: "stop" } });
  await flush(); poll();
  assert.deepEqual((await next.result()).content, []);
  assert.equal(parent.poll().final, undefined);
  parent.close();
});

test("parent replacement interrupts uncertainty, never replays, and accepts independent continuation", async () => {
  const { parent, child, calls, start, poll, make } = pair();
  const before = start(); poll(); await flush();
  parent.close();
  assert.ok(calls[0].opts.signal.aborted);
  const replacement = make();
  replacement.receive(child(replacement.poll()));
  assert.equal(calls.length, 1);
  assert.equal(isRetryableAssistantError(await before.result()), false);
  start(); replacement.receive(child(replacement.poll())); await flush();
  assert.equal(calls.length, 2);
  replacement.close();
});

test("grace expiry discards the retained final and cancels outstanding work", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const a = pair(), b = pair();
  a.start(); b.start(); a.poll(); b.poll(); await flush();
  a.calls[0].stream.push({ type: "done", reason: "toolUse", message: done });
  await flush();
  t.mock.timers.tick(4999);
  assert.ok(a.parent.poll().final);
  t.mock.timers.tick(1);
  assert.equal(a.parent.poll().final, undefined);
  assert.ok(b.calls[0].opts.signal.aborted);
  assert.throws(() => b.poll());
});

test("bounds, incomplete provider streams and sanitized error classes", async () => {
  const large = pair();
  const denied = large.start(undefined, { messages: [{ role: "user", content: "x".repeat(MAX_INFERENCE_BYTES), timestamp: 1 }] });
  assert.equal((await denied.result()).stopReason, "error");
  assert.equal(large.calls.length, 0);
  large.parent.close();
  for (const error of ["503 overloaded", "429 quota exceeded", "context_length_exceeded", "unauthorized", ""]) {
    const { start, calls, parent, poll } = pair();
    const response = start(); poll(); await flush();
    const stream = calls[0].stream;
    if (error) stream.push({ type: "error", reason: "error", error: emptyMessage(model, error + " private") });
    else stream.end();
    await flush(); poll();
    const final = await response.result();
    assert.equal(final.stopReason, "error");
    assert.equal(isRetryableAssistantError(final), error === "503 overloaded");
    assert.doesNotMatch(JSON.stringify(final), /private/);
    if (error === "context_length_exceeded") assert.equal(final.errorMessage, error);
    parent.close();
  }
});
