# Prepare a Linux SSH destination

Run this **on the destination**, not on the machine starting the subagent.
Use an existing, trusted non-root account on supported Debian, Ubuntu, Rocky
Linux or Fedora (x86-64 or ARM64), with Bash, `getent`, curl, CA roots and
normal signed distro repositories. No checkout, GitHub login, service or
scheduled update is needed. This is separate from the per-run [SSH control
bootstrap](../docs/agent-definitions.md#ssh-bootstrap-and-control).

## Install

Review [install.sh](install.sh) first. It can ask sudo to install packages;
Pi, npm and the fork are executable code running as the target user. Use a
trusted shell, PATH and account. If system packages are missing, authorize
sudo separately (`sudo -v` if your policy allows); setup uses `sudo -n`
and never reads a password. Do not pipe into sudo or run as root.

```bash
curl -fsSL https://raw.githubusercontent.com/GyroZepelix/pi-interactive-subagents/master/bootstrap/install.sh | bash
```

Prefer a reviewed revision. In an empty directory, supply a full commit
containing the installer instead of `master` to pin the script:

```bash
rev=master
curl -fsSL "https://raw.githubusercontent.com/GyroZepelix/pi-interactive-subagents/$rev/bootstrap/install.sh" -o install.sh
less install.sh
bash install.sh check
bash install.sh install --bashrc
```

The default target is you. An administrator can instead use:

```bash
bash install.sh install --user pi-dev --bashrc
```

This selects an existing account, uses its passwd home and default Pi/XDG
locations, and grants it no sudo rights. It does not source shell profiles.
With custom directories or a version manager, prefer to run as the target
with the actual login environment after an administrator supplies the system
packages. Keep the same `XDG_DATA_HOME` and `PI_CODING_AGENT_DIR` across runs.
Review the preview. Consent comes from `/dev/tty`; without one, only pass
`--yes` for a previously reviewed operation. That does not grant sudo.

By default **no startup file changes**. The private command directory is
`${XDG_DATA_HOME:-$HOME/.local/share}/pi-ssh-setup/current/bin`. If not already
on PATH, invoke its `pi-ssh-setup` by absolute path. `install --bashrc`
explicitly prepends one PATH export to an owned, safe Bash `~/.bashrc`,
before possible noninteractive returns. Symlinks and unsafe permissions are
refused. If startup files are managed elsewhere, arrange this PATH yourself.
Check the login shell really reads it and does not reset PATH or print banners.

## Verify and maintain

`check` probes version commands and inspects Pi package declarations in the
current environment. It does not install, log in or start a model. Missing
or incompatible commands and ambiguous or disabled packages fail the check.
It cannot establish SSH readiness. From the launching computer, verify the
already trusted alias and pinned host key with a fresh noninteractive login:

```bash
ssh -T -ax -oBatchMode=yes -oStrictHostKeyChecking=yes -oControlPath=none -oClearAllForwardings=yes lab 'pi-ssh-setup check'
```

Then use a synthetic role before real work. The [destination, profiles,
provider access and nested roles](../docs/agent-definitions.md#ssh-bootstrap-and-control)
are separate operator tasks. No SSH keys, credentials, workspaces, optional
extensions, MCP or PowerShell are provisioned. An absent provider login can
cause a real direct worker to use the parent's account.

```bash
pi-ssh-setup install    # repair missing managed files, not a routine upgrade
pi-ssh-setup update     # explicitly rebuild managed components
pi-ssh-setup uninstall  # leave system packages and existing software alone
```

- Reuses compatible commands. Installs missing system prerequisites via
  apt or dnf, including Git, Python 3 and util-linux. Debian-family `fdfind`
  gets a private `fd` link. An old tmux stays installed; a private tmux 3.6a
  build can require compiler, make, bison, libevent and ncurses development
  packages. Distro dependency resolution may also pull required dependencies.
- New private Node/npm, tmux source, rg, fd and fork archives use HTTPS and
  embedded SHA-256 pins. npm resolves the latest Pi 1.x with engine checks,
  registry integrity checks and lifecycle scripts disabled. The fork at
  `e2aeb22` uses Pi's local package mechanism: `pi install` in an isolated
  catalog, then one stable package path in the user's settings. An existing
  enabled fork in the account or agents registry is reused. Resolve conflicts
  manually rather than adding a second copy. No shared binary is replaced.
- `update` uses the pins in the running installer and resolves managed Pi
  again; to change pins, run a newly reviewed `bash install.sh update`.
  Pinning the script does not freeze npm or the OS repositories. Stop Pi jobs
  first. New tools are staged and checked before switching the `current` link.
  A failed download leaves the prior release active. After interruption retry
  `install` with the original options. Inspect abandoned work directories or
  missing links before doing anything destructive.
- `current/receipt.json` lives under the private XDG data directory. Missing
  evidence, wrong ownership, changed links, modified files or a changed
  managed `.bashrc` can prevent cleanup. Inspect the reported resource, keep
  a backup, and restore only known originals. Never fabricate a receipt.
  Uninstall removes the verified release and owned registration, and reverses
  the opted-in PATH edit only if unchanged. Settings JSON may be reformatted.
  The private parent directory, OS packages, unrelated settings, profiles,
  credentials, sessions and projects remain.

## Verification coverage

Disposable Linux containers, Docker Desktop on ARM64. All rows exercised an
admin installing for a non-sudo user, repeat install, failed and successful
update, refusal on drift or missing receipt, removal and user reinstall.

| Distribution | Execution | tmux | fd |
| --- | --- | --- | --- |
| Debian 12 | native ARM64 | 3.3a | fdfind 8.6.0 |
| Ubuntu 24.04 | emulated x86-64 | 3.4 | fdfind 9.0.0 |
| Rocky 9.9 | native ARM64 | 3.2a retained, 3.6a private | 10.3.0 |
| Fedora 44 | emulated x86-64 | 3.8 | 10.3.0 |

Node 24.24.0, npm 11.21.3, Pi 1.12.0. Debian ARM64 also exercised pinned
OpenSSH over stdio with the target network disconnected, disposable tmux,
actual Pi control and delegation to a target leaf with a synthetic loopback
provider. Other distro/CPU pairs were simulated for detection only. Native
x86-64, other releases, live servers and real providers were not tested.

For development run `bash -n bootstrap/install.sh` and `python3 test/bootstrap.py`
as a non-root user with modern Bash. For [the Linux fixture](../test/integration/bootstrap.sh)
use only fresh, owned Docker containers with no mounts, added privileges or
published ports. Create two disposable Bash accounts (`admin` with fixture-only
noninteractive sudo and `node` without sudo), supply curl and CA roots, and
preinstall distro tmux on Rocky. Copy `bootstrap/install.sh` and the fixture
into `/tmp/` as `install.sh` and `bootstrap.sh`. Run as `admin`:

```bash
APPROVED_BOOTSTRAP=disposable bash /tmp/bootstrap.sh
```

For the [manual SSH proof](../README.md#development-and-verification), use the
resulting Debian account, an isolated OpenSSH server in inetd mode, and a
per-run client config pinned from its host public key via the Docker control
channel. Disconnect the container network before SSH. With the existing
`a7-fixture` and `APPROVED_A7_PROVIDER=synthetic` setup, also set
`APPROVED_BOOTSTRAP_TREE=synthetic` when starting `ssh-provider.mjs`. Run
`test/integration/ssh-lifecycle.ts` with `APPROVED_A7_SSH=a7-fixture` and
`A7_CONFIG` as documented, once with `APPROVED_BOOTSTRAP_TREE=synthetic` for
delegation and once without for plain control. Check `~/a7-calls` for one
`child-replied`, one `delegation-confirmed` and the expected plain calls.
Dispose of your exact containers and ephemeral test keys afterward.
