// Offline SDK proof. Run with a clean environment and PI_OFFLINE=1; select a
// second installed SDK with A8_PI_ENTRY=/absolute/.../dist/index.js.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { emptyMessage, installRelay, targetRoute } from "../../pi-extension/subagents/inference.ts";

assert.equal(process.env.PI_OFFLINE, "1");
const { ModelRuntime, ModelRegistry, VERSION } = await import(process.env.A8_PI_ENTRY || "@earendil-works/pi-coding-agent");
const provider = "fixture-a8";
const id = "synthetic";
const selected = `${provider}/${id}`;
const cases = [
  ["absent", undefined, undefined, "relay"],
  ["native", "fixture-only", undefined, "direct"],
  ["invalid", undefined, "invalid-sentinel", "direct"],
  ["broken-command", undefined, "!false", undefined],
  ["missing-var", "$A8_MISSING_VAR", undefined, undefined],
  ["broken-config", "!false", undefined, "direct"],
] as const;
for (const [label, apiKey, stored, expected] of cases) {
  const root = mkdtempSync(join(tmpdir(), "a8-auth-"));
  try {
    const modelsPath = join(root, "models.json");
    const authPath = join(root, "auth.json");
    writeFileSync(modelsPath, JSON.stringify({ providers: { [provider]: {
      api: "openai-completions", apiKey, baseUrl: "http://127.0.0.1:1/v1", models: [{ id }],
    } } }));
    writeFileSync(authPath, JSON.stringify(stored ? { [provider]: { type: "api_key", key: stored } } : {}));
    const runtime = await ModelRuntime.create({ authPath, modelsPath, allowModelNetwork: false });
    const registry = new ModelRegistry(runtime);
    const model = registry.find(provider, id);
    assert.ok(model, "model unavailable");
    const status = registry.getProviderAuthStatus(provider);
    const route = await targetRoute(registry, model, selected).catch(() => undefined);
    console.log(VERSION, label, status.configured, status.source ?? "none", route ?? "denied");
    if (label === "broken-command") assert.notEqual(route, "relay");
    else assert.equal(route, expected);
    if (route !== "relay") continue;
    assert.equal(await targetRoute(registry, model, "other"), undefined);
    const exchange = installRelay(registry, model);
    await registry.refresh({ allowNetwork: false });
    assert.ok(registry.hasConfiguredAuth(model));
    const stream = registry.streamSimple(model, { messages: [{ role: "user", content: "test", timestamp: 1 }] });
    const events = stream[Symbol.asyncIterator]();
    assert.equal((await events.next()).value?.type, "start");
    const epoch = randomUUID();
    const request = exchange({ epoch, serial: 0 });
    assert.equal(request.messages?.at(-1)?.role, "user");
    const final = emptyMessage(model);
    final.stopReason = "stop";
    assert.equal(exchange({ epoch, serial: 1, final }).settled, 1);
    assert.equal((await stream.result()).stopReason, "stop");
    console.log(VERSION, "authenticated SDK adapter completed");
  } finally { rmSync(root, { recursive: true, force: true }); }
}
