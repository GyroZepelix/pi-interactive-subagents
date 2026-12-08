# Plan: Batch several questions into one ask_question call

Work item: `261208-1524-batch-several-questions-into-one-ask-question-call`
Status: Planned
Created: 2026-12-08
Updated: 2026-12-08

Assurance: low - prompt text and one error string in a single module, fully reversible, no protocol, state, or guard change, and an existing unit-test seam covers it.

## Goal

A Pi child with several questions open at the same point sends them to the parent in one `ask_question` call (numbered Q1, Q2, ...) instead of trickling them one round trip at a time. A child that still makes parallel calls is told by the rejection to combine its questions into one call.

## Context

- Fact: `ask_question` guidance in `pi-extension/subagents/subagent-runtime-control.ts` currently says "Ask exactly one question per call; make separate calls for unrelated questions" (description, line 396), "one clarifying ... question" (`promptSnippet`, line 398), "Ask exactly one question per tool call." and "make separate ask_question calls instead of bundling them" (`promptGuidelines`, lines 400-401), and "The single freeform question..." (`question` parameter description, line 410).
- Fact: the guard at lines 421-422 keeps one pending question per child and throws `ask_question already has a pending question in this child process`. `test/test.ts` "rejects a second question while one is pending" (line 6738) matches `/already has a pending question/`. Archived decision R001-D03 (`spec/archive/260916-2339-stop-child-generation-after-ask-question/refinements/R001.md`) chose the guard; its revisit trigger (multiple simultaneous questions as an explicit requirement) is not met, because batching happens inside one call.
- Fact: children follow the current guidance by firing parallel calls that the guard rejects (sessions `3f708a29`, `17fc9d22`, `d285b491` in sdlc-research and `e1c7f3de` in photo-post-clasifier under `~/.pi/agent/sessions/`).
- `README.md:230` describes the tool as "asking the parent one question and waiting for its reply".
- Handoff intake: this plan's Context table below. `handoff.md` is unverified source material and does not override this plan.

| Line | Kind | Check | User verdict |
| --- | --- | --- | --- |
| S1 | Suggestion | - | adopted as D1 (designed from source; wording is the implementer's) |
| S2 | Suggestion | - | adopted as D2 |
| S3 | Suggestion | - | adopted as D3 |
| Q1 | Open question | - | resolved: README wording updates (D4) |

All requirements (R1, R2) are in scope; all claims (C1-C3) verified.

## Requirements

- R1: The `ask_question` description, `promptSnippet`, `promptGuidelines`, and `question` parameter description lead a child to put every question open at the same point into one call, numbered (Q1, Q2, ...), state that only one call can be pending, and say to make a later call only when a question depends on an earlier answer. No remaining text tells the child to ask exactly one question per call or to make separate calls.
- R2: A second call while one is pending is rejected with the message `only one ask_question can be pending; combine your questions into one call` (handoff S2 wording; minor punctuation is acceptable).
- R3: `README.md:230` tool-table wording reflects that the child asks the parent its open questions in one call and waits for the reply.

## Out of scope

- Changing the single-pending guard, the `question` parameter shape (still one string), the envelope, acknowledgment, or parent delivery path.
- Structured multi-question parameters or parent-side batching.
- Live model lifecycle test.
- Updating the source repository's handoff pointer line in library-of-alexandria.

## Design

| ID | Decision | Rationale |
| --- | --- | --- |
| D1 | Rewrite guidance text only, in place, keeping the existing "when to ask" guidelines. | The behavior problem comes from the guidance; the tool already accepts free-form text that can hold several numbered questions. |
| D2 | Replace the rejection text with the handoff S2 wording and update the test regex to match it. | User choice. |
| D3 | Keep the one-pending guard unchanged. | R001-D03 still holds; batching does not create concurrent questions. |
| D4 | Update `README.md:230` wording. | User choice; keeps docs aligned with the guidance. |

## Work breakdown

- [x] T01: Rewrite `ask_question` guidance and rejection message, update README and tests.
  - Expected areas: `pi-extension/subagents/subagent-runtime-control.ts` (tool registration around lines 388-424), `test/test.ts` (test at line 6738), `README.md:230`.
  - Tests: in the existing rejection test, change the regex to the new message (for example `/combine your questions into one call/`). Add one assertion (same test or a small sibling using `setupCapturingExtension`) that the registered tool's `description` and `promptGuidelines` mention combining questions into one call and no longer contain "separate" calls or "exactly one question".

## Acceptance criteria

- No `ask_question` guidance string instructs one question per call or separate calls; the guidance instructs one numbered call for all concurrent questions and dependent follow-ups only.
- A second concurrent call rejects with the R2 message; the first call still completes normally.
- README tool table wording matches R3.
- `npm test` passes.

## Verification plan

- `npm test`
- `rg -n "exactly one question|separate ask_question|separate calls|single freeform" pi-extension README.md docs` returns no `ask_question` guidance hits.

## Progress

- [x] Planning complete and confirmed.
- [x] Implementation complete (T01).
- [x] Verification passed; see `verification.md`.

## Execution handoff

Use PI Agent in a fresh session with this prompt:

```text
Read spec/active/261208-1524-batch-several-questions-into-one-ask-question-call/plan.md and item.yaml completely, plus AGENTS.md.
Implement T01 as the smallest coherent change, preserving Requirements, Out of scope, and the Design decisions. Apply assurance low.
Run the Verification plan before reporting completion, and record only verified evidence, failures, and skipped checks.
Stop and ask before dependencies, destructive operations, external writes, commits, pushes, or scope expansion.
```
