# B7: options after round 2

2026-12-27. Illustrative proposals only, not current interfaces or decisions.
Sources: [terminal and discovery research](../../../../wiki/research/rpc-child-observation-and-isolation.md)
and [sandbox comparison](../../../../wiki/research/local-agent-sandboxes.md).

## Q1: One child, two ways to reach it

The user's pane idea is the shortest path to the real Pi UI. Use the same
destination-owned Pi in terminal and headless workflows. The local pane is
a viewer, not the owner. Examples of attaching to an already running session
named b7-42 with tmux installed on the target (illustrative, not launch scripts):

```text
ssh -t wolfram 'tmux attach-session -t b7-42'
gondolin attach <vm-id> -- tmux attach-session -t b7-42
sbx exec -it <box> tmux attach-session -t b7-42
```

A plain SSH command running Pi in the foreground has no reliable reattachment
point. For a VM, its owner must also survive the viewer. Keep target identity,
run ID and parent session identity distinct from editable labels and pane IDs.
No shell interpolation of task, profile or user input. Do not send control
input into a disconnected viewer or an interactive shell.

A small target-side adapter invoked over noninteractive SSH or guest exec
can reuse existing session, question, activity and completion records. No
permanent network listener or terminal scraping is implied. Local code must
not open paths supplied by a guest, or trust arbitrary output as host commands.
Limit reads to the selected run, validate events, and treat output as untrusted.
Native Pi input is useful for steering, but the pending question tool expects
an exact correlated answer. Do not assume typing ordinary text resolves it.
A parent control path must work without any viewer, and a human and parent
answer racing for one question must not both be applied.

D6 example: parent loses contact before the child finishes. Show connection
unknown, not stopped. Reopen that same parent: reconnect using the saved run
ID, replay missing transcript entries and reconcile completion once. Do not
restart the task or resend an ambiguous input. If the guest actually died,
report interruption rather than inventing a live process from a disk snapshot.
Recovery must retain the target's terminal result until the owner can collect it.
Distinguish reconnecting to a live run from a new turn in a finished session.

## Q2: Separate execution scope from the agent name

Illustrative target registry (not a proposed file format):

```text
wolfram        -> SSH alias wolfram, project /work/research
wolfram-api    -> SSH alias wolfram, project /work/api
sandbox-local  -> isolated guest, image-provided profiles
```

- Recommended: list locally by default, show eligible target aliases as a
  separate hint without network fan-out. A host-specific list resolves
  target-owned profiles under its configured default directory and trust
  policy. A sandbox can use an image catalog verified at launch; listing
  should not accidentally launch a model or execute untrusted project code.
  Report names, descriptions and eligibility, not raw definition files.
- If switching projects on one machine is common, add an explicit configured
  project selector to both list and spawn instead of multiplying aliases.
  Avoid changing local `cwd` semantics: local discovery uses the parent context,
  not the child's runtime directory. A profile cwd override must not silently
  switch the trust scope. An address is not a filesystem sandbox.
- Fully qualified strings only help aggregated displays. Dots are already
  legal. A literal local `wolfram.researcher` must not become a network call.
  Keep runtime name distinct from the host/profile pair and use existing
  name allocation. Never infer remote access from a matching local name.
- Intersect parent grants with explicit target grants and target trust;
  hidden is not authorization. Revalidate at spawn and report changed or
  unavailable targets rather than falling back locally. No credentials,
  parent chat history or local profile code should travel implicitly.

## Q3/Q10: Smallest useful proof before committing to a backend

The laptop reports macOS 26.4 arm64 and a Docker Desktop CLI. No sbx,
Gondolin, Apple container, Lima or Podman executable was found on PATH.
CLI presence is not proof of a running daemon. No benchmark or live test run.

Prefer one candidate, not a runtime matrix: a guest image containing Pi,
tmux and the extension, no ambient mounts or forwarded credentials, a bounded
private work directory and just the intended model API. Gondolin is promising
if a supervised owner can survive Pi restarts and the user's provider streams
correctly. Docker Sandboxes is the alternative if packaged detached lifetime
is the priority and effective per-sandbox settings can be proven without
altering other sandboxes. A plain Docker container with networking disabled
and a dedicated model relay trades a simpler runtime for custom mediation
and a shared kernel. No silent downgrade between boundaries.

Evidence to require before relying on any runtime:

