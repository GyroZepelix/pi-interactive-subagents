---
schema_version: 1
episode_id: "2026-12-29-1104-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-29T11:04:29+01:00"
summary: "Completed local Pi socket control and A3, including draft preservation, competing answers, lost receipts and safe parent replacement."
kind: "gamemaster-checkpoint"
status: "partial"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "02.01"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/02.01

Date: 2026-12-29
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: partial
In one line: Completed local Pi socket control and A3, including draft preservation, competing answers, lost receipts and safe parent replacement.

## Goal

Separate machine steering from the tmux editor without changing how people attach to Pi or how the parent receives the final result.

## How we approached it

Started from the verified T01 checkpoint at `4c8dd80`. Traced fresh and resumed launches, protected questions, watcher shutdown and lookup after a parent exit. Split endpoint ownership from message framing and exercised both with real Unix streams. A disposable tmux server ran the working-tree Pi CLI twice with an extension that intercepted all input before inference and reported the live editor draft.

## Key decisions

- **Session continuity** - Kept the registry and saved grants intact. The parent confirmed a temporary exclusive claim rather than a new run database, including when a new controller cannot see the previous tmux server.
- **No delivery downgrade** - Restricted terminal compatibility to positively identified older launches. A failed socket is not evidence that the worker needs terminal paste or another process.
- **Receipt meaning** - Distinguished API submission from a tool accepting a matching answer and from successful generation. The cancellation fixture dropped the receipt after dispatch and verified the command did not run twice.

## What did not work

- **CLI setup** - Pi relocated a synthetic session placed at the top of the test agent directory. The replacement session had a different identity. Separating fixture paths restored the intended session.
- **Offline unit run** - The package-resolution callback assertion failed with the offline flag on both the working tree and the starting commit. The first comparison needed the tracked example configuration restored in the disposable baseline. Clean unit runs passed while the actual CLI stayed offline.
- **Review coverage** - The first focused review passed but missed the packet text. A targeted follow-up read it and confirmed PASS on the unchanged diff.

## Current state and where we left off

- Verified: slice 02.01 complete in the working tree. T02 is still open; the implementation pointer advanced to 02.02 only.
- Pending: a user-controlled Git checkpoint. No commit, staging, backlog change or later implementation was part of this checkpoint.

## Source of truth

- Work item `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`: `plan.md` R2 and A3, `implementation/02-01-pi-sockets.md` for evidence, `implementation/index.md` for progress.
- `pi-extension/subagents/pi-control-binding.ts`, `pi-control.ts`, `local-control.ts`, `local-launch.ts`, `subagent-runtime-control.ts`, `tmux.ts` and `index.ts`: implementation and integration.
- `test/integration/pi-control.test.ts` and `test/test.ts`: socket and compatibility cases.

## Verification

- Done: 347 unit tests, four socket tests, 17 attached and five detached tmux tests, four MCP tests. Additional checks covered missing and mismatched receipts, strict legacy loadout replay and chain exclusion. TypeScript syntax, package dry run, diff and spec checks passed. Independent focused review passed with one coverage retry.
- Not verified: provider generation, later terminal and RPC controls, remote or sandbox execution. No inference was required for this slice.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none for 02.01.
- Next safe action: checkpoint the reviewed slice before a fresh 02.02 invocation.

## Dynamic knowledge trail

- `wiki/map.md`, `wiki/architecture.md`, `wiki/overview.md`: topic-specific corrections.
- `wiki/architecture/messaging-and-resume.md`, `wiki/architecture/spawn-and-completion.md`, `wiki/conventions/runtime-safety.md`: topic-specific corrections.
- `wiki/conventions/development.md`: topic-specific correction and verification guidance.
