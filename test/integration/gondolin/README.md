# Apple Silicon boundary proof (manual, not an automatic suite)

This runs native code, downloads an image and guest packages, and contacts
`https://example.com/`. Obtain approval for all of that, disk/time budgets
and cleanup first. Use a disposable private directory on macOS arm64 with
Node 26 and npm. No Docker, user credentials, live checkout, global installs
or external model calls are needed. Do not reuse a disk or expose the guest
to personal data. Public egress is not a data-loss prevention mechanism.

From the worktree root, make a clean copy of the fixtures only:

```sh
D=$(mktemp -d /tmp/b7-a2-XXXXXX) && mkdir "$D/home" "$D/tmp" &&
  cp test/integration/gondolin/{prepare,proof}.mjs "$D/" && cd "$D" &&
  env -i HOME="$D/home" TMPDIR="$D/tmp" PATH=/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin \
    npm_config_update_notifier=false npm_config_globalconfig="$D/no-global" \
    npm_config_userconfig="$D/no-user" /bin/bash --noprofile --norc
```

In that clean shell, verify the cwd and use the pinned arm64 archive and
SHA-256 from the [0.15.0 SDK registry](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/builtin-image-registry.json).
Stop on any error or unexpected asset. npm verifies package integrity during
installation. Check that the lock contains HTTPS registry URLs and SHA-512
integrities, including the native daemon and krun runner.

```sh
set -eu
npm install --ignore-scripts --no-fund --no-audit --fetch-retries=0 --registry=https://registry.npmjs.org --save-exact @earendil-works/gondolin@0.15.0
npm ls --all
node -e 'for (const [k,v] of Object.entries(require("./package-lock.json").packages)) if (k && (!v.resolved.startsWith("https://registry.npmjs.org/") || !v.integrity.startsWith("sha512-"))) throw Error(k)'
curl -q -fsSL --proto '=https' --proto-redir '=https' --max-filesize 500000000 -o base.tar.gz https://github.com/earendil-works/gondolin/releases/download/image-alpine-base--0.5.0/gondolin-image-alpine-base-0.5.0-aarch64.tar.gz
echo 'aecf0e3aa3db437b590ff87300e83bd1244175479308e89614deea04db4a4693  base.tar.gz' | shasum -a 256 -c -
mkdir image
tar -xzf base.tar.gz -C image
node -e 'const m=require("./image/manifest.json"); for (const [k,f] of Object.entries(m.assets)) if (require("node:crypto").hash("sha256",require("node:fs").readFileSync("image/"+f))!==m.checksums[k]) throw Error(f)'
node prepare.mjs
node proof.mjs
```

Preparation boots a separate writable disk and uses the image's signed
Alpine 3.23 repositories over HTTPS (package revisions can change), plus a
SHA-512 checked npm tarball. The proof boots that development disk, then a
fresh base VM with only the same synthetic workspace mounted. VMs run
serially with 2 vCPUs and 3 GiB configured memory. Chromium runs as guest
root without its own process sandbox; the security boundary tested here is
the VM, not Chromium. Use only this synthetic guest-local page.

Expect policy denials for host loopback and a private literal, successful
public HTTPS, a DOM change, screenshot length and digest, and successful
reopen. The private literal is rejected by request policy; the fixture does
not connect to a real LAN service. Response byte totals use Content-Length
when available, not complete network accounting. After VM closure exit the
shell, leave the temporary directory and remove only this run's verified
disposable directory, including its SDK, caches, disks and synthetic data.
