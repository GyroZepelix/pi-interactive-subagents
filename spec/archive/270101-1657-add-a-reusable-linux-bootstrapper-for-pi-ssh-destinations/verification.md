# Verification: Add a reusable Linux bootstrapper for Pi SSH destinations

Work item: `270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations`
Date: 2027-01-01

## Environment

Direct T01-T03, high assurance (scoped sudo, downloadable code, preservation).
Starting and reviewed HEAD `e2aeb22d66060dfa61efbc192a21cfd2a416c338`
on master, ancestor check passed, empty index. Initial changes only item.yaml,
plan.md and the spec/index.md row. Product scope: `bootstrap/{install.sh,README.md}`,
`README.md`, `test/bootstrap.py`, `test/integration/{bootstrap.sh,ssh-lifecycle.ts,fixtures/ssh-provider.mjs}`.
No SSH runtime or package allowlist change. Parent clarified that only explicit
`install --bashrc` may prepend a previewed PATH export as the target, preserving
unrelated contents and mode. No real account, server or deployment authority.

Darwin ARM64, Node 26.15.1, tmux 3.8a, local Docker Desktop Linux ARM64 29.10.2.
Confirmed developer-owned local Unix socket and server, empty disposable HOME
for Docker CLI with explicit endpoint and no registry credentials. Inspected
labelled container IDs before starting: stock public images, no user data,
extra capabilities, privilege, binds, volumes or published ports. Bridge for
package downloads only. SSH after disconnect and zero networks. All setup,
package transactions, disposable sudo and fixture users confined to containers.

## Commands and checks

| Check | Result | Evidence |
| --- | --- | --- |
| `bash -n bootstrap/install.sh`, `bash -n test/integration/bootstrap.sh`, `python3 test/bootstrap.py` | PASS | Seven tests in local non-root suite, piped and file, all eight OS/CPU simulations, unsupported input, identity, hostile PATH, no TTY, denied sudo, read-only, tampering, opt-in and checksum/download failures. |
| `APPROVED_BOOTSTRAP=disposable bash /tmp/bootstrap.sh` as admin | PASS | Copied installer and test into fresh containers with two Bash users, curl, CA roots, sudo (admin only), openssh-server on apt images and distro tmux on RPM images. Full matrix below. |
| Injected `os._exit(17)` after current link activation in a fixture-only installer copy | PASS | Rocky admin install halted before registration or PATH; verified receipt, normal `install --yes --bashrc` retry completed both and uninstall passed. Node user check changed no .pi, .local or .bashrc path/size/mtime. |
| Fresh pinned OpenSSH and synthetic Pi | PASS | See SSH evidence below. |
| `npm test`; `node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts test/inference.test.ts` | PASS | Clean env, temporary HOME, no inherited Pi state. 362 + 15 passed. |
| `npm pack --dry-run --json` | PASS | 52 files, checked runtime/skills/examples and allowlist. No bootstrap, tests or spec. |
| `git diff --check`; `git diff --cached --check`; `uv run spec/scripts/manage-spec-item.py --root . validate --operational` | PASS | Also checked untracked whitespace, docs fences, local paths and bash example syntax. No spec warnings. |

### Linux matrix

Used `docker create --platform linux/<arch> --label fixture=<run> --network=bridge --entrypoint /usr/bin/tail <image> -f /dev/null`,
inspect, start, prepare synthetic users, `docker cp` two files, then
`docker exec -i -u admin -w /home/admin <id> /bin/bash -c 'APPROVED_BOOTSTRAP=disposable bash /tmp/bootstrap.sh'`.
Node 24.24.0, npm 11.21.3, Pi 1.12.0. Verified private receipt 0600 owned by node.

| Image (digest prefix) | CPU | Final container | tmux | fd |
| --- | --- | --- | --- | --- |
| debian:bookworm-slim (8fc23199a669) | native ARM64 | cd79e9042a7d | 3.3a | fdfind 8.6.0 |
| ubuntu:24.04 (541f4bc68ba6) | emulated x86-64 | d92bffc53a74 | 3.4 | fdfind 9.0.0 |
| rockylinux/rockylinux:9 (bb5755f96bec) | native ARM64 | bb64533a8f02 | 3.2a retained, private 3.6a | 10.3.0 |
| fedora:44 (15da97ed9aa9) | emulated x86-64 | 0592260d17d1 | 3.8 | 10.3.0 |

