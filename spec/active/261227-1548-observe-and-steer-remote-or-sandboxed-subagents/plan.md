# Plan: Observe and steer remote or sandboxed subagents

Work item: `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`
Status: Planned
Created: 2026-12-28
Updated: 2026-12-28
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Mode: sliced (four serial segments, twelve fresh implementation sessions)

## Goal

Delegate work by role to local Pi, a configured SSH destination or a private
Gondolin workspace. A person can watch the actual child, steer it and answer
its questions without a model relaying the interaction. The same parent can
keep working and receives the terminal result. A sandbox limits what an agent
can do, independently of its provider or the machine performing inference.

## Context

Handoff intake: `discovery.md`. `handoff.md` is unverified source material and does not override this plan.

This plan is the sole implementation contract. [Discovery](./discovery.md)
supplies decision provenance; [research](./research/index.md) includes older
alternatives, not additional requirements. This is initial planning against
`439843f`. There is no completed or frozen implementation.

At this baseline, `pi-extension/subagents/index.ts` owns local discovery,
pane launch, steering, result watchers and replay. A running entry assumes
a local pane and session path. RPC v1 reports status, not transcript bytes.
`session.ts` validates exact registry and loadout shapes. The agent directory
and executable paths on the parent are not portable. The extension's existing
"sandbox" loadout is a capability selection, not OS confinement.

Operating envelope: current Pi/tmux extension on a Unix parent (terminal or
headless RPC), a trusted SSH login to compatible Linux, and local Gondolin on
Apple Silicon. Preserve the package's declared Pi compatibility for existing
behavior. Verify new-feature prerequisites explicitly; do not silently raise
the package baseline. Wolfram is a bounded remote VM experiment, not the
required environment for ordinary remote Pi acceptance.

## Requirements

### R1. Destinations and profiles

- Preserve ordinary local calls when `host` is omitted outside confinement.
  `subagent` keeps `agent`, `task`, `name`, `model` and `cwd`. Add optional
  `host` (configured alias only), `profileFrom` (trusted source project)
  and sandbox `workspace` selection (snapshot, empty or authorized existing
  ID). A host describes a connection or sandbox image, not one project.
  A destination cwd must not select or authorize a different profile.
- Resolve the parent-authorized role once. Keep ordinary `subagents_list`
  parent-local; allow the same `profileFrom` on list and spawn. No arbitrary
  profile path, dotted-name routing, automatic SSH fan-out or substitution of
  a remote role. Preserve trusted nearest-project precedence, invalid override
  refusal, hidden/direct distinctions and name collision behavior.
- Only a top-level parent can select a different trusted catalog or configured
  target by default. Nested agents require the existing `subagent_agents`
  grant plus explicit additional source/destination grants for those powers.
  Check listing, direct invocation, indirect tools, nested launches and resume.
  A sandbox descendant can never select a less restricted destination.
- New targets run Pi only. Reject `fork` there; allow standalone and lineage-only
  with no copied conversation. Preserve supported profile options, explicit
  model and role identity. Resolve declared external prerequisites on the
  execution side without auto-installation. Diagnose missing requirements;
  do not infer tools or dependencies from prose.

### R2. Interaction and ownership

- Keep real Pi in tmux, including split and detached/background presentations.
  Human input and programmatic steering must not corrupt each other. Use
  a private Unix-domain control socket for every regular Pi child, including
  local spawn and resume. Preserve protected questions, independent terminal
  activity, asynchronous launch and one terminal result per observed run.
- Terminal and headless RPC clients must be able to inspect running activity
  and transcript, steer a named child and answer a pending question directly.
  Preserve v1 `subagents` status, widget and result behavior for existing
  clients. Add a versioned, additive interaction surface. Never represent a
  remote path as a locally readable session file. Keep human inspection out
  of the parent model's context. Parent questions and results still use the
  existing orchestration workflow.
