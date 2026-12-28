# Slice 03.01: Bootstrap SSH helpers and versioned skill assets

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T03 - Deliver SSH execution and inference`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

A compatible SSH destination with no installed bridge can be prepared. Concurrent launches share identical bundles. Old lazy reads work across updates; partial bundles never run. Missing requirements fail without installation.

## Why this slice exists now

Prove trust and effective permission checks before transferring data to another machine.

## Relevant context

- D51-D53: support compatible Linux targets with SSH, Pi and tmux but
  no manually installed extension. Verify noninteractive prerequisites
  and stage only needed runtime and authorized resources. Use the private
  XDG cache, separate fingerprints for runtime and skills, complete atomic
  publication and current-plus-in-use retention. Account for lazy skill
  reads, shared sibling resources and children reconnecting during an update.
- Use explicit launch-time extension loading and the source-resolved role
  and append text. Keep per-session inputs out of the reusable cache.
  Check destination compatibility and restored permissions before reuse.

On conflict or uncertainty read the [plan](../plan.md): R1, R3, R4 and T03, Acceptance criteria A6 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No global install, service, agent forwarding, credential copy, permissive
remote shell interpolation or automatic changes to SSH config. Remote
staging tests need a controlled, approved destination. Do not copy entire
global agent directories. Do not expose a half-functional remote launch.

## Expected source and test areas

Portable launch resolution, new SSH bootstrap and cache code in
`pi-extension/subagents/`, package contents, two-endpoint test fixtures
and bootstrap documentation. See [SDK evidence](../../../../wiki/research/rpc-child-observation-and-isolation.md).

## Acceptance and checks

- Acceptance: satisfy A6 above.
- Check: run the index common checks and the following evidence checks.
- Simulate missing commands, missing profile dependencies, canceled
  transfer and simultaneous cache misses. Use an approved clean target
  to load child controls without a global bridge. Demonstrate reuse, a
  single changed skill, two overlapping runtime versions, live late reads,
  and eventual reclamation after release. Inspect staged files and logs
  using synthetic secret markers. Check `npm pack --dry-run --json`.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 03.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
