# Plan: Add a reusable Linux bootstrapper for Pi SSH destinations

Work item: `270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations`
Status: Planned
Created: 2027-01-01
Updated: 2027-01-01
Assurance: high - scoped sudo, downloaded executables and removal of managed files can affect other users or destroy existing installations. Keep the implementation small; prove privilege separation and preservation.

## Goal

Prepare an existing Linux account for SSH-based Pi subagents with one public Bash installer, including on machines where the intended account has no sudo access. Leave a small `pi-ssh-setup` command for repeatable checks, installation, updates and removal. Do not require a repository checkout or personal configuration to run it.

## Context

At `e2aeb22`, [the SSH loader](../../../pi-extension/subagents/ssh-loader.mjs) checks Linux, Node 22.19+, Pi 1.x, tmux 3.3+ and `flock`. [Bootstrap](../../../pi-extension/subagents/ssh-bootstrap.ts) checks role-specific commands by executable name. [Target resolution](../../../pi-extension/subagents/ssh-resolve.ts) requires this extension installed and enabled for delegation. The [existing SSH contract](../../../docs/agent-definitions.md#ssh-bootstrap-and-control) remains authoritative; staging per-run controls is not machine provisioning.

A Rocky 9 ARM64 host had tmux 3.2a and an application-private Pi bundle, neither sufficient for a normal SSH login. [Pi's installer](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/quickstart.md) supports a piped entry point and pinned dependencies. Prefer native Pi mechanisms where compatible, but verify standalone `node` and `npm` too. [fd](https://github.com/sharkdp/fd#installation) may install as `fdfind` on Debian/Ubuntu. If distribution tmux is too old, a verified side-by-side build may need [libevent and ncurses](https://github.com/tmux/tmux/blob/master/README). Package installation success is not a readiness test.

## Confirmed requirements and decisions

- C8: Ship `bootstrap/install.sh` and `bootstrap/README.md` in this repository. Support `curl -fsSL https://raw.githubusercontent.com/GyroZepelix/pi-interactive-subagents/master/bootstrap/install.sh | bash` as the install entry point, plus documented download, inspect and revision-pinned use. No daemon or automatic updates.
- C9: Support Debian, Ubuntu, Rocky Linux and Fedora on x86-64 and ARM64. Detect OS and architecture before mutation. Reject unsupported combinations clearly. Keep the scope to normal supported Linux releases.
- C10: Default to the invoking user. An administrator may specify `install --user pi-dev` for an existing non-root account. Show the proposed changes, then use sudo for necessary system package transactions and switching identity only. Never run Pi, npm package code or user-controlled configuration as root. No sudo grant to the target. Keep script stdin separate from confirmation input; fail safely if authorization is unavailable.
- C11: Provide `check`, `install`, `update` and `uninstall`. `check` reports missing, incompatible and ready components without setup or mutation. Repeat `install` repairs missing managed components without upgrading healthy ones. `update` explicitly updates only managed components. `uninstall` removes only proven, unchanged bootstrapper-owned resources.
- C12: Supply compatible Node.js, npm, latest compatible Pi 1.x for fresh installs, tmux, Git, Bash, util-linux `flock`, `rg`, `fd` and this fork via the normal Pi package mechanism. Use public HTTPS without requiring GitHub login. Reuse compatible installations, including an already enabled copy of this fork. Never install a second competing copy. Provide a working `fd` command without overwriting an unrelated binary. Handle outdated distribution packages without weakening SSH checks or replacing a shared runtime.
- C13: Keep a private per-user receipt under XDG data storage distinguishing managed, reused and system components. Never execute receipt content or trust it for privileged operations. Verify identity and ownership before updates/removal; on drift, missing evidence or conflicting links, preserve the affected resource and explain. Retain OS packages, pre-existing software, unrelated Pi settings/packages, profiles, credentials, sessions and projects. Remove only the owned package registration and files, not a whole Pi home. No broad upgrades or silent shell startup changes.
- C14: Prove the lifecycle and real noninteractive SSH readiness on disposable Linux targets. Document tested releases and architectures, including gaps.
- C15: Complete this generic feature before any separate Wolfram deployment. This item grants no authority to deploy, publish, or change real accounts or servers.

## Work breakdown

- [x] T01: Implement detection, read-only `check`, plan preview and identity handling in the standalone script. Test C8-C10 with mocked commands and isolated homes. Distinguish readiness in the current shell from a verified SSH login.
- [x] T02 (after T01): Implement scoped install and managed lifecycle (C11-C13). Prefer signed distro packages and integrity-verified upstream releases for gaps. Stage and verify downloads before activation. Keep user-owned binaries and any PATH integration separate from system installations. Record recoverable ownership as steps succeed; a failed update must not discard the prior working managed version. Verify interrupted runs and safe retries.
- [x] T03 (after T02): Add reproducible disposable integration checks under `test/`, bootstrap usage and troubleshooting in `bootstrap/README.md`, and a link from the root `README.md`. Verify C14 and the existing plain and delegating SSH paths. Keep the public installer independent of the runtime package allowlist.

## Acceptance and verification

- V1: Run `bash -n bootstrap/install.sh` and the new local fixture suite. Cover supported OS/CPU detection, invalid users, root ambiguity, denied sudo, untrusted PATH/receipt input, download or checksum failure and no TTY. Verify no privileged user-code execution or unapproved replacement. Test actual piped and downloaded invocation forms without relying on unpublished URLs.
- V2: On clean disposable machines or containers exercise both package families and both architectures, with representative releases of all four distributions. Include Rocky 9 with tmux 3.2a and Debian/Ubuntu with `fdfind`. Show fresh install, administrator-to-nonprivileged-user install, repeated no-op install, explicit update, removal and reinstall. Compare seeded existing files and settings before/after, including a changed managed link and missing receipt. Check no unrelated package or user data is removed. Record native vs emulated vs simulated coverage; do not report skipped combinations as verified.
- V3: Use a fresh, pinned noninteractive OpenSSH login without manually injecting PATH. Verify correct target ownership, executable versions, unambiguous enabled package, disposable tmux launch and actual Pi control plus nested delegation with synthetic roles and providers. Reuse the [SSH fixtures](../../../test/integration/ssh-lifecycle.ts) where applicable. No login automation, real provider calls or real project inputs. Report profile/account setup separately from machine readiness.
- V4: Run isolated `npm test`, `node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts test/inference.test.ts`, `npm pack --dry-run --json`, `git diff --check` and `uv run spec/scripts/manage-spec-item.py --root . validate --operational`. Check documentation links, examples and fences. Record exact commands, outcomes, cleanup and remaining limitations.

## Out of scope and execution handoff

No user creation, SSH key management, provider login, additional extensions, personal dotfiles, Loremaster, AGY, MCP configuration, Podman, Pi Host changes or workspace migration. Wolfram's later `/srv/pi-workspaces` move and symlinks require a separate check of existing files and canonical conversation paths, recovery copy and operational approval. Do not modify the SSH runtime to bypass prerequisites.

Read this plan, `item.yaml` and applicable instructions completely. Implement the smallest solution satisfying C8-C15 at high assurance. Follow shared execution defaults. Limit privileged verification to verified disposable Linux targets; stop before changing the developer host or a live server. Record failures, skipped checks and residual uncertainty. Seek a decision if compatibility requires expanding privileges, overwriting existing installations or changing scope.

## Progress

- [x] Planning complete and confirmed.
- [x] Implementation and verification complete.
