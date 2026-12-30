import assert from "node:assert/strict";
import child, { execFileSync, spawn } from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { once } from "node:events";
import { chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync,
  renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { workspaceController } from "../pi-extension/subagents/workspace.ts";
import { storageRoots } from "../pi-extension/subagents/destinations.ts";

function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "private-ws-")));
  const original = { ...process.env };
  Object.assign(process.env, { HOME: root, XDG_DATA_HOME: join(root, "data"), XDG_CONFIG_HOME: join(root, "config") });
  t.after(() => {
    for (const key of ["HOME", "XDG_DATA_HOME", "XDG_CONFIG_HOME", "PATH", "PYTHONPATH", "PI_SUBAGENT_ALLOWED"]) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
    rmSync(root, { recursive: true, force: true });
  });
  const cwd = join(root, "project");
  mkdirSync(cwd);
  const data = storageRoots().data;
  const record = (id: string) => join(data, "workspaces", id);
  const work = (id: string) => join(record(id), "workspace");
  const put = (path: string, value: string) => writeFileSync(join(cwd, path), value);
  const git = (...args: string[]) => execFileSync("/usr/bin/git", args, {
    cwd, env: { HOME: root, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.invalid",
      GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.invalid" },
  });
  function session(name = "one", project = cwd, trusted = true) {
    const ctx: any = { cwd: project, sessionManager: { getSessionId: () => name }, isProjectTrusted: () => trusted };
    const controller = workspaceController(ctx);
    const call = (action: string, id?: string, props: object = {}) =>
      controller.manage(ctx, { action, ...(id ? { id } : {}), ...props });
    const start = (id: string) => controller.start(ctx, id);
    return { ctx, call, start };
  }
  return { root, data, record, work, cwd, put, git, session, ...session() };
}

