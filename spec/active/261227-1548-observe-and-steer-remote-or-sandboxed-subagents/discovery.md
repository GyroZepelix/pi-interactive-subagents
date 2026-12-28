# Discovery: Observe and steer remote or sandboxed subagents

Work item: `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`
Status: Ready for spec
Created: 2026-12-27
Updated: 2026-12-28
Assurance: high - a selected target can receive sensitive task data, and a broken sandbox could expose host files and credentials.

Source: B7, [handoff.md](./handoff.md) from library-of-alexandria. Unverified input, not a design contract.

## Objective and scope

Explore remote research and sandboxed coding with the familiar subagent workflow.
The human should be able to inspect the child's own work and interact directly,
not depend on an LLM relaying a summary. Ordinary local spawning should stay familiar.
For sandbox targets define what the sandbox protects and verify the restrictions.
Ordinary SSH destinations need not provide sandbox isolation. Choosing a local
model does not itself impose any operating system restrictions.

## Handoff intake

IDs assigned during intake. The user selected R1 and R2, then clarified R3.
Examples (Lunar to Wolfram research, isolated local-model coding) are
illustrative, not required deployments.

| Line | Kind | Check | User verdict |
| --- | --- | --- | --- |
| R1 Remote and sandbox execution, preserve ordinary local workflow | Requirement | - | in scope |
| R2 Human access to activity and transcript, steering and questions without a model relay | Requirement | - | in scope |
| R3 Isolation independent of execution host or model | Requirement | - | changed: define and test protections for sandbox targets, not ordinary SSH destinations |
| C1 Pi can run remote commands via SSH | Claim | verified: Pi `examples/extensions/ssh.ts`, `docs/extensions.md:2424`; no connection tested | - |
| C2 RPC status and results, local file and tmux controls | Claim | verified: `pi-extension/subagents/index.ts:857,1015,1939,2014`, `test/test.ts:9679` | - |
| C3 A.Y.A. reads local transcripts and stops tagged panes | Claim | verified: `pi-voice-assistant/bridge/src/subagents.ts:138,177` | - |
| C4 Blacksmith tracks sandbox children and streams run and child events | Claim | verified: `sdlc-research/server/sandbox/pi-rpc.ts:325,530`, `server/api/run-routes.ts:100,179` | - |
| S1 Optional host on spawn, then address by child name | Suggestion | - | adopted as D4 |
| S2 UI events separate from model context, remote handle for transcript and controls, possible SSH transport | Suggestion | - | not adopted |
| S3 Disposable workspace, limited mounts, credentials and network, no host socket or silent fallback | Suggestion | - | not adopted |
| Q1 Day-one interactions and ownership after disconnect | Open question | - | D6 (Q9) revised for SSH; terminal and transport adopted as D7 and D11 |
| Q2 Profile, skill, workspace, endpoint selection and access scope | Open question | - | D10, D12-D13, D17, D26, D28, D35, D44-D45, D51-D53 confirmed |
| Q3 Isolation tests and relevance of Blacksmith | Open question | - | D14, D16, D24-D27; Blacksmith is a reference, not a dependency |

## Context and constraints

RPC v1 status carries optional session paths, not transcript content. Local tmux
steering and file-backed question acknowledgments do not by themselves cross hosts.
Existing profile restrictions do not isolate trusted extensions from the OS
(`docs/agent-definitions.md:323`). Neither external project is a required dependency.

## Research and verification seams

[Research index](./research/index.md): local RPC consumers and sandbox evidence.
Pi's installed `examples/extensions/ssh.ts` delegates tool operations, not a
separate child session. A.Y.A. and Blacksmith are references, not dependencies.
Pin local steering and question acknowledgment (`test/test.ts:7911,7959,8009`)
and RPC status (`test/test.ts:9679`). Verify human interaction before completion,
and test access denials inside an actual supported sandbox against dummy resources.

- The operating environment is a Pi terminal or headless RPC parent, local
  tmux, a configured SSH target or a local Gondolin Linux guest on Apple
  Silicon. Pi runs on the host for the local sandbox. It is the actions,
  not inference, that the guest confines. Host integrations remain trusted.
- Verify that human drafts survive an independent steer, a pending question
  accepts only its matching answer once, and a lost acknowledgment does not
  automatically replay input. Keep transcript inspection out of the parent
  model's context unless deliberately requested. Preserve RPC v1 consumers.
