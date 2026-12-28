# Slice 03.02: Run, reconnect and resume a remote Pi child

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T03 - Deliver SSH execution and inference`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

An actual remote terminal and headless client control one target-owned child. Reconnect and collect offline results once, stop safely at expiry and explicitly resume by name. Restart does not scan or duplicate workers.

## Why this slice exists now

Concurrent launches and cache updates must not invalidate files a live child still needs.

## Relevant context

- D6/D7/D11/D21/D45/D50: run an interactive target-owned Pi in tmux.
  A replaceable duplex SSH helper reaches the child socket. Keep terminal
  viewing, RPC access and control independent. Use direct target inference
  in this slice. Scope transcript reads and control to the authorized run.
- Enforce one 30-minute default grace on the target. Restore live links
  without duplicate work; handle offline completion. Safe expiry retains
  session state. Extend the existing name registry with a strict remote
  variant, not a local file path. After parent loss explicitly message by
  name in the resumed parent session, verify identity and liveness, steer a
  live child or resume a proven stopped one. Preserve all old variants.

On conflict or uncertainty read the [plan](../plan.md): R2, R3, Control and recovery and T03, Acceptance criteria A7 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No remote discovery scan, automatic takeover after parent exit, new run
ledger, permanent service, reverse login or credential fallback yet. Never
infer death from a closed viewer, or start a second writer on uncertain
state. No remote writes without target-specific approval.

## Expected source and test areas

`pi-extension/subagents/`: launch, watcher, RPC status, tmux, remote
helper, registry and resume validation. Extend registry, stale-context,
orphan and client tests plus approved SSH fixtures.

## Acceptance and checks

- Acceptance: satisfy A7 above.
- Check: run the index common checks and the following evidence checks.
- Run tmux checks and deterministic deadline tests with an injected
  clock. Disconnect before and after a question, close only the viewer,
  lose control during completion, expire, restart the parent, retarget
  an alias and try two resumes. Confirm no duplicate delivery or launch.
- Demonstrate a controlled real SSH terminal and headless transcript,
  steer, correlated answer and continuation with synthetic model traffic.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 03.03. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