- Positive: actual guest Pi TUI, resize, correlated answer, steering without
  a viewer, mock streaming inference, usable output and resource bounds.
- Negative: dummy home file, ignored project secret, host credentials and
  signing/control sockets absent. Deny unrelated loopback ports, private
  services, public egress, another child's data and non-inference endpoints.
  Use controlled fixtures; no real private infrastructure or tokens needed.
- Recovery: close the viewer, interrupt transport, restart the parent, finish
  while disconnected, reattach or recover the result without a duplicate.
  Distinguish stale aliases, destroyed guests and inability to check status.
- Refuse execution when policy cannot be established. Test teardown and
  retained-result handling separately. No production software, real model
  calls, installs or policy changes were made in this review.

## Round 3 clarifications

D7-D9 supersede the earlier fixed-directory and model-only recommendations.
The following alternatives are not decisions.

### Q1: Lifecycle separate from the viewer

- One-shot destination commands for status, input, and history use existing
  tmux and files but add repeated invocations and polling. Pasting into the
  editor conflicts with human drafts. An SSH failure does not prove child exit.
- A per-connection helper speaks newline-delimited records over SSH stdio or
  the guest execution channel. The helper is disposable; the target owns
  Pi, a run ID and recoverable records. No listening network service. Stream
  short state events, retrieve transcript pages on demand, separate control
  requests from the editor, and reconcile from a saved cursor after reconnect.
  Verify bidirectional streaming on the selected runtime. A local mailbox
  or private socket must still deliver requests into the interactive child.
- A long-lived target service can multiplex clients but needs its own
  deployment, permissions, updates and lifecycle. Defer unless justified.
- Existing evidence: `pi-extension/subagents/index.ts:2751-2790` consumes
  the question file before delivery. A disconnected parent cannot reconstruct
  outstanding questions from that file alone. The handler in
  `subagent-runtime-control.ts:227-255` correlates IDs and treats ordinary
  input as takeover. Check both direct human and programmatic inputs. A
  submitted steer is not confirmed consumption. Do not replay ambiguous input.

### Q2: Definition origin is not execution location

Separate host transport from execution cwd. With target-side discovery,
list and launch should use the same target trust context. A local role can
be portable when its prerequisites are available; revalidate model, skills,
extensions and tools rather than silently dropping them. A browser researcher
that expects project scripts, local site notes and an installed browser is
a counterexample to Markdown-only portability. A trusted catalog selector
can refer to another project without executing arbitrary definition paths.
Any file shorthand must resolve to the permitted canonical definition, not
bypass overrides or grant new authority. See `docs/agent-definitions.md:12-47`.

### Q3, Q10, Q11: Exposure and scope

Public web access can transmit anything readable by the worker. A private
workspace means a guest-only scratch directory populated with intended
inputs, not a private network. A read-only host mount still discloses files.
Access to a model service is separate from sharing a provider credential
store. If general TCP/UDP is required, reconsider the mediated HTTP model
before selecting a runtime. Do not infer server KVM access from CPU type.

## Round 4: Live control and portability

These are design options, not implementation instructions.

- Separate the native terminal viewer from machine control. The SSH/guest
  helper connects to the running interactive Pi over a target-local socket.
  It is not a host socket mounted in a guest. For host Pi controlling guest
  tools, the socket stays outside the guest. Keep the protocol narrow:
  status, literal steer, answer by question ID and, if selected, abort.
  No shell, arbitrary file reads, model keys or agent-wide socket access.
- Bind to a fresh run identity, not just a reusable path or display name.
  Use private storage outside the checkout; another process under the
  same OS identity is not isolated just by permissions. Do not treat
  guest-supplied paths or messages as host authority.
- A socket is live delivery, not recovery. Keep the parent run identity,
  transcript cursor, pending question state and final outcome recoverable
  without an active socket. On reconnect distinguish an unavailable helper,
  a running child and a recorded exit. No replay of ambiguous commands.
  Close stale listeners on child shutdown. Parent reload is not child exit
  (`pi-extension/subagents/index.ts:3332`, `subagent-runtime-control.ts:368`).
- Example acceptance: leave a human draft in the editor, deliver an exact
  answer without touching it, disconnect before the acknowledgment, then
  recover the accepted question ID without answering twice. Socket write
  success alone does not establish Pi acceptance or model completion.
  See installed Pi `docs/extensions.md:1651-1670` for direct steering and
  `test/test.ts:7959,8009` for today's answer confirmation/timeout contract.
