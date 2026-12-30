---
schema_version: 1
episode_id: "2026-12-30-2023-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-30T20:23:10+01:00"
summary: "Slice 04.01 passed private workspace snapshot, adoption, conflict, export and inactive removal checks without enabling guest launch."
kind: "gamemaster-checkpoint"
status: "partial"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "04.01"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.01

Date: 2026-12-30
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: partial
In one line: Slice 04.01 passed private workspace snapshot, adoption, conflict, export and inactive removal checks without enabling guest launch.

## Goal

Prove that a main Pi session can manage project copies independently of the original checkout and safely retain, transfer or explicitly discard unexported files.

## How we approached it

We started from the verified T03 checkpoint and isolated the filesystem lifecycle from guest execution. A synthetic Git fixture separated the committed file, dirty launch input, worker edit and later host edit. A second controller reopened the retained copy and exported a patch that applied cleanly to the launch baseline. The test also kept a previously exported screenshot after deleting the workspace. Separate fixtures held the store lock, changed trust and ownership during confirmation, and substituted unsafe paths.

## Key decisions

- **Filesystem boundary** - The user approved a workspace-only isolated Python standard-library helper and existing Git, without installation. Descriptor-relative traversal and locking avoided relying on path checks alone.
- **Evidence boundary** - Real store operations and a working-tree Pi SDK smoke test were in scope. Lifecycle hooks stood in for the guest; no VM or live inference was needed for A9.

## What did not work

- **Git pattern fixture** - Negating a child of an excluded directory did not select the expected set. Matching the directory contents instead tested ordered exclusions.
- **HOME isolation fixture** - Replacing the JavaScript environment object did not redirect native home lookup. Updating and restoring individual keys corrected the guard test.

## Current state and where we left off

- Verified: 04.01 and A9 passed. The independent focused review passed without retries. Temporary test data was removed.
- Pending: T04 remains open. The next packet is 04.02. Guest launch was deliberately left unavailable.

## Source of truth

- Work item `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`, `plan.md` R6 and `implementation/04-01-workspace-lifecycle.md`: scope and recorded evidence.
- `pi-extension/subagents/workspace.ts`, `pi-extension/subagents/workspace.py` and `pi-extension/subagents/index.ts`: management surface and filesystem operations.
- `test/workspace.test.ts`, `test/test.ts` and `README.md`: fixtures, registration guards and usage.

## Verification

- Done: workspace 6/6, unit 357/357, MCP 4/4, disposable attached tmux 17/17 and detached 5/5. An offline SDK session created and removed scratch through the registered tool. Package inspection found both helper files among 42 allowed paths. Diff and spec checks passed.
- Not verified yet: live guest confinement and shutdown. Review noted that an interrupted replacement can leave staging data which blocks removal, and that direct JavaScript calls with extraneous undefined keys are rejected.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: no blocker for this checkpoint.
- Next safe action: preserve the user-controlled checkpoint before opening a fresh implementation session for 04.02.

## Dynamic knowledge trail

- `wiki/overview.md`: topic-specific stale-fact correction.
- `wiki/map.md`, `wiki/architecture/data-ownership.md`, `wiki/conventions/development.md`: topic-specific guidance.