Each: fresh piped admin install for non-sudo node, opt-in before early Bash
return, same active link on repeat, corrupt checksum update retained prior
release, explicit update, conflicting link and missing receipt preserved,
uninstall and compare seeded profile/session/auth witness/package and settings,
then user reinstall from file. No real credentials or projects.

### SSH evidence

Pinned container-generated Ed25519 host public key from Docker control channel,
fingerprint `SHA256:5suSH42HQJuO0yerBIKBN11oifyxR3nZPyU8DLXN6nY` on
cd79e9042a7d. Isolated ephemeral client key and config. Verified `ssh -G` for
node, port 22, BatchMode yes, strict checking, no sharing, forwarding or agent;
alias a7-fixture ProxyCommand used only `docker exec -i <id> /usr/sbin/sshd -i`
with node-only public key login and disabled forwarding. No listener or injected
PATH. `ssh -T -F "$config" -o BatchMode=yes -o StrictHostKeyChecking=yes a7-fixture`
ran id (1001), `pi-ssh-setup check`, tool version commands, tmux -L proof
new/has/kill-server. All commands and one fork ready before synthetic profiles.

In the disconnected target launched `APPROVED_A7_PROVIDER=synthetic APPROVED_BOOTSTRAP_TREE=synthetic node /tmp/provider.mjs`
using installed Node and copied ssh-provider.mjs. Clean local environment,
`APPROVED_A7_SSH=a7-fixture A7_CONFIG="$config" node test/integration/ssh-lifecycle.ts`
with and without `APPROVED_BOOTSTRAP_TREE=synthetic`. Installed fork delegated
once to target leaf, one child-replied then delegation-confirmed. Plain:
13 connections, one first-visible, three questions, two answers and one
continuation. Actual viewer, steer, transcript, disconnects, correlated answers,
expiry and resume. Synthetic loopback only, no login automation or live models.

## Requirement coverage

| Requirement | Evidence | Status |
| --- | --- | --- |
| C8-C10 | V1 and V2 entry points, guarded sudo, explicit account, consent and platform checks | PASS |
| C11-C13 | V1-V3 read-only check, isolated package installation, staged release, managed update, interruption, preservation and removal | PASS |
| C14-C15 | V2-V4 real Linux lifecycle, pinned SSH, synthetic control and delegation, no deployment | PASS |

## Review findings

Three independent read-only flash-reviewer gates on the complete direct
boundary (tracked diff plus full untracked installer, guide and tests).
Focused: PASS (identity/sudo, staging, receipts, SSH). Standards: PASS
(repository instructions, safety, architecture, regression and test quality).
Spec: PASS (C8-C15, V1-V4 and exclusions). No findings or retries. Reviewers
used supplied check evidence, not independent test execution. Implementer
verified source and Git provenance and ran the checks.

## Failures and skipped checks

Early fixture fixes: Bash 3.2 empty-array handling in the macOS mock (use modern
Bash), incorrect mock curl output slot (failed write to read-only /, corrected),
relative Pi catalog entry, Debian fdfind symlink assertion, Ubuntu seed umask
and noninteractive apt option ordering, emulated Fedora tar ENOSYS (now Python
extraction after digest check). Verified corrected checks on fresh containers.
First command returning missing tmux confirmed a clean Rocky before provisioning.

Four public image pulls and ten owned containers including initial attempts,
bounded public HTTPS metadata/archive checks, distro and npm downloads,
private temporary client fixtures, two pinned OpenSSH proofs. Rechecked
ownership, removed all ten by full ID and the four previously absent exact
image tags after ID and consumer checks. Zero run-labelled containers and no
test image tags remained. Verified removal of private temp directory, CLI
config, generated client keys and logs. No developer-host package changes.

## Unverified areas

Unpublished entry URL not executed. Other release/CPU combinations, native
x86-64, non-Debian SSH, customized startup environments, real credentials and
production deployments not tested. No paid calls, publication or host installs.

Glossary and backlog candidates: none. Parent retains closing decisions.