- Parent selects the authorized definition, not an unrestricted Markdown
  file or a target-side override. A portable launch describes the role and
  logical dependencies, not parent absolute paths or secret material. A
  destination must resolve declared requirements without broadening access.
  Project-specific scripts are not implicitly transferred. Source selection
  cannot replace the existing nested name check (`docs/agent-definitions.md:321-335`).
- Installed Pi `docs/providers.md:8-20`: provider credentials can include API
  keys or OAuth state. Target-local login is not copying the parent store.
  A short-lived token is still readable by its recipient. A scoped inference
  proxy can retain the real key but grants usage and must remain reachable
  while disconnected. A tunnel owned by the parent alone cannot provide D6.
- Host Pi can contain accidental model actions only if every model-callable
  action is mediated. Explicit extensions are trusted executable grants
  (`docs/agent-definitions.md:284,323`). Check custom tools, MCP, nested
  spawns and host-side input/output paths as well as file and shell tools.
  Reject incompatible capabilities rather than silently running them on host.

## Round 5: Action boundary

2026-12-27, local static inspection. Operator-specific evidence, not a
guarantee about other users. No host configuration or credentials copied.
The installed extension's launch, activation and runtime-control sources
match this worktree at 439843f. Reviewed global profile frontmatter, enabled
package and MCP names, child launch/activation and the installed web tool.
No model, SSH, MCP or guest execution tests.

- `pi-extension/subagents/index.ts:1624-1651` starts with ambient extensions
  and built-ins disabled, adds the spawning extension only with a grant,
  loads selected MCP and extension tools, and finally activates capabilities.
  The parent session's tools are not automatically the child's. Check dynamic
  additions too (`subagent-capability-activation.ts:96-136`).
- The inspected general worker and twin allow nested delegation, including a
  desktop GUI operator. A child limited to guest file tools can still cause
  a desktop action via a less restricted descendant. The research profile
  lacks that spawn grant but also has host-side web and documentation tools.
  Some operator profiles explicitly require an external GUI controller. A
  controller for a separate desktop sandbox is not the selected guest.
- `rpiv-web-tools/web-tools.ts:357-390,546-606`: host-side URL checks and
  provider calls; large results can spill into host temporary storage.
  Not arbitrary file writes, but not governed by guest network policy, and
  spilled paths need not exist inside the guest. The inspected provider
  auth extension registers a provider, not a generic action tool.
- Installed Pi `docs/codemode.md:7,40`: QuickJS alone has no native host
  filesystem or networking, but its callable tools and models matter.
  All seven ordinary file, search and shell tools need guest implementations.
  Replacing bash alone, or replacing just the four tools in the upstream
  Gondolin example, is insufficient.
- Recommended first acceptance test: an explicitly compatible restricted
  role sees guest files but not a disposable host-only marker through read,
  search, listing, shell or indirect tools. It cannot grant itself nested
  local workers, GUI control, a host socket or arbitrary extra tools.
  Fail clearly on unsupported grants; no silent change to ordinary profiles.
- Web and unrestricted outbound connections both permit information to
  leave. Arbitrary protocols add direct non-web service access, unmediated
  transports and wider policy coverage requirements. A public/private
  destination boundary must hold independently of protocol, including DNS
  resolution and IPv6. See [runtime evidence](../../../../wiki/research/local-agent-sandboxes.md).
- D11 acceptance: exercise the same socket path for regular local and remote
  Pi children with an editor draft, correlated answers and stale/disconnected
  events after the D5 parity gate. Tmux-free background execution is B8.

## Round 6: Shared sandbox

Static review, 2026-12-27. Design options, not confirmed runtime behavior.

- The existing launcher passes allowed agent names and saves spawn grants
  for resume (`pi-extension/subagents/index.ts:1099-1143,1399,1628`).
  Auto-exit checks running children
  (`subagent-runtime-control.ts:291-296`, `test/test.ts:6538`).
  Current concurrency and children maps belong to one parent process
  (`index.ts:593-608,809-818`), not a whole sandbox. An inherited sandbox
  needs one owner and a binding checked on spawn, resume and reconnect.
  Do not release a live guest when an intermediate parent exits. Never
  fall back to local execution if the binding is gone. Check caps and
  shutdown across siblings. The existing per-run control socket is not a
  general VM administration API.
