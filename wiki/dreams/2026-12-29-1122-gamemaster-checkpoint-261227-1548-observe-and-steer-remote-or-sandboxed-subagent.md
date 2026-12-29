---
schema_version: 1
episode_id: "2026-12-29-1122-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-29T11:22:12+01:00"
summary: "Verified direct human observation, steering and question answers for regular Pi children from both terminal and RPC clients without a parent model turn."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "02.02"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/02.02

Date: 2026-12-29
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: shipped
In one line: Verified direct human observation, steering and question answers for regular Pi children from both terminal and RPC clients without a parent model turn.

## Goal

Complete slice 02.02 and prove A4 on real local clients while preserving the original status, question and result workflows.

## How we approached it

We traced Pi's extension command dispatch and the socket cutover at the prior checkpoint. We added a parent command and a registration-free parser and reader, then exercised both clients against real local launches in isolated tmux. A fixture produced progress before completion, invoked the child question tool and recorded the two intended orchestration wake-ups without allowing inference. A separate RPC probe loaded the extension without the wrapper.

## Key decisions

- **Separate reply channel** - kept the existing v1 records stable rather than repurposing them for transcript content.
- **Shared answer reservation** - used the same live submission path as the existing parent tool rather than racing an independent answer handler.
- **Bounded reads** - tested file replacement and incomplete multibyte records instead of treating a displayed pathname or screen capture as authority.

## What did not work

- **Terminal attachment** - macOS script rejected socket-backed stdin. Python PTY attachment worked; the fixture also needed bounded cleanup retries for a compile cache.
- **Mock shutdown** - the first new command test affected an existing notification test. A fresh module fixed that leak, but the process-wide watcher signal still needed restoration for the later pane-close check.

## Current state and where we left off

- Shipped/verified: 02.02 passed focused review with no findings or retries. The implementation and evidence remain in the working tree.
- Pending: T02 is open. The next packet is 02.03, not started.

## Source of truth

- Work item 261227-1548-observe-and-steer-remote-or-sandboxed-subagents, `plan.md` R2 and A4, `implementation/02-02-human-control.md` and `implementation/index.md`: scope, check evidence and progress.
- `README.md`, `pi-extension/subagents/index.ts`, `pi-extension/subagents/human-control.ts` and `pi-extension/subagents/pi-control-binding.ts`: reviewed command and access boundary.
- `test/test.ts`, `test/integration/human-control.test.ts` and `test/integration/fixtures/human-client.ts`: negative, race and client evidence.

## Verification

- Done: 349 unit tests, both client scenarios, four socket tests, four MCP tests, 17 attached and five detached tmux tests, syntax, package, spec and whitespace checks passed. Both clients observed two progress updates, one matching answer and one final result. Direct RPC malformed, stale and list requests produced no model start, message or queued work.
- Not verified yet: live inference and older Pi versions. CLI checks used Pi 1.1.0.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: no slice blocker.
- Next safe action: have the supervising parent reconcile the checkpoint before any later packet.

## Dynamic knowledge trail

- `wiki/map.md`: topic-specific dynamic knowledge.
- `wiki/architecture/integrations-and-tradeoffs.md`: topic-specific dynamic knowledge.
- `wiki/architecture/data-ownership.md`: topic-specific dynamic knowledge.
- `wiki/conventions/development.md`: topic-specific dynamic knowledge.