test("dirty snapshot, trusted Git-ignore extras, parent CAS, post-stop reuse and independent baseline exports", async t => {
  const { root, data, record, work, cwd, put, git, session, call, start } = fixture(t);
  git("init", "-q", "--template=");
  for (const name of ["dirty", "deleted", "remove", ".env.local", "id_ed25519", "credentials.json", "key.pem"]) put(name, "HEAD\n");
  put(".gitignore", "ignored/\n");
  put("hidden", "-----BEGIN OPENSSH PRIVATE KEY-----synthetic");
  const sentinel = join(root, "sentinel");
  writeFileSync(sentinel, "outside");
  symlinkSync(sentinel, join(cwd, "link"));
  git("add", ".");
  git("commit", "-qm", "fixture");
  put("dirty", "launch B\n");
  unlinkSync(join(cwd, "deleted"));
  mkdirSync(join(cwd, "ignored"));
  put("ignored/a.txt", "included");
  put("ignored/no.txt", "hidden");
  put("ignored/.env", "hidden");
  put("extra.json", "included");
  put("private.txt", "not selected");
  symlinkSync(root, join(cwd, "redirect"));
  put(".worktreeinclude", "# rules\nignored/*\n*.json\n!ignored/no.txt\nredirect/\n.git/\n../sentinel\n");
  const { id, mode } = await call("create");
  assert.equal(mode, "snapshot");
  assert.equal(statSync(record(id)).mode & 0o777, 0o700);
  assert.deepEqual(readdirSync(work(id)).sort(), [".gitignore", "dirty", "extra.json", "ignored", "remove"]);
  assert.deepEqual(readdirSync(join(work(id), "ignored")), ["a.txt"]);
  const original = await call("read", id, { path: "dirty" });
  assert.equal(original.content, "launch B\n");
  const tree = start(id);
  await call("write", id, { path: "in/input", version: "new", content: "from parent" });
  assert.equal(readFileSync(join(tree.directory, "in/input"), "utf8"), "from parent");
  const finish = tree.beginWrite();
  writeFileSync(join(tree.directory, "dirty"), "worker C\n");
  writeFileSync(join(tree.directory, "shot.png"), Buffer.from([0, 1, 200]));
  writeFileSync(join(tree.directory, "new"), "from guest\n");
  unlinkSync(join(tree.directory, "remove"));
  await assert.rejects(call("write", id, { path: "dirty", version: original.version, content: "conflict" }), /Conflict/);
  assert.throws(() => tree.stopped("early"), /writers/);
  finish();
  await assert.rejects(call("write", id, { path: "dirty", version: original.version, content: "conflict" }), /Conflict/);
  put("dirty", "host D\n");
  put("new", "host collision\n");
  const done = tree.stopped("ok");
  assert.deepEqual(done, { result: "ok", id, changes: { dirty: "modified", remove: "deleted", "in/input": "added", new: "added", "shot.png": "added" } });
  assert.equal(existsSync(join(data, "exports")), false);
  const second = session("two");
  const { generation } = (await second.call("list")).workspaces[0];
  await second.call("adopt", id, { generation });
  await assert.rejects(call("remove", id), /access denied/);
  const reopened = second.start(id);
  assert.equal(readFileSync(join(reopened.directory, "dirty"), "utf8"), "worker C\n");
  assert.throws(() => tree.stopped("stale"), /access denied/);
  reopened.stopped("ok");
  const first = await second.call("export", id, { patch: true, artifacts: ["shot.png"] });
  assert.deepEqual(first.hostDrift, { dirty: "changed", new: "collision" });
  const patch = join(first.directory, "changes.patch");
  const bytes = readFileSync(patch, "utf8");
  assert.match(bytes, /-launch B\n\+worker C/);
  assert.doesNotMatch(bytes, /host D|host collision/);
  assert.match(bytes, /deleted file mode/);
  assert.match(bytes, /GIT binary patch/);
  execFileSync("/usr/bin/git", ["apply", "--check", patch], { cwd: join(record(id), "baseline"), env: { HOME: root, GIT_CONFIG_NOSYSTEM: "1" } });
  await second.call("unlink", id, { path: "shot.png", version: (await second.call("read", id, { path: "shot.png", base64: true })).version });
  const later = await second.call("export", id, { patch: true });
  assert.notEqual(later.directory, first.directory);
  assert.doesNotMatch(readFileSync(join(later.directory, "changes.patch"), "utf8"), /shot.png/);
  await second.call("remove", id);
  assert.equal(existsSync(record(id)), false);
  assert.deepEqual(readFileSync(join(first.directory, "artifacts/shot.png")), Buffer.from([0, 1, 200]));
  assert.equal(readFileSync(patch, "utf8"), bytes);
  assert.equal(readFileSync(join(cwd, "dirty"), "utf8"), "host D\n");
  assert.equal(readFileSync(sentinel, "utf8"), "outside");
});

test("a live parent window keeps both leases pinned and excludes an additional writer", async t => {
  const { call, start, record, session } = fixture(t);
  const { id, generation } = await call("create");
  const tree = start(id);
  let windows = 0;
  const finish = tree.beginWrite(async operation => {
    const { state } = JSON.parse(readFileSync(join(record(id), "state.json"), "utf8"));
    assert.ok(state.tree && state.writers.length);
    windows++;
    return operation();
  });
  await call("write", id, { path: "input", version: "new", content: "live" });
  assert.equal((await call("read", id, { path: "input" })).content, "live");
  await assert.rejects(call("remove", id), /Active/);
  await assert.rejects(session("other").call("adopt", id, { generation }), /Active/);
  assert.equal(windows, 2);
  const extra = tree.beginWrite();
  await assert.rejects(call("inspect", id), /Conflict/);
  extra();
  assert.throws(() => tree.stopped("early"), /writers/);
  finish();
  assert.deepEqual(tree.stopped("ok").changes, { input: "added" });
});