- Gondolin v0.15.0 [exec documentation](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/exec.md)
  describes concurrent commands in one VM. Separate Pi processes can
  share one guest through an owner, not a serializable in-memory VM object.
  Keep control handles outside guest commands. A read-only reviewer needs
  read-only operations against the same workspace, not a raw exec capability.
  A shared guest isolates the tree from the laptop, not siblings from each
  other. Treat files as mutable; coordinate the review after writes settle.
- The inspected twin grants review delegation but the reviewer and scout
  profiles each declare an AGY then Pi chain with read-only built-ins.
  Normal chains require two or more targets and a specific fallback contract
  (`docs/agent-definitions.md:155-222`). A sandbox-only explicit Pi selection
  is a proposed exception, not ordinary chain fallback. Preserve the role
  and read-only tools, surface the actual model, do not invent alternatives.
- Existing web extension source (`rpiv-web-tools/web-tools.ts:319-323,
  443-492,546-618`, `providers/openai-codex.ts:165-209`,
  `providers/firecrawl.ts:115-159`): Codex search uses Pi auth. Firecrawl
  handles search and fetch via separate service endpoints. Large bodies
  spill into a host temp file. Fetching via an external service is governed
  by that service's DNS and network access, not by the guest's rules.
  A host search adapter should expose only fixed authorized search operations,
  not general provider configuration or arbitrary URLs. A guest fetcher
  retains guest networking and storage; test redirects, large output and
  the absence of host paths or credentials in tool results. It may lose
  rendered content compared to Firecrawl. These adapters must not imply
  loading arbitrary host extensions. No live provider request was made.

## Round 7: One role, two execution contexts

- Use the same permitted name and role text. Example: the ordinary twin
  can delegate to desktop GUI profiles. A sandbox twin would see only
  allowed, compatible roles. It would have no path to a host desktop,
  even by direct name, resume, another host, or a deeper nested call.
  A reviewer sees the same guest files, not the twin's write grant.
  D20 selects the single Pi entry, not a full AGY-to-Pi fallback attempt.
  Reject an absent or ambiguous Pi choice rather than guessing.
- Proposed policy: approve trusted host integrations by exact package
  identity and entry point, also requiring the original profile grant.
  Deny unapproved extensions before loading. Merely filtering names after
  loading is insufficient: activation includes registered extension tools
  (`pi-extension/subagents/subagent-capability-activation.ts:48-78,119-154`).
  Host code can perform its own I/O. Review hooks and additional tools as
  well as the intended operations. No string matching on web tool names.
