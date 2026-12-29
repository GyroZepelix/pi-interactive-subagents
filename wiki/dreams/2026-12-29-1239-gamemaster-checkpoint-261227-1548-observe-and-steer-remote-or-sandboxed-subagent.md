---
schema_version: 1
episode_id: "2026-12-29-1239-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-29T12:39:20+01:00"
summary: "Verified internal SSH bootstrap on a clean Linux target, including concurrent reuse, old lazy reads across updates and reclamation after release."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "03.01"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/03.01

Date: 2026-12-29
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: shipped
In one line: Verified internal SSH bootstrap on a clean Linux target, including concurrent reuse, old lazy reads across updates and reclamation after release.

## Goal

Complete A6 without enabling public remote launch or changing an existing account. Establish that the working tree could load its own child controls on a destination without the extension installed.

## How we approached it

Started from the verified T02 checkpoint. Split header lookup from the larger session module to limit the runtime payload. Exercised the transfer protocol in local fixtures before using an approved, disconnected Linux arm64 container over SSH stdio. An independent target reader stayed alive after the staging clients exited, across a skill change and a second runtime version.

## Key decisions

- **Authority before transfer** - kept application prompts and session material outside the reusable content and checked grant drift before contact.
- **Independent retention proof** - released both staging handles before testing late reads so neither could mask a missing consumer lock.

## What did not work

- **RPC probe** - the first run proved cold transfers but missed its activation event. A local reproduction isolated the output-stream mismatch. The approved corrected probe reused the warm target without resetting it.
- **Detached tmux** - the empty test home triggered interactive shell setup. Both attached and detached checks passed with the explicit fixture shell.

## Current state and where we left off

- Shipped/verified: slice 03.01 passed focused review without findings or retries. Removed the disposable target and test directories.
- Pending: the index points to 03.02; T03 remains open. Public host selection still refuses launch.

## Source of truth

- Work item above, `implementation/03-01-ssh-bootstrap.md`: scope, commands, approvals and A6 evidence. Base commit `e5d5838f46402bd5a598ba3cac6b3ee0a60b51c4`.
- `pi-extension/subagents/ssh-bootstrap.ts`, `ssh-loader.mjs`, `ssh-cache.mjs`: parent transport, target prerequisites, publication and pins.
- `test/ssh-bootstrap.test.ts`, `test/integration/ssh-bootstrap.ts` and `test/integration/fixtures/ssh-check.mjs`: simulations and controlled proof.

## Verification

- Done: 354 unit, 3 simulated bootstrap, 4 Pi control, 2 human control, 4 MCP, 17 attached and 5 detached tmux tests passed. Package allowlist contained 35 files. Syntax, whitespace and spec checks passed.
- Done: two controlled runs and 12 SSH calls on Linux arm64 with Node 24.23.0, Pi 1.1.0 and tmux 3.3a. Missing PowerShell failed before staging. Cold concurrent transfers were 15 and 0, warm 0 and 0, then one changed skill file. Offline Pi loaded both controls and skills. Old reads survived; only current trees remained after release and reuse. No synthetic marker in staged files or inspected output.
- Not verified yet: other Pi versions or distributions, remote session lifecycle, connection recovery and inference.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none for this slice.
- Next safe action: stop for a user-controlled Git checkpoint before a fresh implementation invocation.

## Dynamic knowledge trail

- `wiki/architecture/data-ownership.md`: topic-specific dynamic knowledge.
- `wiki/conventions/development.md`: topic-specific dynamic knowledge and convention.
