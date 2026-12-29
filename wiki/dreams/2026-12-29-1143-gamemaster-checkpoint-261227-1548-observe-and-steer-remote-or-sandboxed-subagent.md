---
schema_version: 1
episode_id: "2026-12-29-1143-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-29T11:43:05+01:00"
summary: "Verified alternate Pi catalogs, nested authority and portable launch preflight, closing T02 with real offline socket, terminal and RPC evidence."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "02.03"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/02.03

Date: 2026-12-29
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: shipped
In one line: Verified alternate Pi catalogs, nested authority and portable launch preflight, closing T02 with real offline socket, terminal and RPC evidence.

## Goal

Resolve an authorized role independently of its execution directory before any data can cross a machine boundary. Keep ordinary local calls working without activating unfinished targets.

## How we approached it

We started from 9a484e7 and checked the T02 boundary against 4c8dd80. The implementation shared catalog selection across listing and launch, then exercised saved grant checks and portable material against isolated projects. The RPC fixture launched a same-named role from another trusted project while the terminal fixture kept the global role. A separate child registration probe exercised a changed working directory, revoked grant and modified sidecar.

## Key decisions

- **Separate preparation from execution** - tested authorized material through the production resolver rather than starting an SSH connection or guest.
- **Preserve replay boundaries** - used a scoped loadout variant so existing replay records did not acquire new powers.

## What did not work

- **Package check** - the first ad hoc allowlist omitted three tracked Claude plugin files. Including those existing assets gave a clean 31-file result.
- **Review coverage** - read-only reviewers lacked shell access. A bounded second pass for each gate used exact diff chunks including untracked files, checked byte-for-byte before recording progress.

## Current state and where we left off

- Shipped/verified: slice 02.03 and segment T02 passed. The plan task and slice are checked; the index points at 03.01.
- Pending: the user-controlled Git checkpoint. No later implementation started.

## Source of truth

- Work item 261227-1548-observe-and-steer-remote-or-sandboxed-subagents, packet `implementation/02-03-portable-launch.md`: checks, review boundary and handoff.
- `pi-extension/subagents/authority.ts`, `destinations.ts`, `portable.ts`, `agents.ts`, `session.ts` and `index.ts`: working-tree implementation.
- `test/test.ts` and `test/integration/human-control.test.ts`: role, preflight and offline client evidence.

## Verification

- Done: 354 unit tests, 4 socket checks, 2 offline client cases, 4 MCP cases, 17 attached and 5 detached tmux cases passed. Package, syntax, docs, spec and whitespace checks passed. Focused, Standards and Spec reviews passed with no findings.
- Not verified yet: live inference, older Pi versions, SSH and guest execution were outside this checkpoint.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none for this slice.
- Next safe action: checkpoint the reviewed changes separately from the protected backlog before starting a fresh implementation session.

## Dynamic knowledge trail

- `wiki/map.md`: Topic-specific dynamic knowledge.
- `wiki/architecture/spawn-and-completion.md`: Topic-specific dynamic knowledge.
- `wiki/conventions/agent-profiles.md`: Topic-specific dynamic knowledge.
- `wiki/architecture/data-ownership.md`: Topic-specific dynamic knowledge.
- `wiki/architecture/invariants.md`: Topic-specific dynamic knowledge.
- `wiki/conventions/runtime-safety.md`: Topic-specific dynamic knowledge.
