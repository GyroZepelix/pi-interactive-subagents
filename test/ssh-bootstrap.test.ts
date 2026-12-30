import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, readdirSync, writeFileSync, symlinkSync, statSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fixture, marker, late, source } from "./integration/fixtures/ssh-material.ts";
import { bootstrapCommand, stageSshAssets } from "../pi-extension/subagents/ssh-bootstrap.ts";

// Run the actual stdio protocol against a hermetic simulated Linux endpoint.
// Real util-linux and OpenSSH are covered separately on the approved target.
function local() {
  const f = fixture("only-fixture");
  const home = join(f.root, "target");
  const bin = join(f.root, "bin");
  mkdirSync(bin);
  mkdirSync(home);
  const cache = join(home, ".cache/dgjalic/pi-interactive-subagents/ssh-v1");
  const install = (name: string, program: string) => writeFileSync(join(bin, name), program, { mode: 0o700 });
  const shim = (name: string, output: string) => install(name, `#!/bin/sh\necho '${output}'\n`);
  shim("pi", "1.1.0");
  shim("tmux", "tmux 3.3a");
  const python = spawnSync("python3", ["-c", "import sys;print(sys.executable)"], { encoding: "utf8" }).stdout.trim();
  install("flock", `#!${python}
import sys,fcntl
if '--version' in sys.argv: print('flock fixture'); sys.exit()
try: fcntl.flock(3, (fcntl.LOCK_SH if '-s' in sys.argv else fcntl.LOCK_EX) | (fcntl.LOCK_NB if '-n' in sys.argv else 0))
except BlockingIOError: sys.exit(73)
`);
  symlinkSync(process.execPath, join(bin, "node"));
  const command = bootstrapCommand().replace('process.platform === "linux"', 'true');
  install("ssh", `#!${process.execPath}
const args = process.argv.slice(2);
require('node:assert/strict').deepEqual(args.slice(-2), ['only-fixture', ${JSON.stringify(bootstrapCommand())}]);
for(const option of ['-a', '-oBatchMode=yes','-oClearAllForwardings=yes','-oStrictHostKeyChecking=yes']) if (!args.includes(option)) process.exit(2);
require('node:fs').appendFileSync(${JSON.stringify(join(home, "calls"))}, 'call');
const result = require('node:child_process').spawnSync('/bin/sh',['-c',${JSON.stringify(command)}],{stdio:'inherit',env:{HOME:${JSON.stringify(home)},PATH:${JSON.stringify(bin)}}});
process.exit(result.status ?? 1);
`);
  process.env.PATH = bin;
  return { ...f, shim, bin, cache, command, home, install };
}

test("refuses changed permissions before connecting, missing tools and incompatible targets without installing", async t => {
  const f = local();
  t.after(f.cleanup);
  await assert.rejects(stageSshAssets("-oProxyCommand=unsafe", { names: [], files: [] }, [], new Map()));
  f.role("powershell");
  await assert.rejects(f.prepare(), /prerequisite: pwsh/);
  f.role("read");
  f.shim("tmux", "tmux 2.0");
  await assert.rejects(f.prepare(), /prerequisite: tmux/);
  f.shim("pi", "2.0.0");
  await assert.rejects(f.prepare(), /prerequisite: pi/);
  assert.ok(!existsSync(f.cache));
  f.shim("pi", "1.1.0");
  f.shim("tmux", "tmux 3.3a");
  const { launch } = await f.prepare();
  const calls = () => readFileSync(join(f.home, "calls"), "utf8");
  const count = calls();
  f.grant("changed");
  await assert.rejects(f.prepare(launch), /changed/);
  f.grant("only-fixture");
  f.role("bash");
  await assert.rejects(f.prepare(launch), /changed/);
  f.role("read");
  f.update("drift");
  await assert.rejects(f.prepare(launch), /changed/);
  assert.equal(calls(), count);
});

test("a retargeted login is refused before sending or reclaiming cached material", async t => {
  const f = local();
  t.after(f.cleanup);
  const pin = await stageSshAssets("only-fixture", { names: [], files: [] }, [], new Map(), undefined, {});
  await pin.release();
  const endpoint = join(f.home, ".local/share/dgjalic/pi-interactive-subagents/ssh-v1/endpoint");
  assert.equal(readFileSync(endpoint, "utf8"), pin.endpoint);
  writeFileSync(endpoint, "bec16162-e61b-4cdf-ac36-b5453c284016");
  await assert.rejects(stageSshAssets("only-fixture", { names: [], files: [] }, [], new Map(), undefined,
    { endpoint: pin.endpoint }), /identity changed/);
  assert.ok(existsSync(pin.runtimeDir));
});

