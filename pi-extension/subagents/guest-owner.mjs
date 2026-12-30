// Private child of the controlling parent. A clean process is important:
// Gondolin honors environment overrides for daemon, engine, image and remote.
import { createHash } from 'node:crypto';
import { constants, copyFileSync, createReadStream, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';

process.umask(0o077);
const files = readFileSync(new URL('./guest-files.cjs', import.meta.url), 'utf8');
const check = ok => { if (!ok) throw Error('Unavailable guest'); };
const hash = async path => {
  const h = createHash('sha256');
  for await (const chunk of createReadStream(path)) h.update(chunk);
  return h.digest('hex');
};

// Fixed names under an operator-owned installation. No project resolution,
// PATH lookup, ambient SDK configuration or implicit image provisioning.
async function prepare(root) {
  check(process.platform === 'darwin' && process.arch === 'arm64' && realpathSync(root) === root);
  let path = '/';
  const uid = process.getuid();
  for (const part of root.split('/').slice(1)) {
    path = join(path, part);
    const s = lstatSync(path);
    check(s.isDirectory() && (s.uid === 0 || s.uid === uid) &&
      (!(s.mode & 0o022) || (s.uid === 0 && s.mode & 0o1000)));
  }
  check(lstatSync(root).uid === uid && !(lstatSync(root).mode & 0o077));
  const file = name => {
    const path = join(root, name);
    const s = lstatSync(path);
    check(s.isFile() && s.nlink === 1 && s.uid === uid && !(s.mode & 0o022) && realpathSync(path) === path);
    return path;
  };
  const pkg = (name, entry) => {
    const prefix = 'node_modules/@earendil-works/' + name + '/';
    const info = JSON.parse(readFileSync(file(prefix + 'package.json'), 'utf8'));
    check(info.name === '@earendil-works/' + name && info.version === '0.15.0');
    return file(prefix + entry);
  };
  const sdk = pkg('gondolin', 'dist/src/index.js');
  const runner = pkg('gondolin-krun-runner-darwin-arm64', 'bin/gondolin-krun-runner');
  process.env.GONDOLIN_NATIVE_BIN = pkg('gondolin-native-darwin-arm64', 'bin/gondolin');
  // Pin executable inputs, not just package.json version strings. Includes
  // both native packages and the verified SDK's two transitive packages.
  const inventory = createHash('sha256');
  function visit(name) {
    const s = lstatSync(join(root, name));
    check(s.uid === uid && !(s.mode & 0o022));
    if (s.isDirectory()) {
      for (const part of readdirSync(join(root, name)).sort()) visit(name + '/' + part);
    } else {
      const digest = createHash('sha256').update(readFileSync(file(name))).digest('hex');
      inventory.update(JSON.stringify([name, digest]));
    }
  }
  for (const name of ['@earendil-works', 'cbor2', '@cto.af']) visit('node_modules/' + name);
  check(inventory.digest('hex') === '654d63b44226d479de5a2b1111fcda1f4b56f327d9de9272e8b428776dc8cc85');
  const manifest = file('image/manifest.json');
  check(await hash(manifest) === '901db3a97d4d23b117a18a1f34d0e276d581dc2bfcf2594da17d1bd251dd4c73');
  const { assets, checksums } = JSON.parse(readFileSync(manifest, 'utf8'));
  for (const [k, name] of Object.entries(assets)) check(await hash(file('image/' + name)) === checksums[k]);
  // Only the disposable copy is ever writable by the VM.
  const disk = join(process.cwd(), 'root.ext4');
  copyFileSync(file('dev.ext4'), disk, constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE);
  const digest = await hash(disk);
  check(readFileSync(file('dev.sha256'), 'utf8').trim() === digest);
  return { sdk: await import(pathToFileURL(sdk)), digest, sandbox: {
    vmm: 'krun', krunRunnerPath: runner, imagePath: join(root, 'image'), rootDiskPath: disk,
    rootDiskFormat: 'raw', autoRestart: false,
  } };
}

// Gate at the VFS, not vm.exec: detached processes can write after a command
// returned. Drain admitted operations before acknowledging a parent window.
let paused, drain, pending = 0;
function hooks(directory, identity) {
  return {
    async before({ op, path, mode }) {
      while (paused) await paused.promise;
      const s = lstatSync(directory, { bigint: true });
      check(s.isDirectory() && `${s.dev}:${s.ino}` === identity && realpathSync(directory) === directory);
      // The durable store admits only independent regular files/directories.
      if (['link', 'symlink'].includes(op) || (op === 'chmod' && path === '/workspace') ||
          (op === 'mkdir' && (mode & 0o700) !== 0o700) || (op === 'chmod' && (mode & 0o400) === 0)) {
        throw Object.assign(Error('Unsupported workspace object'), { code: 'EPERM' });
      }
      pending++;
    },
    after() {
      if (--pending === 0) drain?.resolve();
    },
  };
}

let vm, daemon, pid, runtime, server, attempted = false, closing = false, active = 0;
const grants = new Map();
async function execute(tool, args, { cwd, roots }, signal) {
  const bash = tool === 'bash';
  const cmd = bash ? ['/bin/bash', '-c', args.command] : ['/usr/bin/node', '-e', files];
  const timeout = bash ? args.timeout : 60;
  if (timeout !== undefined) {
    check(Number.isFinite(timeout) && timeout > 0);
    signal = AbortSignal.any([signal, AbortSignal.timeout(Math.ceil(timeout * 1000))]);
  }
  let size = 0;
  const chunks = [];
  const cap = tool === 'read' ? 8 * 1024 * 1024 : 51200;
  const output = new Writable({ write(chunk, _, done) {
    if (size < cap) chunks.push(chunk.subarray(0, cap - size));
    size += chunk.length;
    done();
  } });
  const result = await vm.exec(cmd, { cwd, signal, stdout: output, stderr: output,
    stdin: bash ? undefined : JSON.stringify({ tool, args, roots }) });
  let text = Buffer.concat(chunks).toString();
  if (!result.exitCode && tool === 'read') {
    const [mimeType] = text.split('\n', 1);
    text = text.slice(mimeType.length + 1);
    if (mimeType !== 'text') {
      check(size <= cap && /^image\/(png|jpeg|gif|webp)$/.test(mimeType));
      return { content: [{ type: 'image', data: text, mimeType }] };
    }
  }
  if (size > cap || text.length > 51200) text = text.slice(0, 51200) + '\n[truncated]';
  if (result.exitCode !== 0) text += `\nGuest exit ${result.exitCode}`;
  return { content: [{ type: 'text', text: text || '(no output)' }], isError: result.exitCode !== 0 };
}

async function boot({ directory, identity, cwd, allowedHosts, socket, skills }) {
  const { VM, RealFSProvider, ReadonlyProvider, createHttpHooks } = runtime.sdk;
  const { httpHooks } = createHttpHooks({
    allowedHosts, blockInternalRanges: true,
    // Also deny addresses assigned directly to this host, even public IPv6.
    isIpAllowed: ({ ip }) => !Object.values(networkInterfaces()).flat().some(item => item.address === ip),
  });
  vm = await VM.create({ sandbox: runtime.sandbox, memory: '3G', cpus: 2, autoStart: false,
    dns: { mode: 'synthetic' }, httpHooks, allowWebSockets: true,
    vfs: { hooks: hooks(directory, identity), mounts: {
      '/workspace': new RealFSProvider(directory), '/skills': new ReadonlyProvider(new RealFSProvider(skills)),
    } } });
  attempted = true;
  await vm.start();
  // Pinned SDK: close() can swallow daemon errors. Require independent
  // evidence for BOTH processes. Missing handles leave the lease intact.
  pid = vm.getHostPid();
  daemon = vm.server?.transport;
  check(pid > 0 && daemon?.pid > 0 && daemon.exited);
  const probe = await vm.exec(['/bin/bash', '-ec', 'test -x /usr/bin/node && test -x /usr/bin/rg && test -d /workspace && test -d /skills && test -x /usr/bin/chromium && test -f /opt/playwright-core/index.mjs'], { cwd });
  check(probe.exitCode === 0);
  server = createServer(async (req, res) => {
    const abort = new AbortController();
    res.once('close', () => abort.abort());
    try {
      let body = '';
      req.setEncoding('utf8');
      for await (const data of req) { body += data; check(body.length <= 8 * 1024 * 1024); }
      const { token, tool, args } = JSON.parse(body);
      const role = grants.get(token);
      check(!closing && role && vm.getHostPid() === pid);
      if (tool === null) return res.end('true');
      check(!paused && role.tools.includes(tool));
      active++;
      try { res.end(JSON.stringify(await execute(tool, args, role, abort.signal))); }
      finally { active--; }
    } catch { res.writeHead(503).end(); }
  });
  await once(server.listen(socket), 'listening');
}

function gone(id) {
  try { process.kill(id, 0); return false; } catch (e) { return e.code === 'ESRCH'; }
}
async function stop() {
  closing = true;
  server?.close();
  server?.closeAllConnections();
  paused?.resolve();
  paused = undefined;
  await vm?.close();
  if (attempted) {
    check(daemon?.pid > 0 && pid > 0);
    const exit = await daemon.exited;
    check(exit.code === 0 && !exit.signal && gone(pid) && gone(daemon.pid));
  }
  return 'stopped';
}

async function handle({ op, input }) {
  switch (op) {
    case 'prepare': runtime = await prepare(input); return runtime.digest;
    case 'boot': await boot(input); return 'ready';
    case 'grant': {
      check(!closing && !paused && vm.getHostPid() === pid && !grants.has(input.token));
      const probe = await vm.exec(['/bin/bash', '-ec', 'test -d .'], { cwd: input.cwd });
      check(probe.exitCode === 0);
      grants.set(input.token, input);
      return 'granted';
    }
    case 'revoke': grants.delete(input); return 'revoked';
    case 'pause':
      check(!paused && !active && pending >= 0);
      paused = Promise.withResolvers();
      if (pending) { drain = Promise.withResolvers(); await drain.promise; }
      return 'paused';
    case 'resume': paused.resolve(); paused = undefined; return 'ready';
    case 'stop': return stop();
  }
}
let chain = Promise.resolve();
process.on('message', message => {
  chain = chain.then(async () => {
    let value;
    try { value = await handle(message); } catch { value = 'failed'; }
    if (process.connected) process.send(value);
    if (message.op === 'stop' && process.connected) process.disconnect();
  });
});
process.once('disconnect', () => {
  void chain.then(() => closing || stop()).catch(() => { process.exitCode = 1; });
});
