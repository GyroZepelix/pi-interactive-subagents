# Verification: Batch several questions into one ask_question call

Work item: `261208-1524-batch-several-questions-into-one-ask-question-call`
Date: 2026-12-08

## Environment

- Mode: direct. Assurance: low (inherited from `plan.md`).
- Starting `HEAD`: `c0a23e0`. Pre-existing uncommitted paths were workflow-owned only (`spec/index.md` active row, this untracked item directory).
- Changed paths: `pi-extension/subagents/subagent-runtime-control.ts`, `test/test.ts`, `README.md`.
- The implementer ran as a Pi subagent child, so `PI_SUBAGENT_*` variables were inherited by the test process.

## Commands and checks

| Check | Result | Evidence |
| --- | --- | --- |
| `npm test` with inherited `PI_SUBAGENT_*` unset | pass: 338 tests, 338 pass, 0 fail | local run, includes the new guidance test and the updated rejection test |
| `npm test` with inherited `PI_SUBAGENT_*` (after change) | 338 tests, 8 fail | the 8 failures (discovery, command, registration, maxConcurrent cap) are environment leaks from the child process env |
| `npm test` at baseline `HEAD` export with inherited `PI_SUBAGENT_*` | 337 tests, 8 fail (same 8) | confirms the failures pre-exist and are unrelated to this change |
| `rg -n "exactly one question\|separate ask_question\|separate calls\|single freeform" pi-extension README.md docs` | no hits (exit 1) | Verification plan check |

## Requirement coverage

| Requirement | Evidence | Status |
| --- | --- | --- |
| R1 guidance: one numbered call (Q1, Q2, ...), one pending call, later call only for dependent questions; no "exactly one"/"separate calls" text | `description`, `promptSnippet`, `promptGuidelines`, and `question` description rewritten; test "guides the child to combine open questions into one numbered call"; `rg` check | met |
| R2 rejection message `only one ask_question can be pending; combine your questions into one call` | guard message replaced, guard unchanged; test "rejects a second question while one is pending" matches the new message and the first call still completes | met |
| R3 README tool table | `README.md` row now reads "asking the parent its open questions in one call and waiting for its reply" | met |

## Review findings

- Completion review (independent, read-only, low-assurance gate): PASS, no blocking or non-blocking findings, 0 retries.

## Failures and skipped checks

- None for the change. The 8 env-dependent failures occur only when the test process inherits a live child's `PI_SUBAGENT_*` variables and are identical at baseline.

## Unverified areas

- No live model lifecycle test (out of scope per plan); actual child batching behavior depends on the model following the new guidance.