- Simulate disconnect, reconnect, late completion, grace expiry and resume.
  A stale controller or ambiguous liveness must not cause duplicate runs.
  Verify profile trust and restricted nested delegation on launch and resume.
  Prove remote startup with compatible Pi and tmux but no preinstalled
  bridge. Exercise overlapping children across helper and skill updates,
  lazy skill reads, shared references, prompt precedence and cache cleanup.
  With fake providers test absent vs broken credentials, concurrent streams,
  cancellation, loss of a receipt and process failure. Confirm no vendor
  secrets or guest-supplied endpoints cross the relay boundary.
- Exercise guest file, shell and search operations, nested reviewer read-only
  access, trusted web integrations, private network denial and guest-local
  browser interaction. Denied actions cannot fall back to host execution.
- Test dirty inputs, trusted include rules, project-scoped adoption and
  parent edits. Compare two identical launches: export only on request,
  including after VM stop, or remove without export. Preserve prior
  independent exports. Reject active, uncertain and unrelated deletion.
  These are future verification seams, not results from discovery.

## Confirmed decisions

Rounds 1-23, 2026-12-27 to 2026-12-28. Later decisions supersede earlier recommendations.

| ID | Status | Decision | Rationale |
| --- | --- | --- | --- |
| D1 (Q4) | confirmed | Deliver SSH and one local sandbox in the same spec. | Both use cases must work with the same interaction model. |
| D2 (Q5) | confirmed | Direct human observation and control from terminal and headless RPC clients from day one. No A.Y.A. changes in this item. | A bridge cannot assume the child's files and pane exist locally. |
| D3 (Q6) | confirmed | Only Pi execution on new targets. See D20 for sandbox selection from a chain definition. Leave local harness support intact. | AGY rejects live steering and model-chain attempts lack questions. |
| D4 (Q7) | confirmed | Optional spawn `host` resolves only configured aliases. Omission retains local behavior. Subsequent interactions address the child by name. | The caller cannot select arbitrary SSH destinations. |
| D5 (Q8) | confirmed | First slice of the same spec: pin behavior, extract local control operations, verify parity, and proceed only after the gate passes. | Avoid scattering target checks or mixing regressions with new behavior. |

D6 (Q9, confirmed, revised rounds 6 and 18): SSH children stay alive during a
configurable grace period (30 minutes by default, D21) after losing the parent control link.
Automatically reconnect while the parent survives a link drop; recover
missed activity and results without duplicating work. D50 distinguishes
this from restarting Pi itself. If the grace period expires, stop safely
on the target and preserve session state. Subsequent explicit continuation
starts a new Pi process with the same target session, not a replay of the task.
This is not process checkpointing. Do not start a second writer when status
is unknown. Preserve existing local shutdown semantics. This change to D6
does not impose an SSH lease on local sandbox children.

- D7 (Q1, confirmed): Show the actual child Pi terminal. Design the
  independent control mechanism together; see D11.
- D8 (Q2, confirmed): Configure a destination once by type and connection
  details (or sandbox image), not per directory. Supply the working directory
  separately at use time. See D12 for profile authority.
- D9 (Q3, confirmed): Allow public internet by default, with optional
  restrictions. See D14 for private reach and D16 for protocol scope.
- D10 (Q3, confirmed): Deny ambient host home, credentials,
  SSH agent and host-control sockets by default. No extra B7 model allowlist
  above the executing Pi's own configured access. Do not equate this with
  inheriting the host's authentication store.

