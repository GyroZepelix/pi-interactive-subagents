---
schema_version: 1
episode_id: "2027-01-01-1726-gamemaster-checkpoint-270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-d"
timestamp: "2027-01-01T17:26:31+01:00"
summary: "Implemented and archived the Linux Pi SSH bootstrapper after four disposable distro lifecycles and pinned OpenSSH control and delegation tests."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations"
current: "direct"
---

# Gamemaster checkpoint: 270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations/direct

Date: 2027-01-01
Work item: 270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations
Status: shipped
In one line: Implemented and archived the Linux Pi SSH bootstrapper after four disposable distro lifecycles and pinned OpenSSH control and delegation tests.

## Goal

Prepare existing Linux accounts for SSH subagents, including accounts without sudo. Keep unrelated tools, Pi data and shell settings intact during repair, updates and removal.

## How we approached it

Compared the SSH loader, command requirements and target package resolver with actual distro tools. Built a standalone Bash entry point, with the account lifecycle handled by isolated Python. Tested consent and identity using mock inputs first, then exercised admin installation, user repair, update, removal and reinstall in disposable containers. Disconnected the Debian fixture before testing real SSH and loopback inference.

## Key decisions

- **Scope privilege** - confined sudo to package transactions and identity switching; ran package code and all account changes as the target.
- **Preserve ownership evidence** - staged checked downloads, validated a Pi local registration in a temporary catalog and activated a receipted release. Refused conflicting links and missing evidence instead of removing uncertain files.
- **Keep the older distro runtime** - built private tmux 3.6a alongside Rocky's 3.2a. Exposed Debian-family fdfind as fd without changing system paths.

## What did not work

- **Catalog path** - Pi recorded a relative package path. Comparing its resolved destination fixed a false rejection during staging.
- **Linux matrix** - Debian's fdfind resolved through another link; the fixture compared file identity instead. Ubuntu's seed permissions were too broad, so the fixture used a private umask rather than relaxing the installer. Fedora's emulated tar failed with ENOSYS; extraction moved to Python after the pinned digest check.

## Current state and where we left off

- Shipped/verified: direct work completed and archived after three passing independent reviews. Removed owned containers, image tags and temporary fixtures. Changes remained local and unstaged.
- Pending: no implementation task. Publication and deployment were outside the assignment.

## Source of truth

- [Archived outcome](../../spec/archive/270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations/outcome.md) and [verification](../../spec/archive/270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations/verification.md): accepted scope, Linux matrix, interruption recovery, SSH evidence and limitations.
- [Installer](../../bootstrap/install.sh), [guide](../../bootstrap/README.md) and [fixture](../../test/integration/bootstrap.sh): implementation and reproducible checks.

## Verification

- Done: seven local installer tests, 362 unit tests, 15 SSH and inference tests, package allowlist, spec, syntax and documentation checks. Native ARM64 Debian 12 and Rocky 9.9 plus emulated x86-64 Ubuntu 24.04 and Fedora 44 passed lifecycle checks. An interrupted Rocky activation recovered on retry. Debian ARM64 tested actual tmux, plain control, resume and one delegated leaf through pinned OpenSSH.
- Not verified yet: native x86-64, other distro pairs, non-Debian SSH, live providers or public distribution of the new installer.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none.
- Next safe action: return the archived implementation and wiki evidence to the parent for reconciliation.

## Dynamic knowledge trail

- [Overview](../overview.md): topic-specific stale-fact correction.
- [Development](../conventions/development.md): topic-specific verification guidance.
