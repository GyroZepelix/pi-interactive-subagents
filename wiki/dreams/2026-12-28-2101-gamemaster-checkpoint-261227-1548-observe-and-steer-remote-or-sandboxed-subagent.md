---
schema_version: 1
episode_id: "2026-12-28-2101-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-28T21:01:03+01:00"
summary: "Slice 01.01 extracted local Pi control and launch operations with matching unit, real tmux and MCP baselines; the guest proof remains pending."
kind: "gamemaster-checkpoint"
status: "partial"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "01.01"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/01.01

Date: 2026-12-28
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: partial
In one line: Slice 01.01 extracted local Pi control and launch operations with matching unit, real tmux and MCP baselines; the guest proof remains pending.

## Goal

Establish a local behavior baseline and separate transport and artifact handling from parent decisions before changing how Pi children run.

## How we approached it

We looked for gaps in existing question, settlement, orphan, name, cap and RPC fixtures. A new registered-tool test held the watcher at a controlled capture, observed registration before completion, then exercised a split continuation after changing the source profile. A second test removed a pane before the parent registered its question and checked that a different acknowledgment survived. We ran the complete local checks first, then moved the operations and repeated the same checks.

## Key decisions

- **Behavior first** - preserved preflight and result delivery rather than introducing a new transport or supporting a new destination.
- **Evidence boundary** - used disposable home and tmux socket directories, an attached PTY and working-tree extension paths. The locked install was approved without lifecycle scripts.

## What did not work

- The initial tag assertion compared a temporary alias with a canonical path. Resolving the expected fixture path fixed it.
- Shutting down the shared extension instance aborted a later watcher test. Using the existing fresh-instance harness restored isolation before production changes.

## Current state and where we left off

- Verified: local A1 parity and independent focused review passed without retries. The implementation and evidence are in the working tree, not committed.
- Pending: T01 remains open. The next packet is 01.02; no guest proof has started.

## Source of truth

- Starting commit `439843f47b6671059ca971a16a015a0707558964` and work item `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`, `implementation/01-01-local-parity.md`: baseline, commands, reviewed blobs and scoped outcome.
- `pi-extension/subagents/index.ts`, `pi-extension/subagents/local-control.ts`, `pi-extension/subagents/local-launch.ts` and `test/test.ts`: implementation and parity fixtures.

## Verification

- Done: before and after, 346 unit cases, 17 attached tmux cases including 5 detached, 5 headless cases and 4 MCP cases passed. Working-tree Pi SDK RPC loading, syntax, package allowlist, whitespace and spec checks passed.
- Not verified: live provider or external CLI lifecycle, remote execution and guest isolation.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: no parity blocker. The next proof has separate approval gates.
- Next safe action: review the user-controlled Git checkpoint before a separate invocation of 01.02.

## Dynamic knowledge trail

- `wiki/map.md`: topic-specific module ownership.
- `wiki/architecture/messaging-and-resume.md`: topic-specific continuation result scope.