- D11 (Q1, confirmed): Use option B with a Unix-domain control socket for
  every regular Pi child in this spec, including ordinary local launches.
  Separate terminal input from programmatic control. A remote bridge uses
  SSH or guest exec to reach the child-local socket. Keep durable records
  separate. Do not change Claude, AGY or autonomous chain transports here.
  [B8](../../backlog.md#b8-run-background-pi-children-without-tmux) captures
  C7 separately; B7 does not remove tmux.
- D12 (Q2, confirmed): Use the parent-authorized Pi profile (option D) with
  separate host and destination cwd (B addressing). Default listing stays
  parent-local. Keep checks pragmatic: validate declared grants and handle
  startup failures, not speculative probes for every dependency in prose.
  Do not silently substitute a same-named remote role.
- D13 (Q2, confirmed): Permit the top-level parent to select another trusted
  project's catalog via `profileFrom` on list and spawn, not arbitrary files.
  Nested children require explicit source and destination grants for these
  new powers, independent of the existing agent-name restrictions. No
  inherited right to switch sources or destinations by name.
- D14 (Q3, confirmed): Allow public internet and deny private networks by
  default. A host model service may need a narrowly configured exception.
- D15 (Q3, confirmed): The operating concern is smaller models straying
  from instructions. Contain effects, not text generation. Host Pi is
  the proposed execution model, with guest tools and explicitly trusted
  host integrations (D24). Do not promise that trusted host code is isolated.

- D16 (Q3, confirmed): Public web APIs, downloads and WebSockets meet the
  current need. Arbitrary outbound TCP/UDP is not required by default.
  Defer arbitrary TCP/UDP until a concrete need arises; see
  [B9](../../backlog.md#b9-revisit-non-web-sandbox-networking).
- D17 (Q12, confirmed, supersedes earlier target-only proposal): Prefer
  remote Pi's provider access for the selected model. When credentials
  are absent, relay inference to the parent Pi using its own provider
  access. Do not copy upstream keys or OAuth state. D44-D45 address
  sharing and the effect of disconnects. See [relay options](./research/target-options.md#round-18-inference-relay).

- D18 (Q13, confirmed): Reuse the same profiles, automatically restricting
  incompatible grants at launch. Report restrictions and refuse missing
  mandatory capabilities. Nested agents inherit the same sandbox and
  workspace with their own role permissions. No duplicate profiles. D20
  resolves the twin delegating to a reviewer. D26 defines compatibility.
- D19 (Q13, confirmed): Provide web_search and web_fetch to sandboxed agents
  authorized for web tools. Use the generic D24 policy, not name exceptions.
- D20 (Q14, confirmed): In sandbox mode automatically select the sole
  compatible Pi target of a chain profile, retaining its role and grants.
  Report the selected model. No AGY execution or provider fallback chain
  inside the sandbox. Leave ordinary local chain selection unchanged.
- D21 (Q16, confirmed): Default the SSH reconnection grace to 30 minutes.
  Test disconnect, reconnect, safe expiry and later explicit continuation.
- D22 (Q15, confirmed): No host exceptions or special execution paths
  hard-coded for particular web tools or providers in the subagent core.
- D23 (Q15, confirmed): Prefer existing Firecrawl-backed fetch
  for rendered Markdown rather than replacing it with a basic guest HTTP
  download. Browser-based app testing is a different use case.

- D24 (Q15, confirmed): Support operator-configured trusted host extensions
  and MCP servers, denied by default. The profile must also grant them.
  This covers an entire approved host integration, not just its named tools.
  D23 identifies the preferred fetch provider, not a hard-coded exception.
- D25 (Q17, confirmed): Include headless Playwright/Chromium in the initial
  development guest and require a real app interaction and screenshot
  retrieval test. No Patchright-specific requirement established.

- D26 (Q18, confirmed): Positive list only: supported guest operations,
  protected runtime controls and explicitly approved host integrations.
  Verify resolved identity before loading, including indirect capabilities,
  nested launches and resume. Project content cannot grant host exceptions.
  Omit optional incompatible grants with a diagnostic; reject unsafe or
  invalid identity, missing mandatory grants or unusable model/runtime.
  Never redirect a denied action to unrestricted host execution.
- D27 (Q10, confirmed): Gondolin is the local sandbox runtime. After the
  D5 parity slice, require a feasibility gate covering real guest browser,
  networking, nested isolation and recovery before relying on it. If proof
  fails, revisit the runtime; no silent substitution.

- D28 (Q11, confirmed): Offer snapshot and empty workspaces. Use a private
  working-tree snapshot by default for authorized project work and empty
  for scratch work. No live mounts. One workspace per sandbox delegation
  tree, not one copy per child. Ordinary SSH uses the target directory.
  See [usage evidence](./research/target-options.md#q11-workspace-usage).
- D29 (Q19, confirmed): Include a bounded Wolfram feasibility experiment
  in the future spec, not a production support requirement. Compare startup,
  a representative build and headless browser interaction against local,
  check resource use, disconnect behavior and cleanup. The inspected Linux
  arm64 target had no /dev/kvm; record emulation limitations or blockers.
  No unapproved installs, remote changes or live experiment in discovery.
  The local D27 gate remains mandatory even if the remote experiment fails.
  See [remote evidence](./research/target-options.md#round-9-remote-sandbox-feasibility).

- D30 (Q23, confirmed): SSH and sandbox profiles support standalone and
  lineage-only, not fork. Reject fork explicitly rather than copying the
  parent conversation or silently changing the mode. Existing local behavior
  stays unchanged. All nine global profiles inspected on 2026-12-27 omit
  session-mode, including both chains' Pi legs. The installed default is
  lineage-only (`pi-extension/subagents/index.ts:354-366,1303-1322`,
  `session.ts:67-82`, `test/test.ts:952,3907`). This is configuration
  evidence, not a claim about all past or project-specific runs.
- D31 (Q22, rejected): Automatic deletion of work after 24 hours.
  VM shutdown, SSH disconnect grace and deletion are separate events.
- D32 (Q20, confirmed): Project-root `.worktreeinclude` selects extra
  snapshot inputs such as ignored fixtures. See D35 for trust handling.
  The independent worktree skill request B40 was completed in
  library-of-alexandria at f7295c0.
- D33 (Q21, confirmed; timing revised by D43): Option A. Return a change
  summary and workspace reference. On request export a standard patch
  against actual starting contents and/or separate selected artifacts.
  No new apply tool, automatic edits
  to the original checkout, stashing, commits or merges. On host drift
  report affected paths and keep the output for explicit integration.
- D34 (Q22, confirmed): Retain private workspaces indefinitely until explicit
  removal. Stop unused VMs automatically when the whole tree is idle.
  Resume with the saved workspace, not a new copy. The main agent needs
  an explicit decommission/delete action when work is no longer needed.
  D39 defines autonomous cleanup authority.
- D35 (Q25, confirmed): Automatically honor project-root `.worktreeinclude`
  in a trusted Pi project without per-match approval. Ignore these extra
  inclusion rules in untrusted projects. Trust does not override host
  exclusions for secrets, Git metadata or out-of-root paths.
- D36 (Q24, confirmed): The creating parent session cannot be the exclusive
  owner. A replacement parent using the same or another Pi session file must
  be able to continue work, spawn children in the existing workspace, and
  decommission it when done. D37 settles adoption, not deletion authority.
- D37 (Q26, confirmed): Project-scoped by default. A replacement main
  session in the same trusted project can discover and adopt an inactive
  workspace. Cross-project access requires user authorization. Allow one
  active controlling parent at a time; recheck current permissions. Adoption
  does not implicitly grant access to another session's conversation.
- D38 (Q24, confirmed): The controlling main agent must be able to inspect,
  create, edit, move and remove files inside the sandbox and provide inputs
  to a working child without rebuilding the snapshot. An inbox or output
  volume is a suggestion, not a requirement. D42 defines the accessible
  files. D33 governs the export format.
- D39 (Q24, confirmed): An authorized controlling main agent may explicitly
  remove any inactive managed workspace in its project scope autonomously,
  whether or not work was exported. Do not require export or confirmation.
  Check identity and idleness again under exclusive control. Refuse an
  active or uncertain target, arbitrary deletion paths and descendant
  removal requests. No time-based deletion. Do not remove independent
  exports or the original checkout. Unexported work can be lost.
- D40 (Q27, confirmed): Do not store new sandbox workspace data in `~/.pi`.
  Keep durable work separate from settings. See D41 for layout.
- D41 (Q28, confirmed): Use the dgjalic XDG convention for new extension
  settings and data. Honor absolute XDG_CONFIG_HOME and XDG_DATA_HOME
  (defaults ~/.config and ~/.local/share), each under
  `dgjalic/pi-interactive-subagents/`. Separate persistent workspaces and
  independent exports. Keep Pi-owned paths and legacy status config
  compatible. Only disposable cache and live sockets use ephemeral storage.
- D42 (Q27, confirmed): Controlling parent has full file access to the
  private workspace even while the VM is off. No general guest filesystem
  access in this version. The original host checkout stays unmounted.
- D43 (Q29, confirmed): Export is an on-demand workspace management
  operation, not a spawn flag. Completion reports the result, change summary
  and workspace ID without generating a patch or copying artifacts. The
  controlling main agent can inspect, continue, export or remove later,
  including after authorized adoption. Allow re-export after further work
  against the protected original baseline. No prompt or mandatory export
  on removal.

- D44 (Q12, confirmed): Share relay capability across concurrent children.
  Do not launch a standalone inference proxy for each Pi process.
- D45 (Q9, confirmed): Both ends participate in reconnect for the same
  30-minute default grace, not two sequential windows. Direct inference
  may progress offline from the parent; relayed inference needs the parent
  route. Timeout preserves the session for explicit continuation under D6.

- D46 (Q30, confirmed): Only genuinely missing target provider access
  triggers automatic relay. Do not silently change accounts after an
  auth error, rate limit, quota or outage. See D47.
- D47 (Q33, confirmed): No explicit inference override field. Use the
  automatic rule only, including after a remote provider failure.
- D48 (Q32 F1, confirmed): When only the SSH link drops, Lunar can finish
  receiving the provider response and redeliver the complete response to
  the waiting remote Pi after reconnect. Do not regenerate or run a tool
  from a partial preview.
- D49 (Q32 F2/F3, confirmed with clarification): Use ordinary Pi retries,
  settlement, failure reporting and continuation. No special reconciliation
  workflow, injected recovery prompt, required state checks by the agent,
  or additional human intervention gate. The transport must not generate
  duplicate work: deduplicate responses in memory while connected or
  reconnecting. Report an interruption instead of replaying uncertain
  actions if that state is lost. No persistent inference ledger.
- D50 (Q31, confirmed): Reuse the existing parent session name registry
  with a validated SSH destination binding and remote session reference.
  No additional persistent run files, startup scan, automatic reattachment
  after parent process loss, or fresh-session SSH adoption. An explicit
  message in the resumed parent session checks liveness and steers a live
  child or resumes a stopped one. Refuse a second writer on unknown liveness.
  Keep D6 recovery for link loss and D37 sandbox workspace adoption separate.

- D51 (Q1, confirmed): Automatically cache the remote helper and controls
  so compatible SSH targets do not need a manual bridge installation or
  repeated transfer of unchanged code. Transfer when missing or changed.
  Keep runtime cache replaceable, independent of sessions and credentials.
  Retain the current fingerprint per component plus older versions only
  while in use by live or reconnecting children. Reclaim proven-unused
  old copies on subsequent connections. Do not retain version history.
  Cache runtime and skill content independently under the XDG cache
  convention. Check compatible Pi, tmux, runtime and profile prerequisites;
  no permanent service or automatic installation of missing software.
- D52 (Q34, confirmed): For append-mode launches on new destinations,
  Lunar resolves the trusted source project's APPEND_SYSTEM.md, otherwise
  the launching Pi's global default. Supply its text before the role,
  not a laptop path or a destination override. Keep the existing opt-out,
  prompt modes and saved prompt replay. No shared prompt cache.
- D53 (Q35, confirmed): Per-destination skill inheritance: inherit enabled
  global skills, select a subset, or disable ambient inheritance. Use
  inheritance for the user's trusted Wolfram and local sandbox targets.
  Preserve explicit profile selections and honor inherit-skills: false.
  Transfer actual approved content, including support files and shared
  dependencies, with working relative paths. Provide a read-only skill
  view for guest tools, not access to the agent directory. No implicit
  tool grants, credential transfer or dependency installation. See
  [portable instructions](./research/target-options.md#round-22-portable-instructions).

Handoff: library-of-alexandria spec/archive/261228-1348-support-worktreeinclude-in-the-worktree-skill/handoff.md - done

Out of scope: live mounts of the original project. Interactive sandbox GUI control is deferred to
[B10](../../backlog.md#b10-gui-control-inside-the-active-agent-sandbox).
D25's headless browser acceptance stays in scope.

D5 evidence: `pi-extension/subagents/index.ts` assumes local panes and files
in running state (752), steering (1830), answer acknowledgment and submission
(1939,2014) and watching (2851). Exercise split/detached launch, questions,
completion, restart, resume and RPC compatibility before adding new targets.
Use local regression and model-free integration checks; real model tests
require separate approval.

## Current frontier and resume state

The user confirmed the revised shared understanding on 2026-12-28,
including D10 and D23, after D51-D53. No consequential questions remain.
Next: run `/skill:to-spec 261227-1548-observe-and-steer-remote-or-sandboxed-subagents`
in this worktree. No implementation authorized by this discovery.

Rechecked source at `439843f`. Current profile paths and session references
are local (`index.ts:250,1345-1401,3975-3984`, `session.ts:67`); existing
children survive parent shutdown (`README.md:63`, `test/test.ts:9558,9812`).
The first slice preserves that local behavior. No completed slices or
frozen plan exist for this initial discovery.

Remaining evidence belongs to implementation: verify the chosen guest
image, provider and browser compatibility and enforcement at the local
feasibility gate. Verify bridge and relay compatibility across supported
Pi versions before promising remote support. The Wolfram experiment can report poor performance or
missing prerequisites without blocking local work. No VM, provider or
remote execution experiment was performed during discovery.

## Readiness for To Spec

- [x] Every consequential branch is resolved or explicitly out of scope.
- [x] Facts are distinguished from user decisions and hypotheses.
- [x] Requirements, constraints, and non-goals are clear.
- [x] Acceptance evidence and proposed test seams are defined.
- [x] The user confirmed shared understanding.