- Correlate answers to the pending question ID. Only one answer wins a race
  between clients; report submitted, confirmed or unconfirmed truthfully.
  An ambiguous send is not permission to resend. Preserve ordinary Pi
  settlement, retries, queued-work, pending-question and nested-child guards,
  stale-context protection, name reservations and launch caps.

### R3. Remote launch, recovery and inference

- Stage the package's bridge and controls automatically on an authorized SSH
  destination. Require a usable noninteractive SSH environment, compatible
  Pi runtime, tmux and declared dependencies. No manual bridge installation,
  persistent network service, new open port or reverse SSH login. Show the
  actual remote terminal by attachment, not reconstruction from chat.
- Use the destination's provider for the selected model first. Only genuinely
  absent credentials permit the shared parent inference relay. Keep keys and
  OAuth state at their owners. No account switch on bad credentials, quota,
  rate limits or outages. No override field. State the actual route and report
  failures without leaking credential or request material.
- On link loss with endpoints alive, both sides recover under one configurable
  deadline (30 minutes by default, enforced on target). Reconnect, recover
  missed activity and results, or safely stop and preserve the session on
  expiry. A remote-authenticated child can progress; a relayed generation
  needs the parent. Do not equate viewer loss with child completion.
- After parent process loss, do not auto-scan or auto-adopt remote runs. Reuse
  the resumed parent's existing name registry for explicit `subagent_message`
  continuation. Check liveness: steer a live child, resume a proven stopped
  session on the same target, refuse ambiguous status. No second writer or
  replay of the original task.

### R4. Portable launch material

- For append mode, resolve one default on the launching side: trusted source
  project `.pi/APPEND_SYSTEM.md` if applicable, else the launching Pi's global
  default. Pass its text before the role, honor opt-out, preserve saved text
  on resume and keep replace/task semantics. Do not silently substitute a
  destination's ambient append prompt.
- Support per-destination inheritance of enabled global skills, a selected
  subset or none. Preserve explicit grants and `inherit-skills: false`.
  Allow the trusted Wolfram and local sandbox configurations to inherit
  the enabled collection. Do not assume operator-specific aliases exist.
  Make real approved files, relative references, scripts and shared support
  directories usable where read. Do not copy bare laptop symlinks, ambient
  credentials or the entire agent directory. Skills never grant tools.
- Cache remote runtime and skill content independently by fingerprint.
  Transfer on miss or change, reuse unchanged content, retain only the current
  version plus versions still needed by live/reconnecting users. Reclaim
  obsolete proven-unused copies on later connections. Keep session, task,
  credentials and prompt data outside this replaceable cache.

### R5. Sandbox boundary

- Keep Pi, model access and control on the host. Confine the effects of
  read, write, edit, shell, grep, find and list actions to the Gondolin Linux
  guest. No ambient host home, credentials, SSH agent, host-control sockets
  or live source checkout in the guest. Deny private-network/host access by
  default. Permit public web requests, downloads and WebSockets by default
  with configurable restrictions. Guest loopback for app testing is distinct
  from host loopback. Do not claim public web access prevents disclosure of
  guest-readable data.
- Enforce a positive list before loading code: guest operations, protected
  runtime controls, and exact operator-trusted host integrations also granted
  by the profile. No project content may grant new host exceptions. Host
  extensions and MCP servers are trusted in full, not isolated by a name
  filter. Account for indirect codemode/tool-search and dynamic registrations.
  Omit incompatible optional capabilities with diagnostics; refuse unsafe
  identity, missing mandatory grants or unusable models. Never fall back
  from a denied guest operation to a host implementation.
- Support authorized web search and fetch via generic trusted integrations.
  Preserve the preference for Firecrawl-rendered Markdown where configured
  without provider-specific logic. Treat the service's network reach as its
  own trust boundary. Do not advertise guest enforcement for host calls.
  Keep large results usable without opening arbitrary host paths.
