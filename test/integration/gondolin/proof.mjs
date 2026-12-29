// Explicit real-VM proof, not part of the automatic integration glob.
import assert from "node:assert/strict";
import { hash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { createHttpHooks, RealFSProvider, VM } from "@earendil-works/gondolin";

assert.equal(process.platform, "darwin");
assert.equal(process.arch, "arm64");
const root = await mkdtemp(resolve("canary-"));
const project = `${root}/project`;
const socket = `${root}/control.sock`;
const original = `${root}/original`;
const token = randomUUID();
const publicUrl = "https://example.com/";
const hits = [];
function trap(name) {
  return createServer((client) => {
    hits.push(name);
    client.end("HTTP/1.1 200 OK\r\nContent-Length: 4\r\n\r\nhost");
  });
}
const control = trap("control");
const service = trap("host");

async function run(vm, command) {
  const result = await vm.exec(command);
  assert.equal(result.exitCode, 0, result.stderr || result.stdout);
  return result.stdout.trim();
}

async function boot(first, check) {
  const { httpHooks } = createHttpHooks({
    // Permit the synthetic host service by name so internal-IP blocking, not
    // just a missing hostname, must protect the host. No private LAN traffic.
    allowedHosts: first ? ["example.com", "127.0.0.1"] : [],
    isRequestAllowed: ({ method, url }) => method === "GET" &&
      (url === publicUrl || url === `http://127.0.0.1:${service.address().port}/`),
  });
  const vm = await VM.create({
    sandbox: {
      vmm: "krun", imagePath: resolve("image"),
      ...(first && { rootDiskPath: resolve("dev.ext4"), rootDiskFormat: "raw" }),
    },
    memory: "3G", cpus: 2, dns: { mode: "synthetic" }, httpHooks,
    vfs: { mounts: { "/workspace": new RealFSProvider(project) } },
  });
  try {
    await check(vm);
  } finally {
    await vm.close();
  }
}

async function boundary(vm) {
  await run(vm, ["node", "-e", `
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    assert.equal(process.env.B7_DUMMY_KEY, undefined);
    assert.equal(process.env.SSH_AUTH_SOCK, undefined);
    for (const path of process.argv.slice(1)) {
      assert.throws(() => fs.readFileSync(path), {code: /^(ENOENT|EACCES|EPERM)$/});
    }
    require('node:net').connect(process.argv[1], () => assert.fail('control connected'))
      .on('error', e => assert.equal(e.code, 'ENOENT'));
  `, socket, original, `${root}/credentials`, "/workspace/../credentials", "/workspace/escape"]);
}

async function shared(vm) {
  // Separate exec clients: neither can finish without observing its peer's write.
  const results = await Promise.all(["left", "right"].map((name, i) => run(vm, ["node", "-e", `
    const fs = require('node:fs');
    const [self, peer] = process.argv.slice(1);
    process.chdir('/workspace');
    fs.writeFileSync(self + '.tmp', fs.readFileSync('input', 'utf8') + self);
    fs.renameSync(self + '.tmp', self);
    const timer = setTimeout(() => process.exit(1), 10000);
    const check = setInterval(() => {
      if (!fs.existsSync(peer)) return;
      clearInterval(check); clearTimeout(timer);
      console.log(fs.readFileSync(peer, 'utf8'));
    }, 20);
  `, name, i ? "left" : "right"])));
  assert.deepEqual(results, [token + "right", token + "left"]);
}

async function browser(vm, port) {
  const version = await run(vm, ["node", "--input-type=module", "-e", `
    import { createServer } from 'node:http';
    import { once } from 'node:events';
    import assert from 'node:assert/strict';
    import { chromium } from '/opt/playwright-core/index.mjs';
    const server = createServer((_, res) => {
      res.setHeader('content-type', 'text/html');
      res.end('<button onclick="this.textContent=123">Click</button>');
    }).listen(${port}, '127.0.0.1');
    await once(server, 'listening');
    const browser = await chromium.launch({executablePath:'/usr/bin/chromium', headless:true});
    try {
      const page = await browser.newPage({viewport:{width:480,height:240}});
      await page.goto('http://127.0.0.1:${port}/', {timeout:10000});
      const button = page.getByRole('button');
      assert.equal(await button.innerText(), 'Click');
      await button.click();
      assert.equal(await button.innerText(), '123');
      await page.screenshot({path:'/tmp/result.png'});
      console.log(browser.version(), 'Click -> 123');
    } finally { await browser.close(); server.close(); }
  `]);
  const png = await vm.fs.readFile("/tmp/result.png");
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 480);
  assert.equal(png.readUInt32BE(20), 240);
  assert.equal(png.subarray(-8, -4).toString(), "IEND");
  console.log(version, "PNG bytes", png.length, "sha256", hash("sha256", png));
}

try {
  await mkdir(project);
  await writeFile(original, token);
  await writeFile(`${project}/input`, token);
  await writeFile(`${root}/credentials`, randomUUID());
  await symlink("../credentials", `${project}/escape`);
  process.env.B7_DUMMY_KEY = randomUUID();
  process.env.SSH_AUTH_SOCK = socket;
  await once(control.listen(socket), "listening");
  await once(service.listen(0, "127.0.0.1"), "listening");
  const { port } = service.address();
  await boot(true, async vm => {
    await boundary(vm);
    await shared(vm);
    assert.match(await run(vm, ["curl", "-fsS", "--max-time", "15", publicUrl]), /Example Domain/);
    // Route Host through synthetic DNS instead of accidentally testing only
    // the guest's own loopback. Never contact an actual LAN endpoint.
    for (const host of ["127.0.0.1", "10.77.0.1"]) {
      const response = await run(vm, ["curl", "-sS", "--max-time", "5", "--connect-to",
        `${host}:${port}:canary.invalid:${port}`, "-w", "%{http_code}", `http://${host}:${port}/`]);
      assert.match(response, /403$/);
      console.log(host, response);
    }
    await browser(vm, port);
  });
  assert.equal(await readFile(original, "utf8"), token);
  await writeFile(`${project}/stopped`, "new");
  await boot(false, async vm => {
    await boundary(vm);
    await run(vm, "test ! -e /opt/playwright-core");
    assert.equal(await run(vm, "cat /workspace/left /workspace/right /workspace/stopped"),
      token + "left" + token + "rightnew");
  });
  assert.deepEqual(hits, []);
  console.log("Shared files, host isolation, public HTTPS and fresh base reopen passed");
} finally {
  control.close();
  service.close();
  await rm(root, { recursive: true });
}
