// Run only in a disposable, approved setup (see README.md). Never modify the base.
import assert from "node:assert/strict";
import { constants, copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHttpHooks, VM } from "@earendil-works/gondolin";

const disk = resolve("dev.ext4");
copyFileSync("image/rootfs.ext4", disk, constants.COPYFILE_EXCL);
const playwright = "https://registry.npmjs.org/playwright-core/-/playwright-core-1.60.0.tgz";
const integrity = "9bW6zvX/m0lEbgTKJ6YppOKx8H3VOPBMOCFh2irXFOT4BbHgrx5hPjwJYLT40Lu+4qtD36qKc/Hn56StUW57IA==";
let bytes = 0;
const { httpHooks } = createHttpHooks({
  allowedHosts: ["dl-cdn.alpinelinux.org", "registry.npmjs.org"],
  isRequestAllowed: ({ method, url }) => method === "GET" &&
    (url === playwright || url.startsWith("https://dl-cdn.alpinelinux.org/alpine/v3.23/")),
  onResponse(response) {
    bytes += Number(response.headers.get("content-length") ?? 0);
  },
});
const vm = await VM.create({
  sandbox: { vmm: "krun", imagePath: resolve("image"), rootDiskPath: disk, rootDiskFormat: "raw" },
  rootfs: { size: "2G" }, memory: "3G", cpus: 2, httpHooks,
  maxHttpResponseBodyBytes: 256 * 1024 * 1024,
});
try {
  const result = await vm.exec(`set -eu
    apk add --no-cache chromium font-dejavu ripgrep
    curl -fsS --max-time 60 '${playwright}' -o /tmp/core.tgz
    node -e 'const hash=require("node:crypto").hash("sha512",require("node:fs").readFileSync("/tmp/core.tgz"),"base64"); if(hash!=="${integrity}") throw Error("npm integrity mismatch")'
    mkdir /opt/playwright-core
    tar -xzf /tmp/core.tgz -C /opt/playwright-core --strip-components=1
    node -p 'require("/opt/playwright-core/package.json").version'
    chromium --version
    sync`);
  console.log(result.stdout, result.stderr);
  assert.equal(result.exitCode, 0);
} finally {
  await vm.close();
  console.log("Setup declared response bytes:", bytes);
}