- Use one guest and workspace per sandbox delegation tree. Preserve nested
  allowlists and each child's permissions, including read-only review.
  In sandbox mode select and disclose the sole compatible Pi target of a
  model chain. Reject missing or ambiguous choices; no AGY or fallback
  chain execution there. No duplicate profiles. Provide authorized skills
  read-only in the guest, separately from writable project files.
- Include headless Playwright and Chromium in the development image.
  Exercise a guest-local app, DOM interaction and screenshot retrieval.

### R6. Workspace and storage

- Default to a private snapshot for authorized projects, or empty for scratch
  work. Seed current tracked working files (including edits and deletions),
  not just HEAD. Use project-root `.worktreeinclude` for selected ignored and
  untracked extras. Trust it automatically only in a Pi-trusted project.
  Host exclusions for secrets, Git internals and escaping paths take priority.
  Do not auto-copy parent conversation, unrelated data or host browser state.
- Give the controlling parent full file operations on the private workspace
  while live or stopped. Permit supplying inputs mid-task. Detect conflicting
  edits; keep the starting baseline protected. No general guest filesystem
  access for the parent. Stop unused VMs when the tree is idle. Preserve
  workspace files independently until explicit removal. Reopen those files
  rather than silently resnapshotting a changed host checkout.
- Expose main-agent workspace management by managed ID: discover, inspect,
  adopt, continue/spawn into, export and remove. Another main session of
  the same trusted project can adopt an inactive workspace; require user
  authorization across projects. One controlling parent at a time. Adoption
  does not import the previous conversation or transfer SSH ownership.
- Completion returns result, change summary and workspace ID only. On
  request produce a standard patch relative to the original snapshot and/or
  separate selected artifacts. Report changes to host paths since launch,
  including collisions. Keep earlier independent exports intact. No automatic
  apply, staging, commits, merge, or spawn-time export switch.
- An authorized controlling main agent may explicitly remove an inactive
  managed workspace by ID without user confirmation or export, even if work
  is lost. Recheck ownership, identity and idleness exclusively. Refuse
  descendants, unknown liveness, arbitrary deletion paths and removal of
  live trees. Preserve original checkout and independent exports. No TTL.
- Use absolute XDG roots with the `dgjalic/pi-interactive-subagents/` suffix:
  configuration under `XDG_CONFIG_HOME` (default `~/.config`), durable
  workspaces and separate exports under `XDG_DATA_HOME` (default
  `~/.local/share`), replaceable bundles under `XDG_CACHE_HOME` (default
  `~/.cache`). Use secure private local runtime storage for short-lived
  sockets, including a short-path fallback without `XDG_RUNTIME_DIR`.
  Keep Pi-native paths, existing session artifacts and legacy status config
  compatible. Do not put workspace data in `~/.pi` or the installed package.

## Out of scope

- No changes to A.Y.A., Blacksmith, external profiles, skills repositories
  or other consumers. Library of Alexandria B40 was completed independently.
- No new execution targets for Claude or AGY. No change to ordinary local
  non-Pi or autonomous chain transport, no tmux removal (B8), arbitrary
  TCP/UDP expansion (B9), sandbox desktop GUI (B10) or Patchright requirement.
- No full guest Pi requirement, production remote VM guarantee, persistent
  proxy service, automatic dependency provisioning, distinct run database,
  inference ledger or mandatory crash-reconciliation workflow.
- No live original mounts, automatic expiry, new patch-application tool,
  credential lending or device-wide model allowlist.

## Design

### Control and recovery

Separate terminal attachment, control and durable session authority. Extract
the local operations now scattered across running state, steering, question
handlers, launch, polling and resume before changing the transport. Keep
protocol types registration-free. Bind a private child endpoint to a run
identity, not a mutable display name or arbitrary caller path. Keep application
input out of shell arguments. Reject stale, duplicate and malformed commands.
A socket write alone is not a child acknowledgment. Provide bounded transcript
reads and event delivery keyed by authorized child identity. The contract is
independent of whether a human is attached.