test("non-Git scratch, file operations, session-only untrusted scratch and rechecked project authority", async t => {
  const { put, git, session, call, ctx, cwd, record, data } = fixture(t);
  const { id, mode, generation } = await call("create");
  assert.equal(mode, "empty");
  await call("mkdir", id, { path: "dir" });
  let { version } = await call("write", id, { path: "dir/raw", content: "YQ==", base64: true, version: "new" });
  assert.equal((await call("read", id, { path: "dir/raw" })).content, "a");
  await assert.rejects(call("write", id, { path: "dir/raw", content: "clobber", version: "new" }), /Conflict/);
  ({ version } = await call("write", id, { path: "dir/raw", content: "b", version, executable: true }));
  await call("move", id, { path: "dir/raw", to: "moved", version });
  await call("rmdir", id, { path: "dir" });
  assert.deepEqual((await call("ls", id)).entries, ["moved"]);
  const next = session("two");
  await next.call("adopt", id, { generation });
  await assert.rejects(call("adopt", id, { generation }), /ownership changed/);
  assert.equal((await next.call("read", id, { path: "moved" })).executable, true);
  next.ctx.isProjectTrusted = () => false;
  await assert.rejects(next.call("remove", id), /access denied/);
  next.ctx.isProjectTrusted = () => true;
  await next.call("remove", id);
  assert.ok(!existsSync(record(id)) && !existsSync(join(data, "exports")));
  git("init", "-q", "--template=");
  put(".worktreeinclude", "*\n");
  put("extra", "secret marker");
  ctx.isProjectTrusted = () => false;
  await assert.rejects(call("create", undefined, { mode: "snapshot" }), /trusted/);
  const scratch = await call("create");
  assert.deepEqual((await call("ls", scratch.id)).entries, []);
  assert.deepEqual((await next.call("list")).workspaces, []);
  await assert.rejects(next.call("adopt", scratch.id), /access denied/);
  const resumed = session("one", cwd, false);
  await resumed.call("adopt", scratch.id, { generation: scratch.generation });
  await resumed.call("remove", scratch.id);
});

test("cross-project adoption requires a live, bound human decision and rechecks under lock", async t => {
  const { root, call, start, session } = fixture(t);
  const { id } = await call("create");
  const other = join(root, "other");
  mkdirSync(other);
  const b = session("two", other);
  assert.deepEqual(await b.call("list"), { workspaces: [] });
  await assert.rejects(b.call("adopt", id, { approval: true }), /Invalid/);
  await assert.rejects(b.call("adopt", id), /interactive/);
  b.ctx.mode = "tui";
  b.ctx.hasUI = true;
  b.ctx.ui = { confirm: async () => false };
  await assert.rejects(b.call("adopt", id), /interactive/);
  b.ctx.ui.confirm = async () => { b.ctx.isProjectTrusted = () => false; return true; };
  await assert.rejects(b.call("adopt", id), /authority/);
  b.ctx.isProjectTrusted = () => true;
  let tree: any;
  b.ctx.ui.confirm = async () => { tree = start(id); return true; };
  await assert.rejects(b.call("adopt", id), /Active/);
  tree.stopped("done");
  b.ctx.ui.confirm = async (_: string, text: string) => text.includes(id) && text.includes(other);
  await b.call("adopt", id);
  await assert.rejects(call("inspect", id), /denied/);
  await b.call("remove", id);
});

test("lock, tree and identity guards exclude launch, adoption and deletion races", async t => {
  const { data, record, work, call, start, session } = fixture(t);
  const { id, generation } = await call("create");
  const other = session("two");
  const lock = spawn("/usr/bin/python3", ["-IS", "-c", "import fcntl,os,sys;fd=os.open(sys.argv[1],0);fcntl.flock(fd,2);print(1,flush=True);input()", data]);
  await once(lock.stdout, "data");
  try {
    assert.throws(() => start(id), /busy/);
    await assert.rejects(other.call("adopt", id, { generation }), /busy/);
    await assert.rejects(call("remove", id), /busy/);
  } finally {
    lock.stdin.end("\n");
    await once(lock, "close");
  }
  const tree = start(id);
  assert.throws(() => start(id), /Active/);
  await assert.rejects(other.call("adopt", id, { generation }), /Active/);
  await assert.rejects(call("remove", id), /Active/);
  const endOne = tree.beginWrite(), endTwo = tree.beginWrite();
  endOne();
  assert.throws(() => tree.stopped("early"), /writers/);
  endTwo();
  tree.stopped("ok");
  const current = start(id);
  assert.throws(() => tree.stopped("stale"), /Wrong tree/);
  current.stopped("ok");
  const path = join(record(id), "state.json");
  const saved = readFileSync(path);
  writeFileSync(path, "{}");
  await assert.rejects(call("remove", id));
  writeFileSync(path, saved);
  renameSync(work(id), work(id) + "-old");
  mkdirSync(work(id), { mode: 0o700 });
  await assert.rejects(call("remove", id), /identity/);
  assert.ok(existsSync(path));
});

