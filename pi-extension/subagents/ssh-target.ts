// Authenticated stdio bridge, loaded only from a verified, pinned runtime.
// Session selection is a UUID under this account's private data root. No
// protocol operation takes a transcript, socket, executable or control path.
import { capabilityArgs } from "./capability-rules.ts";
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { humanAccess, readTranscript } from "./human-control.ts";
import { lookupPiBinding, verifiedPiOwner } from "./pi-control-binding.ts";
import { pollInference, sendPiControl } from "./pi-control.ts";
import { readSubagentActivityFile } from "./activity.ts";
import { getSessionId } from "./session-header.ts";
import { isQuestionId as uuid, questionRequestPath, readQuestionRequest } from "./question-protocol.ts";
import { deadline, lease, load, lock, publish, sessionIdentity } from "./ssh-owner.ts";

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error("Unavailable target");
}

function outcome(session: string, from: number, exit: { code: number; expired: boolean }) {
  let last;
  for (const line of readFileSync(session).subarray(from).toString().split("\n")) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line);
    if (entry.type === "message" && entry.message?.role === "assistant") last = entry.message;
  }
  // Never send provider errors, tool arguments, reasoning or a prior turn.
  const failed = exit.expired || exit.code !== 0 || !last || ["error", "aborted", "toolUse"].includes(last.stopReason);
  const summary = failed ? "" : last.content.filter((part: any) => part.type === "text" && typeof part.text === "string")
    .map((part: any) => part.text).join("\n").slice(0, 65536);
  return { code: failed ? 1 : 0, expired: exit.expired, summary };
}

const restricted = ["--no-approve", "--no-mcp", "--no-context-files", "--no-prompt-templates"];

export function resolveSelection(runtime: string, data: string, selection: unknown) {
  const dir = mkdtempSync(join(data, "resolve-"));
  try {
    publish(join(dir, "request"), selection);
    const result = spawnSync("pi", ["--mode", "rpc", "--no-session", ...restricted,
      "--no-extensions", "--no-builtin-tools", "--no-skills", "-e", join(runtime, "ssh-resolve.ts")], {
      cwd: dir, env: { ...process.env, PI_OFFLINE: "1", PI_SUBAGENT_RESOLVE: dir }, timeout: 25000, stdio: "ignore",
    });
    if (result.status !== 0 || !existsSync(join(dir, "result"))) return {};
    return load(join(dir, "result"));
  } finally { rmSync(dir, { recursive: true }); }
}

// A valid hook/provider may register zero tools. Pi can skip a broken -e
// entry and continue; require proof from each factory in the actual writer.
function extensionEntries(dir: string, paths: string[]) {
  return paths.map((path, i) => {
    const file = join(dir, `entry-${i}.ts`);
    const source = `import factory from ${JSON.stringify(path)};
export default async function (pi) {
  await factory(pi);
  pi.on("session_start", () => { process.env.PI_SUBAGENT_LOADED_${i} = "1"; });
}`;
    writeFileSync(file, source, { flag: "wx", mode: 0o600 });
    return file;
  });
}

