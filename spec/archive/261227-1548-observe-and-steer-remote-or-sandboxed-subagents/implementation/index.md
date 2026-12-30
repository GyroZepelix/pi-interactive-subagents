# Implementation: Observe and steer remote or sandboxed subagents

Plan: `../plan.md`
Mode: sliced
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review tier: high - scoped checks and focused review per slice; separate Standards and Spec reviews at each segment boundary, expanded to whole-plan scope at the final gate.
Current: `complete`
Expected implementation sessions: 12
Implementation starting checkpoint: `439843f47b6671059ca971a16a015a0707558964`

## Shared objective

Preserve the visible Pi interaction while making regular Pi control independent
of a terminal editor. Support authorized SSH children and persistent private
Gondolin workspaces without confusing a remote path, a sandbox or an inference
route with trust. The [canonical plan](../plan.md) alone defines scope. Start
each fresh session with this index, its Current packet and applicable project
instructions. Stop on conflict rather than treating a packet as an amendment.

## Shared constraints and non-goals

- Local defaults, previous session replay, names, launch caps, stale-context
  safety and RPC v1 compatibility matter throughout. No unrestricted host
  fallback, provider credential copying, remote AGY, live source mounts,
  background tmux removal or new recovery database.
- New controls must be unavailable until their authorization and execution
  paths are functional. Reject unsupported targets explicitly. Leave each
  intermediate state usable and testable, not partially unconfined.
- No edits to user profiles, consumer repositories or installed Pi copies.
  GUI control, general TCP/UDP and production remote VMs are not B7 outcomes.

## Shared decisions and invariants

- D5/D27: local parity first, then a mandatory real guest proof. A failed
  proof stops dependent work. D29 is a distinct, bounded remote evaluation.
- D6/D11/D49-D50: per-run socket control for regular Pi, native settlement,
  no blind replays. Link recovery and explicit continuation after process
  loss are different. Do not equate viewer loss with child termination.
- D12-D13/D26/D51-D53: check profile source, parent authority and target
  policy before activating capabilities. Preserve skill dependencies and
  prompt order. Keep cached code, durable identity and private tasks separate.
- D17/D44-D48: only absent remote provider access triggers the shared
  inference path. No account override or retry journal.
- D18/D24/D37-D43: share a guest within one delegation tree while keeping
  role-specific grants. Only approved integrations act on the host. An
  idle VM may stop without deleting work. No implicit export or checkout edit.
- Repository paths in packets are relative to the worktree root. Use
  existing ESM TypeScript patterns, registration-free shared protocol code
  and test seams. All test evidence must identify the working-tree code.

## Common approval gates

- Stop and ask before dependencies, installs, migrations, destructive
  operations, external writes, commits, pushes, production actions or scope
  expansion. Obtain specific approval for live model costs, remote changes,
  image downloads/builds and the Wolfram experiment. Never use real secrets
  in fixtures. Do not clean up resources that predate a test.
- A required check that cannot run is a blocker, not a pass. A documented
  Wolfram limitation is allowed only as described by A12. Record material
  contradictions for user correction. Do not modify completed packets.

## Common checks

- Read `wiki/conventions/development.md` before checks. Use clean top-level
  environment, no leaked `PI_SUBAGENT_*` restrictions. Run `npm test` and
  `git diff --check` plus the current packet checks. Run any added standalone
  suites explicitly. Check for skipped or stale installed-code tests.
- Tmux check: `node --test test/integration/tmux-surface.test.ts` in a
  disposable attached session and detached under `env -u TMUX -u TMUX_PANE`.
- MCP check: `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`.
- Record actual commands, observations, failures and limitations in the
  packet. Do not mark the segment done until integrated acceptance and both
  independent gates pass. Each slice ends at a user-controlled checkpoint.

## Segment and slice order

### T01: Establish local parity and runtime feasibility

Depends on: none
Segment starting checkpoint: `439843f47b6671059ca971a16a015a0707558964`
Segment acceptance: Existing local behavior is pinned and unchanged after extraction. An isolated Apple Silicon proof demonstrates the required guest and browser boundary.
Segment gate: Pass the parity gate before the proof and the real local proof before T02. If either fails, stop; no silent runtime change. Focused slice review plus separate Standards and Spec segment reviews.

