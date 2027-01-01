# Outcome: Add a reusable Linux bootstrapper for Pi SSH destinations

Work item: `270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations`
Disposition: completed
Date: 2027-01-01

## Delivered scope

Standalone `bootstrap/install.sh`, `bootstrap/README.md`, root README link,
local and disposable lifecycle tests, and synthetic SSH leaf fixture.
Target-only user installation with previewed, opt-in Bash PATH integration,
private receipts, staged updates and drift-preserving removal.

## Deviations from plan

None. No SSH runtime or package allowlist change.

## Verification summary

T01-T03, C8-C15 and V1-V4 passed: 7 local tests, 362 npm unit tests, 15
SSH/inference tests, 52-file pack check, syntax, docs, diff and spec checks.
Real lifecycles on native ARM64 Debian 12 and Rocky 9.9 (tmux 3.2a retained,
private 3.6a) and emulated x86-64 Ubuntu 24.04 and Fedora 44. Interrupted
Rocky activation retry passed. Pinned, network-disconnected Debian ARM64
OpenSSH fresh login, actual tmux, synthetic Pi 1.12 plain control and
delegated leaf passed. Independent Focused, Standards and Spec reviews
passed with zero retries.

## Retained, reverted, or transferred work

Source, tests, docs and evidence only. Removed ten labelled containers,
four owned images, disposable keys and temporary files. No deployment,
publication or developer-host installation.

## Residual risks

Native x86-64, other distro/CPU pairs and releases, non-Debian SSH, customized
accounts, live providers and unpublished entry URL unverified. npm and distro
inputs move; pinned upstream artifacts require reviewed updates.

## Follow-up work items

Backlog candidates (not added): none.

## Glossary candidates

None.

## Source references

[Plan](plan.md), [verification](verification.md), [installer](../../../bootstrap/install.sh),
[guide](../../../bootstrap/README.md), [local tests](../../../test/bootstrap.py),
[Linux lifecycle](../../../test/integration/bootstrap.sh) and
[SSH proof](../../../test/integration/ssh-lifecycle.ts).

## Wiki updates

None.
