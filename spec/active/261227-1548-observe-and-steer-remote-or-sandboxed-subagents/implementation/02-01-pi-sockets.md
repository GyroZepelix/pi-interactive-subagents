# Slice 02.01: Control regular Pi children through private sockets

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T02 - Establish shared Pi control and destination rules`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

An independent steer preserves the editor draft. Only the matching question answer can win; duplicates, stale messages and acknowledgment loss cannot cause replay. Regular local Pi uses sockets for new and resumed children. Prior sessions remain safe.

## Why this slice exists now

No production routing should depend on an unproven guest. Stop if the selected runtime cannot enforce the boundary.

## Relevant context

- D7/D11: separate machine commands from tmux editor input. Use a short
  private per-run Unix socket with validated identity, bounded messages
  and cleanup on settlement or shutdown. Keep human terminal attachment.
- Cover regular local Pi fresh launch, active steering, exact question
  acceptance, resume and restart lookup. Preserve question waiting and
  settlement guards, result authority and status truthfulness.
  Distinguish an accepted message from a completed generation.

On conflict or uncertainty read the [plan](../plan.md): R2, Control and recovery and T02, Acceptance criteria A3 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No public network listener, SSH inference or new run journal. Do not
route Claude, AGY or autonomous chain attempts through the new transport.
Never send unsupported commands to an old child or start a second writer.
Do not let user text become a shell command or consume the editor draft.

## Expected source and test areas

`pi-extension/subagents/`: `index.ts`, extracted control seam, runtime
control, question protocol, session, tmux and new socket contracts;
`test/test.ts` steering, settlement and orphan fixtures, integration tests.

## Acceptance and checks

- Acceptance: satisfy A3 above.
- Check: run the index common checks and the following evidence checks.
- Run tmux checks and real socket tests. Leave a draft, steer, race
  answers for one question and lose a receipt. Check malformed, stale,
  oversized and wrong-run input; no duplicate resolution. Verify permissions
  and fallback when XDG_RUNTIME_DIR is unset. Kill a test child, replace
  the parent and confirm no stale delivery or resume escalation.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 02.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