export async function serve({ data, runtime, skills, first, read, send, selected }: {
  selected?: { spawning?: string; spawnable?: string[]; required: string[]; extensions: string[]; references: { name: string }[]; support: string[]; omitted: string[] };
  data: string; runtime: string; skills: string; first: any; read(): Promise<any>; send(value: unknown): void;
}) {
  const { sessionId, digest, create, resume, grace } = first;
  check(uuid(sessionId) && uuid(first.run) && /^[a-f0-9]{64}$/.test(digest) && deadline(grace));
  const dir = join(data, sessionId);
  const session = join(dir, "session.jsonl");
  const loadout = join(dir, "loadout");
  const done = join(dir, "exit");
  if (create) mkdirSync(dir, { mode: 0o700 });
  const stat = lstatSync(dir);
  check(stat.isDirectory() && stat.uid === process.getuid!() && (stat.mode & 0o777) === 0o700);
  lock(dir); // One controlling link. A stale/partitioned link cannot hold it indefinitely.
  let idle = setTimeout(() => process.exit(1), 5000);
  const exitFor = (run: string) => {
    const exit = existsSync(done) && load(done);
    return exit && exit.run === run && typeof exit.expired === "boolean" && Number.isInteger(exit.code) ? exit : null;
  };
  let state;
  if (!create) {
    state = load(loadout);
    check(isDeepStrictEqual(state.selected, selected) && state.digest === digest && state.sessionId === sessionId && uuid(state.run) &&
      sessionIdentity(session) === state.file && getSessionId(session) === sessionId &&
      (resume || state.run === first.run));
  }
  const launch = create || (resume && !!exitFor(state.run));
  if (launch) {
    const { run, role } = first;
    const cwd = realpathSync(resolve(process.env.HOME!, role.cwd ?? "."));
    check(lstatSync(cwd).isDirectory() && (!state || state.cwd === cwd));
    if (create) {
      mkdirSync(join(dir, "writer"), { mode: 0o700 });
      const header = { type: "session", version: 3, id: sessionId, timestamp: new Date().toISOString(), cwd,
        ...(role.lineage ? { parentSession: `pi-parent:${role.lineage}` } : {}) };
      writeFileSync(session, JSON.stringify(header) + "\n", { mode: 0o600, flag: "wx" });
    }
    // Exit proof AND exclusive writer lock AND no extant socket claim. A
    // missing process, lost tmux viewer or old exit file alone is not proof.
    closeSync(lock(join(dir, "writer")));
    check(!lookupPiBinding(session));
    const entries = selected?.extensions.length
      ? extensionEntries(mkdtempSync(join(dir, "entries-")), selected.extensions) : [];
    const args = [...restricted, ...capabilityArgs(runtime, "ssh", {
      session, spawning: selected?.spawning, extensions: entries, mcp: !!selected?.references.length, codemode: role.tools.split(",").includes("codemode"),
    })];
    for (const name of role.skills) {
      check(/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name));
      args.push("--skill", join(skills, name, "SKILL.md"));
    }
    if (role.model) args.push("--model", role.model);
    if (role.thinking) args.push("--thinking", role.thinking);
    const prompt = (file: string, value: string, replace = false) => {
      const path = join(dir, file);
      if (create) writeFileSync(path, value, { flag: "wx", mode: 0o600 });
      else check(lstatSync(path).isFile() && readFileSync(path, "utf8") === value);
      args.push(replace ? "--system-prompt" : "--append-system-prompt", path);
    };
    // Even task/replace and opted-out roles must suppress ambient APPEND_SYSTEM.
    prompt("default.md", role.prompt.defaultAppend ?? "");
    if (role.prompt.role) prompt("role.md", role.prompt.role, role.prompt.mode === "replace");
    publish(join(dir, "task"), first.task);
    state = { run, digest, selected, sessionId, cwd, runtime, skills, args, name: role.name, agent: role.agent,
      autoExit: role.autoExit, tools: role.tools, model: role.model, from: lstatSync(session).size,
      file: sessionIdentity(session) };
    publish(loadout, state);
    publish(join(dir, "link"), { run, until: deadline(grace) });
    if (selected?.spawning) mkdirSync(join(dir, run), { mode: 0o700 });
    const cmd = "const [module,dir,run]=process.argv.slice(1); await (await import(module)).own(dir,run)";
    const result = spawnSync("tmux", ["-L", `pi-${run}`, "-f", "/dev/null", "new-session", "-d", "-s", `pi-${run}`,
      "-x", "120", "-y", "36", process.execPath, "--input-type=module", "-e", cmd,
      pathToFileURL(join(runtime, "ssh-owner.ts")).href, dir, run], { timeout: 5000, stdio: "ignore",
        env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("PI_SUBAGENT_"))),
      });
    check(result.status === 0);
  }
  const { run } = state;
  let access: ReturnType<typeof humanAccess>;
  // No exit proof is not proof of life. In particular a torn startup or a
  // killed supervisor must not let a replacement parent adopt a ghost.
  if (!launch && !exitFor(run)) {
    const binding = lookupPiBinding(session);
    check(binding?.run === run && binding.sessionId === sessionId && verifiedPiOwner(binding).sessionId === sessionId);
    access = humanAccess({}, sessionId, binding);
    check(access);
  }
  let cmd = first;
  for (;;) {
    check(uuid(cmd.id) && (cmd === first || cmd.run === run));
    const marker = `${session}.route-${run}`;
    const route = existsSync(marker) ? load(marker) : undefined;
    check(route === undefined || route === "direct" || route === "relay");
    const unavailable = session + ".omitted";
    const omitted = route && existsSync(unavailable) ? load(unavailable) : undefined;
    const reply = (value: object) => send({ version: 1, id: cmd.id, sessionId, run, route, omitted, ...value });
    check(sessionIdentity(session) === state.file && getSessionId(session) === sessionId);
    const exit = exitFor(run);
    if (exit) {
      reply({ terminal: outcome(session, state.from, exit) });
      // The loader exits after serve returns. Flush even a large result
      // before releasing this controller; it remains readable on reconnect.
      await new Promise<void>(resolve => process.stdout.write("", () => resolve()));
      return;
    }
    // Once the writer has published its socket, continuing to renew a
    // missing or replaced endpoint would mask an interruption indefinitely.
    if (!access) {
      const binding = lookupPiBinding(session);
      if (binding?.run === run && binding.sessionId === sessionId) {
        try {
          verifiedPiOwner(binding);
          access = humanAccess({}, sessionId, binding);
        } catch { /* still starting */ }
      }
    }
    const owner = access?.verify();
    const until = deadline(grace, lease(dir, run));
    check(until);
    if (cmd.op === "open" || cmd.op === "poll") {
      publish(join(dir, "link"), { run, until });
      const activity = readSubagentActivityFile(join(dir, "activity"), run);
      const question = activity.ok && readQuestionRequest(questionRequestPath(session));
      const inference = route === "relay" && access && cmd.op === "poll"
        ? await pollInference(access.binding, cmd.inference) : undefined;
      reply({ launched: !!launch, activity, inference, question: question && question.name === state.name &&
        question.agent === state.agent ? question : null });
    } else {
      check(access && owner);
      if (cmd.op === "read") {
        check(Number.isSafeInteger(cmd.cursor) && cmd.cursor >= 0);
        reply({ page: readTranscript(access.binding, owner, cmd.cursor) });
      } else {
        check(cmd.op === "input");
        reply({ status: await sendPiControl(access.binding, cmd.input, { id: cmd.id }) });
      }
    }
    idle.refresh();
    cmd = await read();
  }
}
