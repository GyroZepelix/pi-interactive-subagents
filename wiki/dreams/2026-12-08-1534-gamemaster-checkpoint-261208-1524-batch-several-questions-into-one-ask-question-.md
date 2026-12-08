---
schema_version: 1
episode_id: "2026-12-08-1534-gamemaster-checkpoint-261208-1524-batch-several-questions-into-one-ask-question-"
timestamp: "2026-12-08T15:34:31+01:00"
summary: "Rewrote ask_question guidance and its concurrent-call rejection so children batch open questions into one numbered call; verified, reviewed, and archived."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261208-1524-batch-several-questions-into-one-ask-question-call"
current: "direct"
topics: ["ask_question"]
---

# Gamemaster checkpoint: 261208-1524-batch-several-questions-into-one-ask-question-call/direct

Date: 2026-12-08
Work item: 261208-1524-batch-several-questions-into-one-ask-question-call
Status: shipped
In one line: Rewrote ask_question guidance and its concurrent-call rejection so children batch open questions into one numbered call; verified, reviewed, and archived.

## Goal

Children were firing parallel `ask_question` calls that the single-pending guard rejected. The goal was to have a child send all open questions in one numbered call (Q1, Q2, ...) and to make the rejection tell it to combine them, without changing the guard or protocol.

## How we approached it

A Twin ran Implement in direct mode at low assurance from `HEAD` `c0a23e0`. It rewrote the `ask_question` description, prompt snippet, guidelines, and question parameter text in `subagent-runtime-control.ts`, and replaced the guard message with `only one ask_question can be pending; combine your questions into one call`. It also updated the README tool row, added a guidance-assertion unit test, and updated the existing rejection-test regex. One independent completion review passed. Gamemaster approved terminal archival, and the helper archived the item.

## Key decisions

- **Guidance-only change** - kept the single-pending guard (archived decision R001-D03) because batching happens inside one call; rejected structured multi-question parameters as out of scope.
- **Rejection wording** - used the handoff S2 message so a child that still makes parallel calls is told how to recover.

## What did not work

- **First `npm test` run inside the Twin** - 8 unrelated tests failed because the Twin inherited its own `PI_SUBAGENT_*` variables. The same 8 failed in a baseline `HEAD` export. With every `PI_SUBAGENT_*` variable unset, all 338 tests passed. This was already documented guidance, and the Twin should have read it before running the suite.

## Current state and where we left off

- Shipped/verified: source, test, and README changes are in the working tree, uncommitted and unstaged. The item is archived at `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/` with status completed.
- Pending: a user-controlled Git checkpoint. Backlog candidates: none.

## Source of truth

- `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/plan.md`: requirements R1-R3 and decisions D1-D4.
- `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/verification.md`: checks, requirement coverage, and review verdict.
- `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/outcome.md`: delivered scope and residual risk.
- `pi-extension/subagents/subagent-runtime-control.ts`: guidance text and guard message.

## Verification

- Done: `npm test` passed 338/338 with the child env unset. The `rg` check for leftover phrases returned no hits. The completion review returned PASS with 0 retries. The archive preflight and the archive both succeeded.
- Not verified yet: no live model lifecycle test, so real batching depends on models following the guidance.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none.
- Next safe action: review the uncommitted diff and create a Git checkpoint.

## Dynamic knowledge trail

- `wiki/architecture/messaging-and-resume.md`: topic-specific dynamic knowledge (MERGE).
