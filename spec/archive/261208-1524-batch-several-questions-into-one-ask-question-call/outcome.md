# Outcome: Batch several questions into one ask_question call

Work item: `261208-1524-batch-several-questions-into-one-ask-question-call`
Disposition: completed
Date: 2026-12-08

## Delivered scope

- `pi-extension/subagents/subagent-runtime-control.ts`: the `ask_question` description, `promptSnippet`, `promptGuidelines`, and `question` parameter description now tell the child that only one call can be pending, to put every open question into one call numbered Q1, Q2, ..., and to make a later call only for a question that depends on an earlier answer. The "exactly one question" and "separate calls" guidance is removed and the existing "when to ask" guidelines are kept (R1, D1).
- The single-pending guard is unchanged. Its rejection message is now `only one ask_question can be pending; combine your questions into one call` (R2, D2, D3).
- `README.md` tool table: `ask_question` is described as asking the parent its open questions in one call and waiting for its reply (R3, D4).
- `test/test.ts`: a new guidance assertion test, plus an updated regex in "rejects a second question while one is pending".

## Deviations from plan

None.

## Verification summary

- `npm test` passed 338/338 with the inherited `PI_SUBAGENT_*` env unset. With that env inherited from the implementer's child process, the same 8 unrelated tests fail, and they also fail at baseline `HEAD`.
- The Verification plan `rg` check found no leftover guidance phrases.
- The independent completion review returned PASS with 0 retries. Details are in `verification.md`.

## Retained, reverted, or transferred work

All work is retained. Nothing was reverted or transferred.

## Residual risks

- There was no live model lifecycle test (out of scope). Real batching depends on models following the new guidance.

## Follow-up work items

Backlog candidates (not added): none

## Source references

- `plan.md`, `verification.md`
- `pi-extension/subagents/subagent-runtime-control.ts`, `test/test.ts`, `README.md`

## Wiki updates

None. The stale-status sweep found 0 hits, and no wiki text describes the old guidance.