test("concurrent cache misses, delta reuse, live lazy reads, version retention, release and corruption", async t => {
  const f = local();
  t.after(f.cleanup);
  const [{ assets: first }, { assets: second }] = await Promise.all([f.prepare(), f.prepare()]);
  assert.equal(first.runtimeDir, second.runtimeDir);
  assert.equal(first.skillDir, second.skillDir);
  assert.deepEqual([first.sent.length, second.sent.length].sort((a,b) => a-b), [0, 26]);
  assert.equal(statSync(join(first.skillDir, "one/run.sh")).mode & 0o777, 0o700);
  assert.equal(statSync(first.skillDir).mode & 0o777, 0o700);
  assert.ok(!JSON.stringify(first.controlArgs).includes(marker));
  for (const name of readdirSync(f.cache, { recursive: true }) as string[]) {
    const path = join(f.cache, name);
    if (statSync(path).isFile()) assert.ok(!readFileSync(path, "utf8").includes(marker));
  }
  await f.release(first);
  f.update("second");
  const { assets: next } = await f.prepare();
  assert.equal(next.sent.length, 1);
  assert.equal(first.runtimeDir, next.runtimeDir);
  assert.notEqual(first.skillDir, next.skillDir);
  const newer = await f.nextRuntime();
  const changed = await newer();
  assert.notEqual(changed.runtimeDir, next.runtimeDir);
  assert.equal(readFileSync(join(first.skillDir, "one/late"), "utf8"), late);
  assert.equal(readFileSync(join(next.skillDir, "one/late"), "utf8"), "second");
  assert.ok(existsSync(first.runtimeDir));
  await f.release(second);
  await f.release(next);
  await newer();
  assert.ok(!existsSync(first.runtimeDir) && !existsSync(first.skillDir) && !existsSync(next.skillDir));
  assert.equal(readdirSync(f.cache).length, 2);
  chmodSync(join(changed.runtimeDir, "activity.ts"), 0o644);
  await assert.rejects(newer(), /bootstrap failed/);
});

test("rejects canceled or damaged streams, traversal, redirected cache and unrequested reads", async t => {
  const f = local();
  t.after(f.cleanup);
  const helper = { path: "ssh-cache.mjs", sha256: "0".repeat(64), executable: false };
  const raw = JSON.stringify({ version: 1, requires: [], runtime: [helper], skills: [] });
  for (const extra of ["", '"YQ=="\n']) {
    const result = spawnSync("/bin/sh", ["-c", f.command], {
      env: { HOME: f.home, PATH: f.bin }, input: raw + "\n" + extra, encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /helper/);
    assert.deepEqual(readdirSync(f.cache), []);
  }
  const bytes = readFileSync(join(source, helper.path));
  const runtime = [{ ...helper, sha256: createHash("sha256").update(bytes).digest("hex") }];
  const skills = [{ ...helper, path: "skill/file" }];
  const manifest = JSON.stringify({ version: 1, requires: [], runtime, skills });
  for (const extra of ["", '["YQ=="]\n']) {
    const result = spawnSync("/bin/sh", ["-c", f.command], {
      env: { HOME: f.home, PATH: f.bin }, encoding: "utf8",
      input: manifest + "\n" + JSON.stringify(bytes.toString("base64")) + "\n" + extra,
    });
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /need/);
    assert.deepEqual(readdirSync(f.cache), []);
  }
  await assert.rejects(stageSshAssets("only-fixture", { names: [], files: [{ ...helper, path: "../escape" }] }, [], new Map()), /bootstrap failed/);
  const outside = join(f.root, "outside");
  mkdirSync(outside);
  symlinkSync(outside, join(f.cache, "runtime-" + "0".repeat(64)));
  await assert.rejects(f.prepare(), /bootstrap failed/);
  assert.deepEqual(readdirSync(outside), []);
  f.install("ssh", `#!/bin/sh\necho '${marker}' >&2\necho '{"need":["../../secret"]}'\n`);
  await assert.rejects(f.prepare(), error => /bootstrap failed/.test(String(error)) && !String(error).includes(marker));
});