Use a target-side owner that survives an SSH client disconnect, attaches to
the correct tmux session and enforces the deadline. The SSH bridge is a
replaceable duplex channel; do not require a separate proxy per child. Keep
the exact existing local registry variants and add a strictly validated remote
binding to the same parent registry. Verify destination, saved role grants
and session identity before sending. Never treat a claimed guest or remote
file path as authority to access a parent file. Fail closed on host drift, unknown
liveness or missing safe replay data. Maintain existing local orphan and
completion behavior until the verified Pi socket cutover; old live children
must not receive unsupported socket commands.

### Inference boundary

Authorize delegated use per live child and selected model. The remote Pi
adapter sends normalized inference requests over the bridge. The parent
uses its own effective provider and registry, not a child-specified URL,
headers, environment, keys or provider options. Use bounded, independent
streams, IDs and cancellation. The remote child alone executes its tool
calls. Relayed prompts and tool results pass through the parent's runtime,
not its conversation. Protect payloads and diagnostics accordingly.

If SSH alone drops, finish receiving when possible and retain the outstanding
final in memory until acknowledged or expired. Reconcile IDs rather than
replaying the stream or dispatching a tool from a preview. Lost process
state ends this guarantee: surface interruption and use native Pi retry,
settlement and explicit continuation. No forced prompt or custom retry loop.
Prove the distinction between absent and broken authentication across the
supported Pi versions. A missing model or indeterminate status is not proof
of absent credentials.

### Confinement and ownership

Resolve source trust independently of cwd. Validate both the parent's grant
and destination policy on each boundary, including resume. Do not activate
an untrusted extension to discover whether it is safe. Trusted integrations
may execute arbitrary host code; configuration must make that exception
explicit. Check the real web service's private-network protections before
claiming equivalent isolation. Keep guest-visible skill and file paths
consistent with the tool adapters. Check ambiguous skill names and missing
dependencies, invalid aliases and interrupted cache publication without
broadening privileges.

Only the private workspace copy is writable as project storage in the guest.
Keep ownership metadata, baseline and exports outside it. Reject traversal,
symlink escape and replacement of a validated managed root. Protect against
launch/adopt/remove races. Track the whole guest tree, not only the direct
children in one Pi process. Preserve per-parent concurrency semantics.
An export is independent storage, not a reference back to a guest-writable
file. New environment dependencies and image construction need approval.

## Decision Log

These references identify the confirmed discovery decisions. The rules above
are authoritative if earlier exploratory notes describe another approach.

| Decisions | Binding choice and rationale |
| --- | --- |
| D1-D5, D7-D8, D12-D13 | One spec, real Pi interfaces and trusted portable profiles. Verify a behavior-neutral extraction before adding features. |
| D6, D11, D17, D21, D30, D44-D50 | Recover link loss, not arbitrary process failures. Prefer native provider access, never silently change accounts after errors. Keep the existing parent registry. |
| D9-D10, D14-D16, D18-D20, D22-D27 | Contain actions, preserve useful tooling and avoid unapproved execution. Explicit host exceptions are not guest-isolated. |
| D28-D29, D31-D43 | One private tree, separate disk and VM lifetimes. D31 rejects timed deletion. D43 revises D33 to on-demand export. Wolfram is an experiment only. |
| D51-D53 | Avoid per-host installation and repeated transfers. Do not change files under live children. Select prompts at source and preserve supporting skill files. |

## Work breakdown

Execute the serial order in [the implementation index](./implementation/index.md).
Each task is a segment. Its packets describe the work for individual sessions.

- [ ] T01: Establish local parity and runtime feasibility
  - Depends on: none. Pin behavior and extract local control; then exercise the intended guest in disposable fixtures.
  - Expected areas: Local orchestrator, tmux, question, status and guest proof fixtures.
  - Acceptance: Existing local behavior is pinned and unchanged after extraction. An isolated Apple Silicon proof demonstrates the required guest and browser boundary.
  - Verification: A1-A2, with parity established before the VM proof.