test("refuse redirected storage, links, traversal, descendants and unknown operations", async t => {
  const { root, data, cwd, call, work, start } = fixture(t);
  const { id } = await call("create");
  const file = join(cwd, "keep");
  writeFileSync(file, "safe");
  symlinkSync(cwd, join(work(id), "link"));
  linkSync(file, join(work(id), "hard"));
  for (const path of ["../state.json", "link/keep", "hard", file, "a/../b", "./b"]) {
    await assert.rejects(call("read", id, { path }));
    await assert.rejects(call("write", id, { path, content: "bad", version: "new" }));
    await assert.rejects(call("export", id, { artifacts: [path] }));
  }
  await assert.rejects(call("remove", "../" + id));
  await assert.rejects(call("remove", id, { path: file }));
  await assert.rejects(call("stop", id));
  process.env.PI_SUBAGENT_ALLOWED = "";
  await assert.rejects(call("remove", id), /main session/);
  assert.throws(() => start(id), /main session/);
  delete process.env.PI_SUBAGENT_ALLOWED;
  chmodSync(data, 0o755);
  await assert.rejects(call("remove", id));
  chmodSync(data, 0o700);
  renameSync(data, data + "-old");
  symlinkSync(root, data);
  await assert.rejects(call("remove", id));
  unlinkSync(data);
  renameSync(data + "-old", data);
  await call("remove", id);
  assert.equal(readFileSync(file, "utf8"), "safe");
});


test("tool rechecks the active session after UI confirmation; redirects and failed prerequisites cannot create data", async t => {
  const { root, data, ctx, call, session } = fixture(t);
  const old = process.env.XDG_DATA_HOME;
  process.env.XDG_DATA_HOME = join(root, ".pi");
  await assert.rejects(call("create"), /outside/);
  assert.equal(existsSync(join(root, ".pi")), false);
  process.env.XDG_DATA_HOME = old;
  const missing = t.mock.method(child, "spawnSync", () => ({ status: null, error: new Error("ENOENT") }));
  try {
    syncBuiltinESMExports();
    await assert.rejects(call("create"), /helper unavailable/);
    assert.equal(existsSync(data), false);
  } finally {
    missing.mock.restore();
    syncBuiltinESMExports();
  }
  const { registerWorkspace } = await import("../pi-extension/subagents/workspace.ts");
  let tool: any;
  const handlers: any = {};
  registerWorkspace({ on(event: string, handler: any) { handlers[event] = handler; }, registerTool(t: any) { tool = t; } } as any);
  handlers.session_start({}, ctx);
  const exec = (context: any, args: object) => tool.execute("test", args, undefined, undefined, context);
  const { details: { id } } = await exec(ctx, { action: "create", mode: "empty" });
  assert.match(id, /^[0-9a-f]{32}$/);
  const other = join(root, "other");
  mkdirSync(other);
  const next = session("replacement", other).ctx;
  handlers.session_start({}, next);
  next.hasUI = true;
  next.mode = "tui";
  next.ui = { confirm: async () => { handlers.session_shutdown(); return true; } };
  const denial = await exec(next, { action: "adopt", id });
  assert.match(denial.details.error, /Inactive/);
  assert.equal((await call("list")).workspaces[0].id, id);
  const sentinel = join(root, "executed");
  // A project must not supply Python modules or executables.
  writeFileSync(join(ctx.cwd, "sitecustomize.py"), "raise Exception('unexpected import')");
  writeFileSync(join(ctx.cwd, "python3"), "#!/bin/sh\ntouch " + sentinel, { mode: 0o700 });
  process.env.PATH = process.env.PYTHONPATH = ctx.cwd;
  assert.equal((await call("list")).workspaces[0].id, id);
  assert.ok(!existsSync(sentinel) && existsSync(data));
});
