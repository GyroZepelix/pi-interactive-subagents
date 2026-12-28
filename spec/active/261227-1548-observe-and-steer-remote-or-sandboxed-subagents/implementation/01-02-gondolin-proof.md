# Slice 01.02: Prove the local Gondolin boundary

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T01 - Establish local parity and runtime feasibility`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review plus separate Standards and Spec reviews over T01.

## Outcome

On Apple Silicon, two clients share only intended guest files. Headless Chromium opens a guest app, clicks, verifies changed text and returns a screenshot. Host markers, control sockets and private services remain unreachable. A fresh VM reopens the private files.

## Why this slice exists now

A failing baseline must be distinguishable from a new runtime failure.

## Relevant context

- D15/D25/D27: use local Apple Silicon and a disposable Gondolin Linux
  guest with compatible Chromium, Playwright and fonts. Keep Pi/controller
  authority outside. Prove a private copy can outlive VM shutdown and that
  two guest clients can safely see the same intended files.
- Test intended web access and guest loopback separately from private
  host services. Use synthetic data, controlled endpoints and a simple app.
  Record versions, network policy and what was actually observable.

On conflict or uncertainty read the [plan](../plan.md): R5, R6, T01 and Risks and blockers, Acceptance criteria A2 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

Get dependency, install, image and external-operation approvals first.
Do not install silently or borrow user credentials, live home mounts, host
administration sockets or personal services as test targets. No Wolfram
deployment here. No alternate runtime substitution or public API rollout.

## Expected source and test areas

Disposable fixtures under `test/integration/`, development guest build
inputs and package/lock metadata only if approved. Research pointers:
[local runtime evidence](../../../../wiki/research/local-agent-sandboxes.md).

## Acceptance and checks

- Acceptance: satisfy A2 above. Segment acceptance: Existing local behavior is pinned and unchanged after extraction. An isolated Apple Silicon proof demonstrates the required guest and browser boundary.
- Check: run the index common checks and the following evidence checks.
- Run the real proof fixture explicitly. Demonstrate create, concurrent
  access, shutdown, reopen and cleanup. Confirm intended public access and
  rejection of controlled private destinations, host-only file and dummy
  credentials. Assert the browser changes the DOM and returns an image.
- Compare the verified local baseline with the proof in place. Evidence
  from an older container project or a pure mock cannot pass T01.

## Review gate

Focused Current review plus separate Standards and Spec reviews over T01. Pass the parity gate before the proof and the real local proof before T02. If either fails, stop; no silent runtime change. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T01 only after its gate passes. Next slice: 02.01. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