- [ ] T02: Establish shared Pi control and destination rules
  - Depends on: T01. Move Pi input off the terminal, verify human controls and authorize portable launch data.
  - Expected areas: Parent registration, runtime control, protocol, profiles, configuration and SDK tests.
  - Acceptance: A regular local Pi child is observable and controllable independently of the editor. Existing clients work. Only authorized portable launches resolve.
  - Verification: A3-A5, including live local presentation and denied launches.
- [ ] T03: Deliver SSH execution and inference
  - Depends on: T02. Prepare target assets, supervise a remote terminal and add fallback using the authenticated bridge.
  - Expected areas: SSH transport, cache, registry, provider and stream handling, controlled two-endpoint fixtures.
  - Acceptance: The same controls work on a configured SSH target without manual bridge installation. Correct provider selection, expiry and explicit resume are verified.
  - Verification: A6-A8 with link and process failures kept distinct.
- [ ] T04: Deliver retained sandbox workspaces and verify the whole system
  - Depends on: T03. Build the private workspace lifecycle, attach guarded tools, then enable nested roles and close integrated evidence.
  - Expected areas: Workspace and VM ownership, activation, packaging, operator documentation, profile skill and integration tests.
  - Acceptance: A confined delegation tree uses a persistent private project. Browser, export, autonomous cleanup, failure isolation and end-to-end compatibility have evidence.
  - Verification: A9-A12 plus all earlier acceptance on the final state.

## Acceptance criteria

- A1: Before and after extraction, split/detached launch, name and cap rules, questions, settlement, failure, shutdown, orphan handling, resume and RPC fixtures produce equivalent outcomes. No public behavior change.
- A2: On Apple Silicon, two clients share only intended guest files. Headless Chromium opens a guest app, clicks, verifies changed text and returns a screenshot. Host markers, control sockets and private services remain unreachable. A fresh VM reopens the private files.
- A3: An independent steer preserves the editor draft. Only the matching question answer can win; duplicates, stale messages and acknowledgment loss cannot cause replay. Regular local Pi uses sockets for new and resumed children. Prior sessions remain safe.
- A4: Terminal and headless clients each observe work before completion, steer and answer directly. RPC v1 local status and result consumers still work. No stale delivery, foreign file access or transcript injection into the parent's model context.
- A5: Trusted alternate sources and independent cwd work without changing default discovery. Reject unauthorized names, malformed or changed grants, fork and unknown targets. Check prompt order, opt-outs, inherited and explicit skills, and nested limits.
- A6: A compatible SSH destination with no installed bridge can be prepared. Concurrent launches share identical bundles. Old lazy reads work across updates; partial bundles never run. Missing requirements fail without installation.
- A7: An actual remote terminal and headless client control one target-owned child. Reconnect and collect offline results once, stop safely at expiry and explicitly resume by name. Restart does not scan or duplicate workers.
- A8: Direct access wins; absent credentials use the authorized parent. Broken credentials, quota and failures never silently switch accounts. Two relayed children stream independently; cancellation, partial streams, lost receipts and restart do not leak credentials or repeat dispatch.
- A9: Dirty snapshot and empty inputs, trusted extras, parent edits, project adoption and post-stop continuation work. Export only on request against the launch baseline. Refuse concurrent owners, unsafe paths and active deletion. Removal without export cannot erase independent exports.
- A10: Host Pi's seven file, search and shell operations act only on guest files. Unsupported operations never fall through. Public web and guest loopback work, private services do not. Idle VM disposal preserves work.
- A11: A sandbox twin can delegate to the sole Pi reviewer in its workspace without granting writes or desktop access. Demonstrate trusted web integrations, optional versus required denials, browser interaction and screenshot access. No indirect or stale grants.
- A12: Run whole-system regressions and package inspection. Record local proof, controlled SSH proof, supported versions and a separate bounded Wolfram result or concrete blocker. Publish no unsupported runtime guarantee.