- [x] 01.01: Extract local control without behavior change (packet: `./01-01-local-parity.md`)

Boundary 01.01 -> 01.02: A failing baseline must be distinguishable from a new runtime failure.

- [x] 01.02: Prove the local Gondolin boundary (packet: `./01-02-gondolin-proof.md`)

Boundary 01.02 -> 02.01: No production routing should depend on an unproven guest. Stop if the selected runtime cannot enforce the boundary.

### T02: Establish shared Pi control and destination rules

Depends on: T01
Segment starting checkpoint: `4c8dd80cdf8d73eb90d432816cd6110c051e1c5d`
Segment acceptance: A regular local Pi child is observable and controllable independently of the editor. Existing clients work. Only authorized portable launches resolve.
Segment gate: Demonstrate local terminal and RPC parity, independent steering, old session safety, and denied target access before any SSH transfer. Focused slice review plus separate Standards and Spec segment reviews.

- [x] 02.01: Control regular Pi children through private sockets (packet: `./02-01-pi-sockets.md`)

Boundary 02.01 -> 02.02: Delivery, draft preservation and lost acknowledgments must work before exposing controls to clients.

- [x] 02.02: Expose terminal and RPC observation and control (packet: `./02-02-human-control.md`)

Boundary 02.02 -> 02.03: Verify a working local client contract before adding destination-dependent routing.

- [x] 02.03: Resolve destinations and authorized portable roles (packet: `./02-03-portable-launch.md`)

Boundary 02.03 -> 03.01: Prove trust and effective permission checks before transferring data to another machine.

### T03: Deliver SSH execution and inference

Depends on: T02
Segment starting checkpoint: `e5d5838f46402bd5a598ba3cac6b3ee0a60b51c4`
Segment acceptance: The same controls work on a configured SSH target without manual bridge installation. Correct provider selection, expiry and explicit resume are verified.
Segment gate: Prove direct and relayed execution, cache safety, reconnect and loss cases on a controlled target. A simulated SSH success alone does not close this segment. Focused slice review plus separate Standards and Spec segment reviews.

- [x] 03.01: Bootstrap SSH helpers and versioned skill assets (packet: `./03-01-ssh-bootstrap.md`)

Boundary 03.01 -> 03.02: Concurrent launches and cache updates must not invalidate files a live child still needs.

- [x] 03.02: Run, reconnect and resume a remote Pi child (packet: `./03-02-ssh-lifecycle.md`)

Boundary 03.02 -> 03.03: Establish direct execution and interruption behavior before multiplexing inference traffic.

- [x] 03.03: Relay inference only when remote credentials are absent (packet: `./03-03-inference-relay.md`)

Boundary 03.03 -> 04.01: Separate account choice, billing and duplicate-delivery failures from guest execution.

### T04: Deliver retained sandbox workspaces and verify the whole system

Depends on: T03
Segment starting checkpoint: `999c1a69a10801fed36d1f619a5ba85881734f89`
Segment acceptance: A confined delegation tree uses a persistent private project. Browser, export, autonomous cleanup, failure isolation and end-to-end compatibility have evidence.
Segment gate: Require local integrated proof, documented Wolfram experiment disposition, documentation and package checks. Expand both final reviews to the entire contract. Focused slice review plus separate Standards and Spec final-segment and whole-plan reviews.

- [x] 04.01: Manage private snapshots, export and removal (packet: `./04-01-workspace-lifecycle.md`)

Boundary 04.01 -> 04.02: Prove input boundaries and destructive cleanup independently before attaching a live guest.

- [x] 04.02: Confine a single role and persist its workspace (packet: `./04-02-guest-tools.md`)

Boundary 04.02 -> 04.03: An individual role must be confined before allowing it to delegate.

- [x] 04.03: Enforce nested isolation, trusted integrations and browser acceptance (packet: `./04-03-guest-delegation.md`)

Boundary 04.03 -> 04.04: Verify the complete local workflow before interpreting remote performance results.

- [x] 04.04: Evaluate Wolfram and close the whole contract (packet: `./04-04-system-verification.md`)

## Discoveries and blockers

No open implementation blocker. See [04.04](./04-04-system-verification.md) for the separate Wolfram prerequisite limitation.
