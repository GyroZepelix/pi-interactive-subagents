// Manual only. Requires a clean, approved Linux SSH fixture with disposable
// HOME, default XDG cache, Pi, tmux, flock and no bridge or PowerShell.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { fixture, marker } from "./fixtures/ssh-material.ts";
import { shellEscape } from "../../pi-extension/subagents/tmux.ts";

const connection = "a6-fixture";
assert.equal(process.env.APPROVED_A6_SSH, connection);
const f = fixture(connection);
const probe = readFileSync(new URL("./fixtures/ssh-check.mjs", import.meta.url), "utf8");
async function check(pin: { runtimeDir: string; skillDir: string; controlArgs: string[] }, verify = false) {
  const ssh = spawn("ssh", ["-T", "-ax", "-oBatchMode=yes", "-oStrictHostKeyChecking=yes", "-oClearAllForwardings=yes",
    "-oControlPath=none", "--", connection, `exec node --input-type=module -e ${shellEscape(probe)}`], { timeout: 60000 });
  const closed = once(ssh, "close");
  const lines = createInterface({ input: ssh.stdout })[Symbol.asyncIterator]();
  const expect = async (value: string) => assert.equal((await lines.next()).value, value);
  let errors = "";
  ssh.stderr.on("data", data => { errors += data; });
  const { runtimeDir, skillDir, controlArgs } = pin;
  ssh.stdin.write(JSON.stringify({ runtimeDir, skillDir, controlArgs, verify }) + "\n");
  const finish = async () => {
    try {
      if (verify) await expect("clean");
      else {
        ssh.stdin.end('"late"\n');
        await expect("late");
      }
      assert.equal((await closed)[0], 0);
      assert.ok(!errors.includes(marker));
    } catch (error) { console.error(errors.replaceAll(marker, "[redacted]")); throw error; }
  };
  if (!verify) {
    try { await expect("loaded"); } catch (error) { console.error(errors.replaceAll(marker, "[redacted]")); throw error; }
  }
  return finish;
}
try {
  f.role("powershell");
  await assert.rejects(f.prepare(), /prerequisite: pwsh/);
  f.role("read");
  const [{ assets: first }, { assets: second }] = await Promise.all([f.prepare(), f.prepare()]);
  const transfers = [first.sent.length, second.sent.length].sort((a,b) => a-b);
  assert.deepEqual(transfers, process.env.A6_WARM_RETRY === "1" ? [0, 0] : [0, 26]);
  assert.equal(first.runtimeDir, second.runtimeDir);
  assert.equal(first.skillDir, second.skillDir);
  console.log(first.pi, first.tmux, "pwsh denied, concurrent transfers:", transfers);
  const late = await check(first);
  await Promise.all([f.release(first), f.release(second)]);
  f.update("lazy-version-two");
  const { assets: changed } = await f.prepare();
  assert.equal(changed.sent.length, 1);
  assert.notEqual(changed.skillDir, first.skillDir);
  assert.equal(changed.runtimeDir, first.runtimeDir);
  const newer = await f.nextRuntime();
  const other = await newer();
  assert.notEqual(other.runtimeDir, first.runtimeDir);
  await late();
  console.log("controls and skills loaded, delta: 1, old consumer read after both staging clients exited and versions changed");
  await f.release(changed);
  const reused = await newer();
  assert.equal(reused.sent.length, 0);
  await (await check(reused, true))();
  console.log("reused new runtime, only current pair after release, no synthetic secret in staged files or Pi output");
} finally { await f.cleanup(); }