## Testing decisions and seams

Extend existing production entry points and test hooks near the registry,
append, activation, question, orphan and RPC cases in `test/test.ts`. Use
temporary agent roots, isolated environment and synthetic credential markers.
Inject transport, clocks, IDs and provider streams for lost acknowledgments,
controller restart, timeout and concurrency. Check actual call counts.
Coordinate races in fixtures rather than relying on arbitrary delays.

Keep real non-model evidence alongside fakes: working-tree Pi SDK loading,
actual sockets, split and detached tmux, controlled SSH to a non-production
target, and a real guest/browser. Record platform and Pi versions. A mock,
skipped test or past Blacksmith result is not live B7 proof.

## Verification plan

- Run `npm test` and `git diff --check` per slice from a clean top-level
  environment without inherited `PI_SUBAGENT_*` variables. Compare existing
  failures to the starting state. This worktree lacks installed dependencies;
  use documented locked setup only under the approval gates below.
- For pane and input work run `node --test test/integration/tmux-surface.test.ts`
  with a disposable attached client and again under `env -u TMUX -u TMUX_PANE`.
  Verify which cases ran. Protect the user's existing panes and private server.
- For activation, privilege and MCP changes run
  `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`.
  Run new non-model fixtures explicitly and record exact invocations.
- At segment boundaries rerun integrated checks for the affected behavior.
  At final scope run all non-model checks and compare
  `npm pack --dry-run --json` against the package allowlist. Verify entry
  points and runtime assets; exclude tests, secrets, specs and wiki. Run
  `uv run spec/scripts/manage-spec-item.py --root . validate --item 261227-1548-observe-and-steer-remote-or-sandboxed-subagents`.
- Only after explicit approval for providers, time and costs run
  `node --test --test-concurrency=1 test/integration/subagent-lifecycle.test.ts`
  or other live-model checks. Record unavailable evidence and stop on a
  required gate that cannot be met. No automatic global integration run.
- High tier: scoped checks and a focused review per slice. At each segment
  end add separate Standards and Spec reviews. At the final slice expand
  both to the entire contract. Use credible blockers only; at most two
  reruns of an affected gate after targeted corrections.

## Risks and blockers

- If guest controls, real browser dependencies, SDK hooks or version
  compatibility cannot enforce the contract, stop at the relevant gate.
  Request a material correction rather than silently relaxing isolation.
- Wolfram previously reported Linux arm64 without `/dev/kvm`. Software
  emulation may be too slow. With approval compare startup, a representative
  build, browser interaction, resource use, disconnect and cleanup. Missing
  prerequisites or withheld approval are limitations, not a passing test.
  The experiment cannot substitute for A2 or A7.
- Existing host integrations and remote targets have meaningful authority.
  Keep actual credentials out of fixtures and logs. The relay is an
  integration to prove, not a claim that Pi supplies an SSH proxy.
  Reject incompatible protocols and cache data without widening grants.

## Progress

- [x] Initial contract and complete twelve-slice decomposition approved.
- [ ] Implementation complete.
- [ ] Final verification and review evidence accepted.

## Execution handoff

Begin in a fresh session in this worktree with
[implementation/index.md](./implementation/index.md) and its single Current
packet. This plan controls all conflicts. Preserve the discovery evidence.
Do not start a later slice before its predecessor's checks, review and
handoff. Check a plan task only after segment acceptance. No implementation
evidence exists at planning.

Stop for separate approval before dependencies or installs, migrations,
destructive operations, external writes, live provider costs, real remote
changes, production actions, commits, pushes or scope expansion. Gate the
Wolfram experiment separately. Approval of this plan authorizes none of
those operations. D39 governs future product behavior, not permission to
delete user data while implementing or testing it.
