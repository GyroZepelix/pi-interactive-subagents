# Slice 03.03: Relay inference only when remote credentials are absent

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T03 - Deliver SSH execution and inference`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review plus separate Standards and Spec reviews over T03.

## Outcome

Direct access wins; absent credentials use the authorized parent. Broken credentials, quota and failures never silently switch accounts. Two relayed children stream independently; cancellation, partial streams, lost receipts and restart do not leak credentials or repeat dispatch.

## Why this slice exists now

Establish direct execution and interruption behavior before multiplexing inference traffic.

## Relevant context

- D17/D44-D49: one shared parent inference handler for authorized runs
  over the existing channel. Target authentication wins. Only absent
  provider access uses the parent. Resolve the same selected model under
  parent authority. Never switch on a provider failure or take arbitrary
  child credentials, endpoints, headers or environment.
- Multiplex bounded independent streams and cancellation. The child alone
  executes tools. Preserve the final in memory for link-only loss and
  reconcile receipts. On process loss use ordinary Pi reporting, retry
  and continuation, not a novel recovery workflow or replay journal.
  Confirm the actual authentication path across Pi versions.

On conflict or uncertainty read the [plan](../plan.md): R3, Inference boundary and T03, Acceptance criteria A8 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No separate proxy server, model-account override, upstream key export,
transcript payload logging, injection into the parent conversation or
custom recovery prompts. Get approval for live provider calls. Do not
substitute installation of third-party middleware for this contract.

## Expected source and test areas

Pi provider registration, shared bridge, runtime control and model
resolution in `pi-extension/subagents/`; deterministic fake providers and
SSH integration fixtures. [Provider evidence](../../../../wiki/research/rpc-child-observation-and-isolation.md#pi-inference-is-not-session-rpc).

## Acceptance and checks

- Acceptance: satisfy A8 above. Segment acceptance: The same controls work on a configured SSH target without manual bridge installation. Correct provider selection, expiry and explicit resume are verified.
- Check: run the index common checks and the following evidence checks.
- Use distinct sentinel accounts and two concurrent children. Compare
  native, absent, broken, exhausted and missing-parent routes. Check
  cross-child spoofing, sanitized diagnostics, partial tool calls, lost
  acknowledgment, timeout and parent replacement. Count calls and prove
  canceling one stream does not interrupt the other.
- Rerun T03 as one flow on an approved controlled SSH target with Pi
  provider fixtures. Establish supported-version results, not just mocks.

## Review gate

Focused Current review plus separate Standards and Spec reviews over T03. Prove direct and relayed execution, cache safety, reconnect and loss cases on a controlled target. A simulated SSH success alone does not close this segment. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T03 only after its gate passes. Next slice: 04.01. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
