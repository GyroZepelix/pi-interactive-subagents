# RPC child observation and sandbox boundaries

Source review 2026-12-27. Paths below are relative to the named local repositories.
These are examples of consumers, not extension requirements. No runtime probes were run.

## What the status record provides

In pi-interactive-subagents at `439843f`, RPC v1 reports running names, state, and
optional session file paths. Result notifications report success or failure.
The status record contains neither a transcript nor a remote control channel
(`pi-extension/subagents/index.ts:857,1015`, `test/test.ts:9679`).

- A.Y.A. (pi-voice-assistant, HEAD `4fad8ee`) treats the presence of a session
  path as a transcript capability. It reads that file on the bridge host. To
  stop a child it matches the canonical path against tagged panes on the local
  private tmux server and kills matching panes. A foreign path would not confer
  either capability (`bridge/src/subagents.ts:61,138,177`).
- Blacksmith (sdlc-research, HEAD `991a2fe`) consumes status and result events,
  validates the child path and runs a bounded tail reader inside the sandbox.
  It advances a line cursor and scrubs known run tokens before recording entries.
  Run and child streams expose stored events. Default ingestion is every ten
  seconds, not live terminal output. The service cancels interactive RPC dialogs.
  Transcript access alone therefore does not demonstrate human steering.
  See `server/sandbox/pi-rpc.ts:94,325,333,544,799`,
  `server/api/run-routes.ts:100,179`, and the redaction and dialog assertions in
  `tests/sandbox/pi-rpc.test.ts:259,273`.

## Terminal attachment and programmatic control

Prior art reviewed 2026-12-27. These are independent capabilities, not
evidence of an integrated solution:

