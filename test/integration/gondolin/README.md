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

## Single-role A10 (separate manual proof)

Get the same approvals. From an isolated clean shell as above with
`LC_ALL=en_US.UTF-8`, `SHELL=/bin/bash`, `PI_OFFLINE=1` for the proof,
no `TMUX` or inherited agent variables, repeat setup **through `node
prepare.mjs` only**. This includes ripgrep. Do not reuse a VM disk from
`proof.mjs`. The approved setup resolved `cbor2@2.4.2` and
`@cto.af/wtf8@1.0.1`; other installed code fails verification. Set `ROOT`
to the worktree root and run the following from the disposable directory:

```sh
set -eu
D=$(pwd -P)
export HOME="$D/home" XDG_CONFIG_HOME="$D/config" TMPDIR="$D/tmp"
bundle="$XDG_CONFIG_HOME/dgjalic/pi-interactive-subagents/gondolin/development"
mkdir -p -m 700 "$bundle"
shasum -a 256 dev.ext4 | cut -d ' ' -f1 > "$bundle/dev.sha256"
mv image dev.ext4 node_modules "$bundle/"
cd "$ROOT"
APPROVED_A10=synthetic PI_OFFLINE=1 node test/integration/gondolin/role.ts
```

Use a new `/tmp/b7-a10-XXXXXX` root for this proof. The fixture creates a
synthetic project, registered parent tools, real detached Pi SDK TUI,
synthetic loopback provider, host traps and short socket directory. It
exercises denied launches, all seven operations, skill isolation, live and
stopped parent access, explicit continuation, a fresh guest and removal.
Verify closure and clean up only the owned temporary directory as above.

## Delegation and browser A11 (separate manual proof)

Obtain the same setup, image and teardown approvals. Use a new private
`/tmp/b7-a11-XXXXXX` root and follow A10 setup through moving the bundle
only. Instead of running the single-role test, from the worktree root run:

```sh
APPROVED_A11=synthetic PI_OFFLINE=1 node test/integration/gondolin/tree.ts
```

The proof uses only controlled loopback HTTP services after setup, a local
marker MCP server, a synthetic trusted host extension and a guest-only app.
It spawns competing Pi children, intentionally closes its own coordinator
pane and checks the guest survives for the remaining child. Expect an actual
Chromium DOM change and PNG digest, stopped export, independent copy after
removal, and no ambient or denied service markers. It does not test external
providers, real web services or their private-network protections. Verify
fixture shutdown and remove only the owned temporary tree.
