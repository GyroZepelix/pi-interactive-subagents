# Dream learnings: 261208-1524-batch-several-questions-into-one-ask-question-call

Work item: `261208-1524-batch-several-questions-into-one-ask-question-call`

> Historical snapshot: this ledger records what Dream retained at each Gamemaster checkpoint. Current source, plans, verification, outcomes, and current dynamic destinations remain authoritative.

<!-- dream-checkpoints:start -->

## Gamemaster checkpoint: 261208-1524-batch-several-questions-into-one-ask-question-call/direct

Date: 2026-12-08
Dream log: [2026-12-08-1534-gamemaster-checkpoint-261208-1524-batch-several-questions-into-one-ask-question-.md](../2026-12-08-1534-gamemaster-checkpoint-261208-1524-batch-several-questions-into-one-ask-question-.md)
Outcome: retained learning

### ask_question single-pending guard and one-call batching guidance

- **Exact written text:**

````markdown
- `ask_question` keeps its tool promise pending after atomically writing a strict versioned `.ask` request with a unique ID. The watcher registers that ID and notifies the parent. A protected first-loaded input handler contains malformed, stale, or mismatched private envelopes; for the exact envelope it writes an ID-only acknowledgment, returns `handled` so no duplicate user message is queued, and resolves the tool with the answer. Pi can request the model again only after that tool result, continuing the same run. Each child allows only one pending question: the tool guidance tells the child to combine every open question into one call numbered Q1, Q2, ... and to make a later call only for a question that depends on an earlier answer, and a concurrent second call is rejected with a message to combine the questions into one call. Batching therefore stays inside one call and does not weaken the single-pending guard (`pi-extension/subagents/question-protocol.ts`, `pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/index.ts`, `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/plan.md`).
````

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `MERGE`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:6` "Timeout is explicitly unconfirmed, retains the one-answer guard" - mentions the guard only for answer timeout. Nothing stated that a child allows only one pending question, how the guidance steers batching, or what the rejection says.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Source and unit tests in this session prove the guidance text and the rejection message, and the archived plan keeps the guard unchanged under R001-D03.
- **Expected future benefit:** Future editors of `ask_question` guidance or the guard will keep batching inside one call and will not loosen the single-pending guard or reintroduce one-question-per-call wording.
- **Why this tier:** It is a stable contract of the `ask_question` protocol, so it belongs as one clause on the existing protocol bullet rather than as an observation or only in the episode.
