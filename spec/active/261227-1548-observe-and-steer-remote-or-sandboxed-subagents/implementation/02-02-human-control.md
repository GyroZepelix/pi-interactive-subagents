# Slice 02.02: Expose terminal and RPC observation and control

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T02 - Establish shared Pi control and destination rules`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

Terminal and headless clients each observe work before completion, steer and answer directly. RPC v1 local status and result consumers still work. No stale delivery, foreign file access or transcript injection into the parent's model context.

## Why this slice exists now

Delivery, draft preservation and lost acknowledgments must work before exposing controls to clients.

## Relevant context

- D2/D7: keep the actual Pi TUI. Expose activity, transcript inspection,
  steering and answering through a versioned client interface usable
  without an LLM or an attached pane. Anchor actions to authorized live
  children. Provide bounded reads that tolerate partial transcript writes.
- Retain the RPC v1 status key, existing TUI widget and result notification
  behavior. Keep inspection events distinct from ordinary model context.
  Leave room for nonlocal child references without giving clients raw
  filesystem or shell authority.

On conflict or uncertainty read the [plan](../plan.md): R2, Control and recovery and T02, Acceptance criteria A4 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No A.Y.A. or Blacksmith edits. No new terminal emulator, screen-scraped
transcript authority or implicit widening of client access. Keep the
existing status protocol compatible; do not claim a path exists locally
unless the host can use it.

## Expected source and test areas

`pi-extension/subagents/index.ts` RPC status and tool/command registration,
`session.ts` transcript handling, control modules, `test/test.ts` RPC mocks,
`test/integration/` client fixtures and host-facing documentation.

## Acceptance and checks

- Acceptance: satisfy A4 above.
- Check: run the index common checks and the following evidence checks.
- Run tmux checks and exercise an actual non-model RPC client alongside
  a terminal scenario. Verify transcript updates before completion, exact
  answer acknowledgment, no transcript-only model turn, correct idle
  clearing, stale identity denial and one result. Preserve v1 fixture reads.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 02.03. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
