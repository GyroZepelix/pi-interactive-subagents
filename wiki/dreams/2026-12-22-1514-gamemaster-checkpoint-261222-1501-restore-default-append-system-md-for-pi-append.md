---
schema_version: 1
episode_id: "2026-12-22-1514-gamemaster-checkpoint-261222-1501-restore-default-append-system-md-for-pi-append"
timestamp: "2026-12-22T15:14:35+01:00"
summary: "Restored APPEND_SYSTEM.md ahead of Pi append-mode roles and verified trusted selection, per-target opt-out and saved replay."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents"
current: "direct"
---

# Gamemaster checkpoint: 261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/direct

Date: 2026-12-22
Work item: 261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents
Status: shipped
In one line: Restored APPEND_SYSTEM.md ahead of Pi append-mode roles and verified trusted selection, per-target opt-out and saved replay.

## Goal

Recover the default instructions lost when Pi received the profile body, without changing task routing or letting a child inherit the wrong project's trust.

## How we approached it

Compared the explicit role argument with Pi's loader in the development and installed versions. Traced flat and model-chain preparation to the same snapshot builder and found a common command builder on both launch and native resume. Added a narrow optional snapshot field rather than a new format, then exercised the resulting arguments through Pi's loader with disposable projects and agent directories. Updated the packaged references and checked the tool caveats against the runtime control.

## Key decisions

- **Child context** - resolved permissions during preparation, including each Pi chain target, because runtime overrides can change both the project and Pi agent directory.
- **Replay** - kept captured text rather than a mutable source path. This preserves the original instructions across edits and trust withdrawal, with a new spawn required to refresh them.

## What did not work

- **Role-only append** - the previous command kept Pi's base prompt but suppressed automatic default discovery. Passing an unchecked candidate path was not a safe alternative because the loader also accepts text.

## Current state and where we left off

- Shipped/verified: direct work completed and archived after approval. No implementation blockers or follow-up candidates.
- Pending: changes remain local and unstaged. The unrelated pre-existing backlog edit was preserved.

## Source of truth

- [Archived plan](../../spec/archive/261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/plan.md), [verification](../../spec/archive/261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/verification.md) and [outcome](../../spec/archive/261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/outcome.md): scope, checks and disposition.
- `pi-extension/subagents/agents.ts`, `index.ts` and `session.ts`: profile parsing, preparation, command construction and snapshot validation.
- `test/test.ts`: APPEND_SYSTEM fixtures, file-read spy, native winner replay and strict snapshot coverage.

## Verification

- Done: 35 focused and 344 full unit tests passed. Package dry run contained the 23 expected entries. Independent contract-quality review passed without retries. Markdown, whitespace, archive and operational checks passed.
- Not verified yet: live model or tmux execution and provider cache behavior were outside the model-free checks.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none.
- Next safe action: return the checkpoint to Gamemaster for reconciliation before any user-approved Git action.

## Dynamic knowledge trail

- [Runtime safety](../conventions/runtime-safety.md): topic-specific dynamic knowledge.