- Provider-specific [rendered Markdown](https://docs.firecrawl.dev/features/scrape) stays with the
  web extension. Its current host temporary files are not guest paths.
  Require a bounded result or explicit per-run artifact transfer, not
  opening arbitrary host paths from result text. Verify the fetch service's
  own private-destination and redirect policy before using it as a sandbox
  integration. No separate repository changes authorized by discovery.
- App testing means the app, test process and headless browser share the
  guest loopback. A guest shell can run tests; no desktop MCP or new Pi
  agent definition is inherently needed. A read-only reviewer does not
  acquire a shell for this purpose. Check DOM interaction, screenshot access
  and absence of access to an unrelated host service. See the [browser
  evidence](../../../../wiki/research/local-agent-sandboxes.md#browser-testing-inside-a-linux-guest).

## Round 9: Remote sandbox feasibility

2026-12-27. The proposed SSH target reported Linux arm64, four CPUs,
23 GiB total RAM and no /dev/kvm. The noninteractive SSH path included
tmux but not Pi, Node, Gondolin or qemu-system-aarch64. PATH absence does
not prove a missing installation. Read-only inspection only, no benchmarks.

Distinguish plain target-side Pi (needs no KVM), a locally accelerated
Gondolin guest, and a VM on an SSH target. For the latter, Linux arm64
QEMU without usable KVM uses software emulation. Treat browser and build
performance as unknown. A controller opening a daemon directly over SSH
loses its VM if the daemon's stdin closes. Hosting the controller alongside
the remote Pi process under an independent target-side owner could instead
keep the VM alive during D6's grace period. That is a different deployment
from local Gondolin or plain SSH. See [remote VM ownership](../../../../wiki/research/local-agent-sandboxes.md#remote-vm-ownership).
No deployment, performance or compatibility guarantee follows from this check.

[Gondolin files and mounts](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/vfs.md)
distinguishes guest storage, explicit live mounts and direct guest file I/O.
A private input snapshot need not expose the original directory as a mount.
Read-only live sharing still exposes file contents and subsequent changes.

## Q11 workspace usage

Source: user-requested Twin aggregate analysis of local Pi tool-call metadata,
2026-11-27 through 2026-12-26 UTC, reported 2026-12-27. Deterministic
sample of 25 child sessions across nine development projects, at most five
per project, from 116 qualifying sessions. Excluded this discovery project,
duplicate calls and inherited history. No raw session content retained here.

| Observed signal (categories overlap) | Sample | Wider cohort where reported |
| --- | ---: | ---: |
| Same working directory as parent | 22/25 | |
| Project-local reads or searches | 11/25 | |
| Project-local writes or edits | 18/25 | 84/116 |
| Source writes or edits | 9/25 | |
| Web research | 9/25 | |
| Web research plus project file operations | 6/25 | |
| Files previously written by parent | 6/25 | |
| Concurrent parent writes on files the child touched | 0/25 | 2/116 |

Moderate confidence. These are tool-call signals, not measured success or
a direct record of sandbox needs. Shell and codemode activity was not
inspected. Same-file overlap does not measure all live dependencies. Git
status was unknown. Earlier parent writes suggest a committed-only copy
may miss context, not that those files were demonstrably uncommitted.

Recommendation: one private snapshot per sandbox tree for authorized project
work, seeded from current working files rather than HEAD alone. Select any
needed untracked inputs explicitly. Keep empty mode for standalone work.
No writable live mount initially. Return a reviewable diff relative to the
initial snapshot and selected artifacts rather than silently writing back.
Revisit live sharing if concurrent dependencies become a real requirement.

## Round 11: Inputs and retention

2026-12-27. [Prior art and persistence constraints](../../../../wiki/research/local-agent-sandboxes.md#workspace-inputs-and-retention).
Options, not decisions except the rejection of a 24-hour deletion timer.

- A guest browser needs its own OS/architecture-matched browser and libraries,
  not the host's installation or cache. Fixtures, test scripts and synthetic
  data are different: they may be relevant even if ignored. Recommend an
  operator-approved per-project set of extra relative paths applicable to
  ignored and untracked input. No silent broadening by a project file, model
  request or symlink. Show extra paths and sizes before first approval;
  permit remembering the rule. Protect sensitive paths even if tracked.
  Do not assume detection of unknown secrets is perfect.
- Keep an immutable record of the launch contents and a private writable
  working directory shared by the tree. Stopping the last agent frees the
  VM, not the private project. Persist the folder independently of the
  original checkout, VM lifetime and transcript cleanup. Do not silently
  resnapshot a changed checkout on continuation. Disk usage is a cost;
  make it visible and support explicit cleanup with warnings for unexported
  work. This preserves project files, not arbitrary tools installed in the
  guest OS, processes or RAM.

### Q21: Return the worker's changes, not a second checkout

[Comparison](../../../../wiki/research/local-agent-sandboxes.md#returning-work-from-an-isolated-checkout).
The usage sample shows project writes but little evidence that live sharing
is necessary. Recommend returning a summary, one patch of source changes
and separate selected artifacts. Compute the patch against a protected
launch baseline rather than HEAD, the final host checkout, or a diff
supplied by the guest. Include added, modified and deleted source files;
identify excluded or oversized outputs rather than silently dropping work.
Keep generated files and media out of the default text patch. Empty mode
starts with an empty baseline.

Example: a tracked file is A at HEAD, B on the host at launch and C in
the sandbox at completion. Export B to C. If the host has since become D,
report drift and keep both copies. Do not automatically overwrite D, merge,
stash or partially apply. Before any later application, check touched paths
again including new-file collisions. An optional apply tool is a separate
decision. Treat outputs as untrusted data and never execute returned hooks.

## Round 14: Parent file access

[Host-side file access](../../../../wiki/research/local-agent-sandboxes.md#workspace-inputs-and-retention)
is distinct from mounting the original project. Give the controller a view
of the same isolated working files as the child, not a second copy to sync.
The workspace ID scopes operations; the host resolves destinations safely
and must not follow guest-supplied links outside the workspace. A child
request does not by itself authorize a host file transfer.

Example: a worker asks for a fixture. The parent supplies it to the private
workspace, then answers the correlated question. The child sees the file
without a restart. Separate incidental inputs and output staging from patch
scope. Coordinate simultaneous edits, check for intervening writes and
report conflicts rather than overwriting them. Preserve D33's original
baseline. A reviewer still only gets its own read permissions.

An outbox is staging, not preservation. Copy selected output to independent
parent-controlled storage and verify before cleanup. Never infer that a
workspace is disposable merely because the parent read a file. Verify
same-project takeover, stale controller denial, cross-project approval,
guest-visible edits, persistence after VM stop, and exports after removal.

## Round 15: Storage

2026-12-28. [XDG conventions and existing locations](../../../../wiki/research/local-agent-sandboxes.md#storage-lifetimes).
The operator's configuration, data, state and cache variables use the
standard home-relative locations; XDG_RUNTIME_DIR was unset. Wayfinder's
configuration and state files exist under the documented dgjalic namespace.

Proposed layout: use the XDG config and data roots, each followed by
`dgjalic/pi-interactive-subagents/`. Within data, keep the writable
`workspaces/<id>/workspace/` separate from its baseline and metadata.
Keep exported packages under a separate `exports/<id>/` tree. Only the
working copy is exposed as the guest's project. No mount of the entire
data root. Avoid new state in the extension checkout or Pi agent directory.
Socket storage is ephemeral and needs a short private fallback. Keep
existing profile discovery, session history and legacy config unaffected.

A scratch run can end with only a conversation result. Do not confuse
skipping export at completion with deleting the private workspace. D39
requires a specific removal action even in the absence of desired outputs.

## Round 18: Inference relay

[Pi provider and transport evidence](../../../../wiki/research/rpc-child-observation-and-isolation.md#pi-inference-is-not-session-rpc),
2026-12-28. D17 replaces the earlier assumption that SSH never relays.

Design recommendation, not an implemented protocol:

- Prefer target-native inference. Preflight the chosen model/provider in
  the target Pi context without sending secrets or probing via a paid call.
  A configured provider with a failed credential or failed API call is not
  the same as absent credentials. An unknown model is not a request for a
  different one. Fail clearly if neither side can serve the selected model.
- Use one logical request handler in the parent extension, no HTTP listener
  per run or system-wide credential service. A remote provider adapter sends
  inference messages over the existing authenticated duplex control path.
  Keep separate IDs and bounded streams per run/request, preserve control
  responsiveness, propagate cancellation, and scope requests to a live
  authorized target, child and model. The adapter needs a valid Pi provider
  registration and local relay authorization distinct from vendor secrets.
  Reject arbitrary endpoint, credentials, headers, environment and raw
  provider options. Use the parent's trusted model registry, not parameters
  supplied by a child. Only the child executes its own returned tool calls.
- Model context including prompt and tool outputs traverses Lunar for relayed
  calls, without inserting the child transcript into the parent conversation.
  Relay access consumes the parent's provider budget. Never log credentials
  or raw payloads. Treat the remote host as trusted to run this child, not
  to access the parent's tools, other runs or general network services.
- Reconnect the controller independently of the visible terminal. A live
  remote process can retry the local bridge and re-register over a restored
  session. Reverse dialing requires separate reachability and authentication.
  Distinguish an unsent call, a retained final response and a lost partial
  stream. A transport reconnect cannot alone resume vendor-side generation.
  Prove the 30-minute deadline with an injected clock on the target.
- Future feasibility checks: remote credential present, absent, broken and
  exhausted; missing parent provider; two overlapping children; cancellation,
  bounded output and sanitized errors; parent restart, loss during streaming,
  no duplicate actions, expiry and same-session continuation. Use fake
  providers first. Verify the supported Pi versions and native provider
  compatibility before relying on this proposed adapter.

## Round 19: Disconnect cases

Design alternatives pending Q31-Q33. The bidirectional control bridge in
D11 is an application channel over SSH, not a Wolfram-initiated SSH login,
an always-on listener on Lunar, or an already implemented component.
Today's `pi-extension/subagents/index.ts:3312-3355,3975-3984` starts with
a fresh context, clears watchers on shutdown and looks up child names
under a parent session. No automatic remote discovery follows from that.

- Persist intent before launch and reconcile by stable run ID, host binding
  and controller identity. A restart during launch must not duplicate it.
  The remote owner, not the SSH client or parent memory, enforces D21.
  A newly opened Pi needs a project-scoped recovery index and authorized
  takeover, not a scan of all hosts. A new controller excludes the old one.
- SSH drops with Lunar alive: read the provider stream to completion if
  possible. Keep a bounded, private final response by run and request ID
  through acknowledgment or recovery expiry. A remote partial is a preview,
  not a second message. Replay the final result once, not every text delta.
- Parent process lost: a saved final can be recovered on restart; if the
  provider finished but nothing was saved, transport reconnection alone is
  insufficient. Check for provider retrieval only when supported. A fresh
  inference can cost again and differ. Include native Pi retries in the
  retry budget. Distinguish provider-side tool effects from child tool calls.
- Receipt lost: check the remote acceptance record and child transcript.
  Never repeat accepted work. A crash during a tool can leave its effects
  uncertain; request intervention rather than promise exactly-once I/O.
  Exercise each race with a fake streaming provider and counted tool calls.
- If a user chooses to use the parent's account despite configured remote
  access, select it deliberately before dispatch. Never change identity
  midstream or treat remote host unavailability as a model auth problem.

## Round 20: Minimal remote state

Revised proposals pending Q1, Q31 and Q32, replacing the more elaborate
restart proposal from round 19. See [local Pi behavior](../../../../wiki/research/rpc-child-observation-and-isolation.md#explicit-loading-and-local-failure-recovery).

- For an authorized SSH alias, check noninteractive access to a compatible
  Pi runtime, tmux and necessary target dependencies. Stage a self-contained
  helper and explicit child controls in a private location over SSH, with
  cleanup after exit or restaging on resume. Do not require manual bridge
  installation or leave a permanent service. Do not silently install missing
  software. Test a host without a global subagent extension and a profile
  with missing dependencies separately. Not proven on a live remote host.
- Keep the existing per-parent registry lifetime. A tagged remote entry
  needs a validated destination binding and a stable remote session
  reference, not a local path to open. Re-check the binding and permissions
  before use. Validate legacy entries separately. Store no tokens, response
  fragments, retry timer, or continuously updated progress in this entry.
  Retain ordinary session and resume metadata remotely. No independent
  run ledger. Preserve the active remote owner's disconnect deadline.
- While both endpoints survive, keep a request ID, unacknowledged final
  and duplicate suppression in memory. Wolfram asks for outstanding R42;
  it need not rerun inference. If the receipt alone was lost, an already
  accepted response does not trigger a second action. If either endpoint
  loses this state, abandon automatic replay. A request ID is not a
  session ID or evidence of a past side effect.
- After parent process loss, an explicit same-session message can recheck
  the target. Steer a confirmed live child, or when confirmed stopped
  resume the session with a request to inspect its last work and continue.
  Do not assume a remote crash means a command did or did not finish.
  Check observable state first and preserve unrelated approval rules.
  No mandatory human gate for ordinary generation failures.

## Round 22: Portable instructions

2026-12-28. [Source evidence](../../../../wiki/research/rpc-child-observation-and-isolation.md#prompt-and-skill-lifetimes).
The operator's global append file is a symlink; current global skills use
links into managed skill storage. None of the nine inspected global profiles
explicitly selects skills. The seven flat Pi profiles use the default
ambient inheritance. A declared-only policy would omit familiar skills.
Two global roles use model chains with separate field restrictions. The
global skills tree was about 1.6 MiB on disk following links, not a transfer
estimate. No personal instructions or skill content copied into this item.

Proposals:
- Send resolved append text at spawn as private per-session data, not a
  pointer to a laptop symlink or a shared runtime bundle. Reuse the saved
  text when resuming. Preserve opt-outs and replace/task semantics.
- Select only authorized skill roots. Stage actual files and required
  support directories, not bare symlinks or arbitrary host trees. For
  example, quick-plan and grill-with-docs reference a sibling lor-shared.
  Respect disabled discovery and target grants; stable paths should work
  for both Pi and the child's file tools. On a local guest, give tools a
  read-only skill view separate from the writable workspace. Do not mount
  the host agent directory. Scripts still need the target's dependencies.
- Keep reusable code separate from skill assets, role prompts, tasks and
  credentials. Use the existing XDG cache convention. Publish complete
  versions atomically. Concurrent identical launches should reuse one copy.
  Never evict active or reconnecting versions; clean obsolete, proven-unused
  content on later use. A cache miss is recoverable by restaging from a
  trusted source. Check two overlapping launches around a skill update,
  nested spawn after update, disconnected users, permission revocation,
  resume, and failure without unrestricted fallback.
