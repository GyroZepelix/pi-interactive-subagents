// Executed only by the explicitly approved non-production bootstrap proof.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, openSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

const input = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const read = async () => JSON.parse((await input.next()).value);
const cache = join(process.env.HOME, ".cache/dgjalic/pi-interactive-subagents/ssh-v1");
const { runtimeDir, skillDir, controlArgs, verify } = await read();
for (const path of [runtimeDir, skillDir]) assert.equal(path.startsWith(cache + "/"), true);
if (verify) {
  assert.deepEqual(readdirSync(cache).map(name => join(cache, name)).sort(), [runtimeDir, skillDir].sort());
  console.log("clean");
  process.exit(0);
}
// Take independent target-side pins before letting the staging clients go.
for (const path of [runtimeDir, skillDir]) {
  const fd = openSync(path, "r");
  assert.equal(spawnSync("flock", ["-s", "3"], { stdio: ["ignore", "ignore", "ignore", fd] }).status, 0);
}
const temp = mkdtempSync("/tmp/a6-probe-");
const probe = join(temp, "probe.ts");
writeFileSync(probe, `export default function(pi) {
  pi.on("session_start", () => {
    process.stdout.write(JSON.stringify({ active: pi.getActiveTools().sort() }) + "\\n");
  });
}`, { flag: "wx", mode: 0o600 });
const cli = spawnSync("pi", ["--mode", "rpc", "--no-session", ...controlArgs, "-e", probe], {
  cwd: temp, env: { ...process.env, PI_OFFLINE: "1", PI_CODING_AGENT_DIR: join(temp, "empty"), PI_SUBAGENT_BUILTIN_TOOLS: "read" },
  timeout: 15000, input: '{"type":"get_commands"}\n', encoding: "utf8",
});
assert.ok(!cli.stderr.includes("PRIVATE-A6-MARKER") && !cli.stdout.includes("PRIVATE-A6-MARKER"));
assert.equal(cli.status, 0);
const records = cli.stdout.trim().split("\n").map(line => JSON.parse(line));
// Pi RPC diverts extension stdout to stderr to keep the wire protocol clean.
const events = cli.stderr.split("\n").filter(line => line.startsWith('{"active":')).map(line => JSON.parse(line));
assert.deepEqual(events[0]?.active, ["ask_question", "read"]);
const commands = records.find(r => r.command === "get_commands")?.data.commands;
assert.deepEqual(commands.filter(c => c.source === "skill").map(c => c.name).sort(), ["skill:one", "skill:two"]);
console.log("loaded");
assert.equal(await read(), "late");
assert.equal(readFileSync(join(skillDir, "one/late"), "utf8"), "lazy-version-one");
assert.equal(readFileSync(join(skillDir, "one/../shared/helper"), "utf8"), "shared");
assert.equal(statSync(join(skillDir, "one/run.sh")).mode & 0o777, 0o700);
assert.ok(existsSync(join(runtimeDir, "subagent-runtime-control.ts")));
for (const name of readdirSync(cache, { recursive: true })) {
  const path = join(cache, name);
  if (statSync(path).isFile()) assert.ok(!readFileSync(path, "utf8").includes("PRIVATE-A6-MARKER"));
}
console.log("late");
process.exit(0);