- [OpenSSH](https://man.openbsd.org/ssh) allocates a terminal with `-t`.
  [tmux](https://man.openbsd.org/tmux) keeps the session alive after a client detaches.
  [pi-remote](https://github.com/saphid/pi-remote) runs the agent inside remote tmux, supports
  detached launches, and reuses a deterministic session for a saved Pi
  conversation rather than opening another writer. This addresses attachment,
  not durable result delivery. A terminal also conveys control sequences;
  [tmux clipboard behavior](https://github.com/tmux/tmux/wiki/Clipboard) depends on client settings.
- [pi-rpc-socket](https://github.com/lukastk/pi-rpc-socket) demonstrates literal control messages to
  an interactive Pi using a session-specific Unix socket. It distinguishes
  submission from completion and does not broadcast all human-typed turns.
  Pi's separate RPC mode consumes JSON on stdin/stdout (installed Pi
  `docs/rpc.md:3,56`), not terminal input.
- In this repo at `439843f`, the parent polls local signals, not pixels alone
  (`pi-extension/subagents/index.ts:2751,2851,3018`). The interactive
  child requires a correlated answer to resolve a pending tool; ordinary
  text goes through normal Pi input (`subagent-runtime-control.ts:227-255`).
  Visible output, an answer acknowledgment and a recoverable transcript are
  different kinds of evidence.

## Pi inference is not session RPC

Local SDK source review 2026-12-28. Paths below are relative to the installed
`@earendil-works` package directory (Pi 1.10.0 unless noted). These are SDK
capabilities, not a feature already provided by this extension.

- `pi-coding-agent/docs/rpc.md:3,56` describes a session protocol. In contrast,
  `pi-agent-core/dist/proxy.js:25-174` implements a model-stream client that
  posts to a bearer-authenticated HTTP endpoint at `/api/stream`, consumes
  event data and treats premature EOF as an error. It is not a server or a
  resumable SSH transport. Its request includes a model and options such as
  headers; those fields are not an authorization boundary.
- A custom provider may implement streaming
  (`pi-coding-agent/docs/custom-provider.md:5-26`, `docs/extensions.md:2115-2127`).
  The model registry can perform provider-authenticated inference including
  extension providers (`docs/extensions.md:1218-1224`,
  `dist/core/model-registry.js:63-75`). The SDK provides an assistant event
  stream constructor (`pi-ai/dist/utils/event-stream.d.ts:22-29`).
  A custom callback alone does not solve authentication: model selection and
  request preparation check provider access before calling it
  (`pi-coding-agent/dist/core/agent-session.js:1811-1827`,
  `dist/core/model-runtime.js:467-498,533-536`).
- Configuration status is not a successful provider request. Pi 1.10.0
  distinguishes an unresolved stored credential from no credential with
  `source: "stored"` even when `configured` is false
  (`pi-coding-agent/dist/core/model-runtime.js:452-465`). The repository's
  Pi 1.1.0 development install reports stored credentials as configured
  (`dist/core/model-runtime.js:436-445`). Test supported versions; neither
  a false flag alone nor a failed model call proves a missing account.
- The standard Pi 1.10.0 agent loop streams partial updates, then awaits
  the final assistant message before dispatching its tool batch. It skips
  tool execution on abort or error and handles length-truncated calls
  separately (`pi-agent-core/dist/agent-loop.js:146-170,278-337`). This
  says nothing about actions performed by a provider or a prior turn.
  Pi also has session-level retries (`pi-coding-agent/dist/core/agent-session.js:879-885,1647`).
  Recovery outside the SDK needs to account for those retries.
- [OpenSSH connection sharing](https://man.openbsd.org/ssh_config#ControlMaster)
  can reuse one connection for multiple sessions. Reusing an SSH connection
  does not redial a broken transport, restore application state or resume
  a provider's unfinished generation.

## Explicit loading and local failure recovery

Source review 2026-12-28, installed Pi 1.10.0 and this repo at `439843f`.

- Pi permits explicit extension paths even with discovery disabled
  (`pi-coding-agent/docs/cli.md:198-201`). Its loader maps Pi libraries,
  TypeBox and TUI imports; arbitrary dependencies are not provided this
  way (`docs/extensions.md:155-184`, `dist/core/extensions/loader.js:21-30,519-520`).
  This does not transfer files to another machine. The package here uses
  sibling sources and Pi peer dependencies (`package.json:19-23`,
  `pi-extension/subagents/subagent-runtime-control.ts:15-32`).
- At launch the local parent records the runtime name and Pi session
  location in a per-parent `subagent-registry.json`, before completion
  (`pi-extension/subagents/index.ts:3642-3656`, `session.ts:418-440,474-498`).
  A restarted parent does not automatically receive orphan results. By-name
  messages check for a live pane before resuming the saved session and
  revalidate the saved loadout (`README.md:63`, `index.ts:4166-4191`).
- Auto-exit Pi children allow normal retries before settlement. A settled
  provider error is reported to a watching parent. A lost pane is a distinct
  interruption, not an ordinary final message. See
  `subagent-runtime-control.ts:267-325`, `index.ts:2877-2890,3677-3699`
  and tests at `test/test.ts:6409,6488,8368,8599,9558`.

## Prompt and skill lifetimes

Source review 2026-12-28, installed Pi 1.10.0 and this repo at `439843f`.

- For a new Pi append-mode launch, the extension selects one default:
  trusted child-cwd `.pi/APPEND_SYSTEM.md` if present, otherwise the child
  agent directory's file. It captures the text unless opted out, and
  emits the saved default before the role (`pi-extension/subagents/index.ts:1260-1270,1379-1399,1615-1621`,
  `test/test.ts:3685-3816`). The saved text is independent of later edits.
- Pi reads skill files for discovery, but its model-facing list includes
  names, descriptions and locations, not the entire skill bodies
  (`pi-coding-agent/dist/core/skills.js:208-308`). It can read a file
  again on explicit invocation (`dist/core/agent-session.js:1871-1895`).
  References and scripts can be used after that (`docs/skills.md:11-45`).
  Overwriting or removing a directory while a child runs can therefore
  change what it reads or break a later lookup.
- This repo's version 3 loadout records selected skill paths and inheritance,
  not a copy of every file. Resume validates canonical paths. The current
  CLI adds explicit skills even when ambient discovery is suppressed
  (`pi-extension/subagents/index.ts:1537-1543,1630-1635`,
  `test/test.ts:5715-5775`, Pi `dist/core/resource-loader.js:447-451`).
  Discovery does not install dependencies or confer executable permissions.

## How other tools scope names

- [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/troubleshooting#_connect-to-a-remote-host-from-the-terminal) supplies host and project directory
  separately. [ACP session listing](https://agentclientprotocol.com/protocol/v1/session-list) filters by absolute working
  directory. ACP lists sessions, not profiles.
- [rclone aliases](https://rclone.org/alias/) can name a remote subdirectory. A shortcut
  is not a permission boundary.
- [MCP tool naming](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) scopes uniqueness to a server and advises
  disambiguation on aggregation. A server-reported name is not necessarily
  unique. Prefixes need not be part of a native name.
- In this repo, dots inside profile names are valid (`agents.ts:199`).
  Both list and spawn use the active trusted context, not the spawn's
  optional working directory (`index.ts:250,284,3399,3818`). The nearest
  trusted project overrides globals before name filtering
  (`agents.ts:1931-1956,2050-2055`). A listed profile is not a prediction
  of what a child launched in another directory can itself discover.

## What sandbox checks prove

Blacksmith constructs a Podman profile with named volumes and limited read-only
bind targets. Its argument checks reject privileged mode, host namespaces and
container-control sockets. The model and Git proxies use a per-sandbox gateway
that scopes run tokens to the issue. This socket is not a container-control socket.
See sdlc-research `server/sandbox/profile.ts:147-193`,
`tests/sandbox/profile.test.ts:70-87` and `server/sandbox/gateway.ts:1-15`.

Checking launch arguments is different from proving what a worker can reach.
Blacksmith's local harness explicitly cannot prove its production private-network
blocking because that depends on host firewall rules
(`wiki/conventions/sandbox-manager/local-proof.md:7`). Do not transfer a network
isolation claim from that deployment to another runtime. The [local sandbox
comparison](./local-agent-sandboxes.md) distinguishes those boundaries.
