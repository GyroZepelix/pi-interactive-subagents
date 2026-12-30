# Dream learnings: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents

Work item: `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`

> Historical snapshot: this ledger records what Dream retained at each Gamemaster checkpoint. Current source, plans, verification, outcomes, and current dynamic destinations remain authoritative.

<!-- dream-checkpoints:start -->

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/01.01

Date: 2026-12-28
Dream log: [2026-12-28-2101-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-28-2101-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Local launch and control

- **Exact written text:**

```markdown
| `pi-extension/subagents/local-launch.ts` | Surface selection, shell delay, pane tagging, local artifact paths and Pi spawn/resume script submission after preflight in `index.ts`. |
| `pi-extension/subagents/local-control.ts` | Local run handles, pane input, activity and question sidecars, exit polling and Pi transcript reads. Acknowledgment decisions and parent delivery stay in `index.ts`. |
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/map.md:7` "launch/resume orchestration, watchers, widgets, and message renderers." - The entry point still orchestrates; the map now identifies both I/O modules.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Traced both imports through launch, steering, polling and resume.
- **Expected future benefit:** Locate local I/O changes without moving policy into transport code.
- **Why this tier:** The boundary belongs in the module map, not a general convention.

### Continuation result scope

- **Exact written text:**

```markdown
- For a local Pi resume, capture the nonblank JSONL line count before launch with `resumeCursor` and use `readResumeMessage` for the continuation summary. The full-session watcher can see a previous answer even when this run exits without new output (`pi-extension/subagents/local-control.ts`, `pi-extension/subagents/index.ts`, `test/test.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:5` "Pi session JSONL files are authoritative for conversation entries and result summaries" - The file alone does not distinguish runs.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The same-name resume fixture exited 7 without repeating the prior success before and after extraction.
- **Expected future benefit:** Keep stale answers out of continuation results when changing watchers.
- **Why this tier:** This rule concerns Pi transcript replay, not all harnesses.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/01.02

Date: 2026-12-29
Dream log: [2026-12-29-1040-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-29-1040-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Detached pane lookup

- **Exact written text:**

```markdown
- **Keep a UTF-8 locale in isolated tmux tests.** With `env -i` on macOS, set `LC_ALL=en_US.UTF-8`. Without it, tmux 3.8a emitted underscores instead of tabs in `list-panes`, so `findLiveTaggedPane` reported a live detached pane as absent (`pi-extension/subagents/tmux.ts`, `test/integration/tmux-surface.test.ts`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:19` "the detached private-server cases also run under `env -u TMUX -u TMUX_PANE`." - It does not cover locale loss under full environment isolation.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The controlled locale comparison changed missing tags to successful lookup; both suites then passed.
- **Expected future benefit:** Avoid mistaking a delimiter change for an orphan detection regression.
- **Why this tier:** A reproducible test environment failure specific to tmux.

### Guest proof entry point

- **Exact written text:**

```markdown
| `node prepare.mjs` then `node proof.mjs` per [Gondolin setup](../../test/integration/gondolin/README.md) | Manual Apple Silicon guest isolation, shared files, Chromium and fresh-VM reopen. Outside the integration test glob. | Obtain approval for native SDK installation, image and guest downloads, public HTTPS and cleanup. Use only a disposable directory and synthetic workspace. |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:20` "Model-consuming, time- and cost-bearing; requires explicit approval." - The guest proof has separate native installation and network gates without a model call.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The package glob excludes these scripts; the approved isolated run exercised both.
- **Expected future benefit:** Distinguish ordinary integration results from real guest evidence and obtain setup approval first.
- **Why this tier:** The entry point belongs with verification tiers, not production architecture.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/02.01

Date: 2026-12-29
Dream log: [2026-12-29-1104-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-29-1104-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Control module boundaries

- **Exact written text:**

```markdown
| `pi-extension/subagents/local-control.ts` | Local run handles, Pi submission results, legacy pane input, activity and question sidecars, exit polling and Pi transcript reads. Parent orchestration stays in `index.ts`. |
| `pi-extension/subagents/pi-control-binding.ts` | Exclusive session claim, private runtime paths, endpoint identity checks and run-specific cleanup. |
| `pi-extension/subagents/pi-control.ts` | Unix socket listener and client, frame limits, duplicate suppression and receipt validation. |
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/map.md:9` "Acknowledgment decisions and parent delivery stay in `index.ts`." - The local adapter reports socket results and the protocol validates receipts.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Traced submitPiInput through sendPiControl and the child listener.
- **Expected future benefit:** Locate identity checks separately from receipt and tool-result handling.
- **Why this tier:** These are module responsibilities.

### Architecture routing

- **Exact written text:**

```markdown
- [Messaging and resume](./architecture/messaging-and-resume.md): regular Pi socket control, legacy terminal input, `ask_question` correlation, `subagent-registry.json` resume, and model-chain ownership handoff.
```

- **Destination and classification:** `wiki/architecture.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture.md:10` "live tmux message transport" - The route must distinguish Pi control from terminal input.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Fresh and resumed Pi steers reached the socket without using the editor.
- **Expected future benefit:** Direct transport work to the correct architecture section.
- **Why this tier:** This changes the architecture map.

### Pi control and receipt semantics

- **Exact written text:**

```markdown
- Resolve the session-unique name to a run. Regular local Pi launches and resumes, including legacy loadout replay, use a private Unix socket. The child submits multiline text through `pi.sendUserMessage` with `deliverAs: "steer"` and template expansion off. The tmux editor stays independent. Autonomous chain attempts do not open this channel (`pi-extension/subagents/local-launch.ts`, `pi-extension/subagents/subagent-runtime-control.ts`).
- Each connection carries one versioned command of at most 64 KiB. Match run and command IDs in the receipt. The child rejects duplicate IDs without evicting earlier ones. Ordinary Pi steers, active or waiting, report `submitted`; only an accepted answer reports `delivered`. A missing or mismatched receipt after writing is `unconfirmed`, not permission to retry (`pi-extension/subagents/pi-control.ts`, `test/integration/pi-control.test.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:5` "Generic steering trims and flattens multiline text" - Socket input preserves multiline content and ordinary submission is distinct from answer delivery.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The real CLI kept its draft. The lost-receipt fixture recorded one dispatch and rejected the repeated command ID.
- **Expected future benefit:** Avoid editor interference and false delivery reports.
- **Why this tier:** These are the Pi wire and dispatch contracts.

### Pending question ownership

- **Exact written text:**

```markdown
- Running AGY children reject `subagent_message` before pane transport because headless one-shot active steering is unsupported. Claude still reports terminal submission, not consumption (`pi-extension/subagents/index.ts`).
- `ask_question` keeps its tool promise pending after atomically writing a strict versioned `.ask` request with a unique ID. The watcher announces the request but leaves it for the socket child to remove on acceptance or cancellation, so parent replacement does not erase it. While waiting, the child rejects ordinary socket steers and contains private editor envelopes. It writes the matching ID acknowledgment and clears the pending record synchronously before resolving the tool, without queuing a user turn. Pi can request the model again only after that tool result, continuing the same run. Each child allows only one pending question: the tool guidance tells the child to combine every open question into one call numbered Q1, Q2, ... and to make a later call only for a question that depends on an earlier answer, and a concurrent second call is rejected with a message to combine the questions into one call. Batching therefore stays inside one call and does not weaken the single-pending guard (`pi-extension/subagents/question-protocol.ts`, `pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/index.ts`, `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/plan.md`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:11` "A protected first-loaded input handler contains malformed" - Socket children retain the request and do not accept terminal envelopes.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** An aborted watcher left the request available to a replacement parent. Only one racing answer won.
- **Expected future benefit:** Keep stale and competing answers out of the model input queue.
- **Why this tier:** The single-question rule belongs with Pi messaging.

### Completion tag variants

- **Exact written text:**

```markdown
10. Completion signals, in per-tick priority: the Pi `${sessionFile}.exit` error sidecar, the Claude Stop-hook sentinel file, then the per-launch exit-code file under `artifacts/<parent-session-id>/subagent-done/` (`<launch-id>.socket.code` for regular Pi spawn and resume, `<launch-id>.code` otherwise). Every Pi, Claude, and AGY launch or resume script writes that exit-code file (temp file plus rename, through `completionSuffix`) after the child process exits; the watcher samples it before checking the other two files, then reads and deletes it. The terminal `__SUBAGENT_DONE_<code>__` echo remains only as a fallback, captured with `capture-pane -J` so wrapping cannot split it. Screen text alone is unreliable: a pane narrower than the marker wraps it, and a later resize can make the shell prompt redraw erase it (`pi-extension/subagents/local-launch.ts`, `pi-extension/subagents/tmux.ts`, `pi-extension/subagents/index.ts`, `pi-extension/subagents/agy.ts`).
```

- **Destination and classification:** `wiki/architecture/spawn-and-completion.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/spawn-and-completion.md:14` "then the per-launch exit-code file" - The basename also identifies socket launches.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Compared both script builders with tag parsing and the killed-child fixture.
- **Expected future benefit:** Keep completion sampling and orphan classification consistent.
- **Why this tier:** This is a launch-script detail.

### Runtime storage boundary

- **Exact written text:**

```markdown
- Durable state stays in Pi session and artifact directories, not a project database. Regular Pi also claims `<session>.control` beside the session and uses private runtime storage for its socket and owner record, with a short per-user fallback when `XDG_RUNTIME_DIR` is absent or too long (`pi-extension/subagents/session.ts`, `pi-extension/subagents/pi-control-binding.ts`).
```

- **Destination and classification:** `wiki/overview.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/overview.md:16` "Runtime state is file-backed under Pi session and artifact directories" - The socket and owner record use a separate runtime root.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Verified the private endpoint with and without XDG_RUNTIME_DIR.
- **Expected future benefit:** Distinguish live control files from durable replay data.
- **Why this tier:** This is the high-level storage boundary.

### Orphan identity and recovery

- **Exact written text:**

```markdown
- **Check ownership before resuming a registered name.** `guardLiveOrphan` checks pane tags on the attached and private servers. A live match needs the canonical session or state path, a non-dead pane and no completion file. A shell can outlive its child. Unknown pane liveness blocks resume; a live AGY orphan refuses steering. An earlier parent's result is not forwarded to the replacement (`pi-extension/subagents/index.ts`, `pi-extension/subagents/tmux.ts`).
- **Check the Pi claim even without a visible pane.** Match the canonical session, runtime, run and any live pane marker. Verify private ownership, live PID and socket identity before sending. A broken claim is not a legacy signal. A confirmed dead owner permits run-specific cleanup, not sending the same request to a new process. Continuation requires another explicit request and safe replay (`pi-extension/subagents/pi-control-binding.ts`, `pi-extension/subagents/index.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:45` "A live Pi or Claude orphan is steered" - A live pane alone is not sufficient evidence for either socket or legacy control.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Restart tests refused mismatched markers, session IDs and substituted sockets. Cleanup did not affect a successor.
- **Expected future benefit:** Prevent accidental terminal fallback, stale delivery and concurrent writers.
- **Why this tier:** This rule protects local resume.

### Terminal input and confirmation boundaries

- **Exact written text:**

```markdown
- Never pass live text through shell arguments. Regular Pi uses `submitPiInput`, never an editor fallback. For Claude or a positively identified legacy orphan, flatten ordinary messages, load a UUID-named tmux buffer through stdin, paste with negotiated bracketed framing and deletion, then send Enter separately (`pi-extension/subagents/local-control.ts`, `pi-extension/subagents/tmux.ts`).
- Neither a socket write nor unrelated activity confirms delivery. Require the exact command receipt for socket control. A successful tmux submission does not prove consumption. Never automatically replay or kill after an ambiguous timeout (`pi-extension/subagents/pi-control.ts`, `pi-extension/subagents/index.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:52` "Live Pi and Claude messages are not shell commands." - Only verified legacy or Claude input takes the terminal path; socket receipts replace activity inference.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The CLI received shell-like text unchanged. Wrong and missing receipts were unconfirmed.
- **Expected future benefit:** Prevent unsafe fallback or replay after a lost response.
- **Why this tier:** This is a runtime input safety rule.

### Legacy tag safety

- **Exact written text:**

```markdown
- Never rely on pane screen text as the only completion signal. Every launch or resume command must end with `completionSuffix(doneFile)` and set `doneFile` on its `RunningSubagent`; use a fresh launch UUID so a leftover file cannot finish a later run. Keep the `.socket.code` suffix on regular Pi launches: only the validated plain UUID `.code` variant can identify a legacy pane when no control claim exists. Signals written before child exit (`.exit`, Claude sentinel) must keep priority over the exit-code file (`pi-extension/subagents/local-launch.ts`, `pi-extension/subagents/tmux.ts`, `pi-extension/subagents/index.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:55` "Every launch or resume command must end" - The completion suffix distinguishes socket runs from potential legacy orphans.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The tag regression distinguishes UUID.code, UUID.socket.code, missing and malformed tags.
- **Expected future benefit:** Prevent an unverified endpoint from receiving terminal input.
- **Why this tier:** This is a runtime compatibility guard.

### Activity versus delivery

- **Exact written text:**

```markdown
Activity snapshots carry provider-supplied diagnostic text, so a diagnostic field must never invalidate the whole snapshot. The read feeds the stall watchdog. Only the legacy Pi path uses activity to confirm waiting replies or infer post-answer progress; socket delivery never depends on it. The child recorder collapses CR/LF runs to one space and truncates `toolCallId`, `toolName`, and `messageEventType` to 200 characters before writing. Cursor-provider tool-call IDs embed a newline (`call-...` newline `fc_..._N`). The parent reader drops an invalid optional diagnostic string; structural fields stay strict, and an `invalid` result names only the failing field. Stalled lines show only `invalid activity` or `no activity`, and status lines may add the validator field name. Raw error text and field values are never displayed (`pi-extension/subagents/activity.ts`, `pi-extension/subagents/status.ts`, `spec/archive/261024-1918-fix-false-stalled-status-from-invalid-activity-snapshots/plan.md`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:74` "The same read gates the stall watchdog" - Activity no longer acknowledges socket input.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Checked the control branch before the compatibility wait loop in handleSubagentSteer.
- **Expected future benefit:** Do not infer acceptance from sibling tool activity.
- **Why this tier:** This is a constraint on activity consumers.

### Limits of Pi submission

- **Exact written text:**

```markdown
- General stop/interrupt controls, confirmation of actual consumption for ordinary Pi or Claude input, cross-provider conversation transfer, chain crash recovery, shell-readiness redesign, broader configuration, further orchestration modularization, and unrelated dead-code cleanup remain deferred. Regular Pi confirms submission through its socket even when waiting, not generation success. Ambiguous timeout recovery remains explicit and operator-controlled (`pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/pi-control.ts`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/development.md:57` "Waiting Pi input has bounded activity-based confirmation" - Current regular Pi returns a command receipt, not proof of consumption.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The extension API returns void while the socket correlates command receipts.
- **Expected future benefit:** Avoid labeling a submitted steer as completed work.
- **Why this tier:** This describes the limits of local validation.

### Socket verification entry point

- **Exact written text:**

```markdown
| `node --test test/integration/pi-control.test.ts` | Real Unix sockets, receipt loss, answer races, binding drift and live Pi draft preservation on spawn and resume. | Requires tmux and the working-tree Pi CLI. Uses disposable sessions and intercepts input before inference; no model call. |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:19` "Real tmux pane creation, delivery, focus, capture, and cleanup." - Surface tests alone do not exercise control receipts or the Pi editor.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Ran the four-case socket suite against the worktree runtime and isolated Pi CLI.
- **Expected future benefit:** Select a non-model test for control and draft changes.
- **Why this tier:** Specific to the local control suite.

### CLI fixture session placement

- **Exact written text:**

```markdown
- **Keep fixture sessions out of the agent root.** Pi 1.1.0 startup moves session JSONL files directly under `PI_CODING_AGENT_DIR` into session subdirectories. Use a separate agent directory so `--session` still names the seeded file (`test/integration/pi-control.test.ts`, Pi `dist/migrations.js`, `migrateSessionsFromAgentRoot`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:34` "Keep a UTF-8 locale in isolated tmux tests." - Agent-root migration is a separate cause of apparent missing session identity.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** Pi moved the synthetic JSONL and selected another identity. Separating the roots restored the expected session.
- **Expected future benefit:** Avoid misdiagnosing a startup migration as a socket failure.
- **Why this tier:** Specific to Pi CLI fixtures.

### Unit test environment

- **Exact written text:**

```markdown
Keep `PI_OFFLINE=1` scoped to offline Pi fixtures, not the top-level `npm test` run. Pi 1.1.0 skips the missing-package callback in offline mode, breaking the unit assertion that discovery chose `skip` (`test/test.ts`, Pi `dist/core/package-manager.js`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:25` "For a full clean run from a child, unset every `PI_SUBAGENT_*` variable" - The SDK also changes package resolution under an unrelated offline flag.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The missing callback failure reproduced at the starting commit and disappeared with the flag unset.
- **Expected future benefit:** Avoid false package-resolution regressions without enabling CLI network access.
- **Why this tier:** This applies to the locked SDK test environment.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/02.02

Date: 2026-12-29
Dream log: [2026-12-29-1122-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-29-1122-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Live-only parent command

- **Exact written text:**

```markdown
- `/subagent-control [JSON]`: lists this parent's live regular Pi runs. Read and steer require the exact name and run; answer also requires the pending question ID. No orphan lookup or resume. Request parsing and transcript access live in `pi-extension/subagents/human-control.ts`.
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/map.md:37` "steers a running named agent or autonomously resumes its finished session." - The direct command uses run identity and never resumes.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Both clients listed a live child and rejected the same target after completion.
- **Expected future benefit:** Choose the correct interface for a human action.
- **Why this tier:** Specific to the public Pi command surface.

### RPC response correlation

- **Exact written text:**

```markdown
- For direct control, verify `/subagent-control` via `get_commands`, then send it with RPC `prompt`, not `steer`. Match the inner request ID in the ephemeral `subagent-control` status JSON before its clear. The outer response confirms handling, not child delivery. Keep inspection UI-only, separate from v1 `subagents` and parent question/result messages (`README.md`, `pi-extension/subagents/index.ts`).
```

- **Destination and classification:** `wiki/architecture/integrations-and-tradeoffs.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/integrations-and-tradeoffs.md:8` "RPC hosts parse the v1 shape" - The control event has its own channel and request ID.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The RPC client received the inner response and clear separately from the outer handled disposition.
- **Expected future benefit:** Avoid mistaking command handling for confirmed child input.
- **Why this tier:** This is a host integration contract.

### Bounded transcript access

- **Exact written text:**

```markdown
- Read live transcript pages only from the parent-bound run, never a client path. Match the live owner and session header, pin file identity and recheck the opened descriptor without following symlinks. Continue from the returned byte cursor: retry incomplete records and skip oversized ones through their newline (`pi-extension/subagents/human-control.ts`, `test/test.ts`).
```

- **Destination and classification:** `wiki/architecture/data-ownership.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:5` "Pi session JSONL files are authoritative for conversation entries and result summaries" - Live inspection also needs authorization and partial-record handling.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Tests rejected replacement and symlink reads and continued across split UTF-8 and oversized records.
- **Expected future benefit:** Keep reads confined to the intended file and preserve complete messages across pages.
- **Why this tier:** Specific to live Pi transcript ownership.

### Offline client checks

- **Exact written text:**

```markdown
| `node --test test/integration/human-control.test.ts` | Direct observation, steering, question receipts and v1 compatibility in the working-tree Pi TUI and RPC clients. | Requires tmux, Python 3 PTY and local Pi CLI. Offline synthetic progress; the fixture records question and result wake-ups but suppresses their model turns. |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:20` "Real Unix sockets, receipt loss, answer races, binding drift and live Pi draft preservation on spawn and resume." - The client suite additionally exercises the parent interfaces.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Ran both CLI modes with synthetic progress and real question and socket handling.
- **Expected future benefit:** Select a client regression test without provider calls.
- **Why this tier:** Specific to this integration fixture.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/02.03

Date: 2026-12-29
Dream log: [2026-12-29-1143-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-29-1143-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Public selectors

- **Exact written text:**

```markdown
- `subagent`: requires `agent` and `task`; accepts an optional runtime display and addressing `name`, model override, and working directory. Both `subagent` and `subagents_list` accept `profileFrom` and reject explicit `host` or `workspace` without local fallback.
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `MERGE`
- **Closest existing guidance:** `wiki/map.md:36` "accepts an optional runtime display and addressing" - Both discovery tools now recognize catalog selection.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The registered tools rejected both reserved selectors in tests.
- **Expected future benefit:** Avoid treating schema presence as execution support.
- **Why this tier:** Public tool contract.

### Catalog selection

- **Exact written text:**

```markdown
1. `authorizedCatalog` uses the active cwd and trust by default, the pinned source for scoped children, or an authorized `profileFrom`. Apply the name allowlist and select one canonical definition independently of the destination cwd (`pi-extension/subagents/authority.ts`, `pi-extension/subagents/index.ts`).
```

- **Destination and classification:** `wiki/architecture/spawn-and-completion.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/spawn-and-completion.md:5` "discovers definitions from the active" - Scoped discovery need not follow the active cwd.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** An isolated nested registration kept its original role after a cwd change.
- **Expected future benefit:** Prevent cwd-based role substitution.
- **Why this tier:** Spawn ordering.

### Trusted roots

- **Exact written text:**

```markdown
- Ordinary project discovery uses active Pi trust. `profileFrom` requires a canonical absolute trusted project root with its own `.pi/agents` directory and currently selects only flat Pi roles. A session-only decision does not authorize another root (`pi-extension/subagents/authority.ts`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:8` "only when the active extension context" - Trust is evaluated for the selected project.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** List and direct selection refused untrusted roots and individual files.
- **Expected future benefit:** Keep alternate discovery inside Pi trust.
- **Why this tier:** Profile location rules.

### Nested powers

- **Exact written text:**

```markdown
- A non-empty `subagent_agents` grants spawning tools and pins nested targets. Spawning tool names under `builtin-tools` invalidate the profile. A flat Pi role must grant extra roots and aliases separately with `subagent_profile_sources` and `subagent_hosts`; each requested switch needs that grant through the chain. Legacy name lists confer neither power (`pi-extension/subagents/authority.ts`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `MERGE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:40` "grants spawning tools and pins nested targets" - Name grants do not authorize a new source or destination.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Separate name-only, source-only and host-only tests denied combined access.
- **Expected future benefit:** Prevent indirect privilege expansion.
- **Why this tier:** Nested profile validation.

### Project MCP lookup

- **Exact written text:**

```markdown
the selected trusted catalog project's `.pi/mcp.json`
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:44` "the active trusted project's" - Alternate selection changes which project contributes ambient MCP.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `authorizedCatalog` passes the source cwd through discovery to `loadMcpConfigCatalog`.
- **Expected future benefit:** Check overrides in the right project.
- **Why this tier:** MCP precedence.

### Append source

- **Exact written text:**

```markdown
Ordinary local lookup prefers the trusted child cwd's `.pi/APPEND_SYSTEM.md` to the child agent directory's `APPEND_SYSTEM.md`. Alternate catalogs and portable preflight use the trusted source project and launching agent directory instead.
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:68` "The trusted child cwd's" - Alternate and portable preparation use source defaults.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The offline RPC launch captured the alternate default with a different cwd.
- **Expected future benefit:** Avoid substituting destination instructions.
- **Why this tier:** Prompt selection.

### Portable skill inventory

- **Exact written text:**

```markdown
Portable preflight keeps explicit skills. Destination `inheritSkills` adds enabled global skills (none by default, a subset or all) unless the role disables inheritance. Inventory named skill roots and only declared `support` siblings by relative path, executable flag and digest. Reject ambiguous selections, missing dependencies and internal links; skills never grant tools (`pi-extension/subagents/portable.ts`, `test/test.ts`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:56` "a canonical skill file passed as `--skill`" - Portable preflight inventories assets rather than passing laptop paths.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Fixture inventories covered executable and shared files, collisions, changed content and escaping links.
- **Expected future benefit:** Preserve support files without copying the agent tree.
- **Why this tier:** Portable profile resources.

### Scoped sidecars

- **Exact written text:**

```markdown
Versions 2 through 4 can store `defaultAppendSystem` for append mode. Replay uses saved text before the role, or just the role when absent. Version 4 (`scoped-catalog`) extends v3 with the catalog lineage and grant fingerprints; reauthorizing a role does not refresh its saved default.
```

- **Destination and classification:** `wiki/architecture/data-ownership.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:7` "Only v2/v3 append snapshots" - Scoped replay distinguishes authority from saved prompt text.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `session.ts` validates v4 lineage and the RPC fixture inspected the captured text.
- **Expected future benefit:** Preserve prompt behavior across schema changes.
- **Why this tier:** Sidecar ownership.

### Replay checks

- **Exact written text:**

```markdown
- Replay stored permissions, never a fresh grant. Revalidate exact MCP references in v2 through v4, required skill files in v3 and v4, and current catalog lineage and grants in v4. Refuse drift before pane creation (`pi-extension/subagents/index.ts`, `pi-extension/subagents/session.ts`, `pi-extension/subagents/authority.ts`).
```

- **Destination and classification:** `wiki/architecture/invariants.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/invariants.md:7` "rather than re-reading a potentially changed profile" - The v4 check reads current authority without substituting new permissions.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Scoped replay rejected revoked trust and altered built-ins.
- **Expected future benefit:** Avoid granting a changed loadout on resume.
- **Why this tier:** Cross-version invariant.

### Child boundaries

- **Exact written text:**

```markdown
Select roles only from the authorized catalog. Child commands set `PI_SUBAGENT_ALLOWED` to exact names. Empty lists deny all, as does a missing list with child session, role or scope markers. Match `PI_SUBAGENT_SCOPE` to the saved v4 loadout fingerprint before using its lineage (`pi-extension/subagents/index.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:19` "selected from the active trusted context" - A child must not become top-level when the name list is absent.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `currentCaller` checks child markers and the isolated registration rejected sidecar drift.
- **Expected future benefit:** Keep nested access fail-closed.
- **Why this tier:** Runtime authorization.

### Version selection

- **Exact written text:**

```markdown
Use v4 `scoped-catalog` for alternate, delegating and scoped nested flat Pi launches. Other Pi launches persist a strict version 3 `registry-capabilities` snapshot when a launch has resolved skill files, `inherit-skills: false`, or a registry-scoped MCP reference, and otherwise the strict version 2 `mcp-capabilities` shape.
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:39` "New Pi profile launches persist a strict version 3" - Scoped selection takes priority over skill and registry state.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `prepareAgentLaunch` selects v4 before testing registry state.
- **Expected future benefit:** Choose the right replay fixture.
- **Why this tier:** Launch persistence.

### Reauthorization

- **Exact written text:**

```markdown
Pi resume preflights stored paths. `authorizeReplay` re-resolves v4 roles and their granting chain before orphan delivery or resume. Earlier snapshots do not refresh their roles; a scoped caller still needs current authority.
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:43` "Pi resume never re-reads profiles" - Scoped replay must compare the saved role with current discovery.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Changing the parent grant blocked replay in the nested test.
- **Expected future benefit:** Preserve legacy replay while enforcing revocation.
- **Why this tier:** Resume procedure.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/03.01

Date: 2026-12-29
Dream log: [2026-12-29-1239-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-29-1239-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Transfer authority

- **Exact written text:**

```markdown
- **Serve SSH cache misses from the authorized snapshot.** `prepareSshAssets` rechecks the caller, destination and saved material. `stageSshAssets` answers digest requests from captured skill bytes and a fixed runtime file list, never target-supplied local paths. Keep tasks, roles and append text out of both trees (`pi-extension/subagents/{index,portable,ssh-bootstrap}.ts`).
```

- **Destination and classification:** `wiki/architecture/data-ownership.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:58` "Inventory named skill roots and only declared `support` siblings" - Selection does not govern how misses are served.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The fixture rejected grant drift and a request for an unapproved path.
- **Expected future benefit:** Prevent target-directed local reads.
- **Why this tier:** Internal SSH preparation boundary.

### Cache lock handoff

- **Exact written text:**

```markdown
- **Hand off both cache locks before releasing staging.** The target consumer needs shared `flock` locks on the runtime and skill directories through its last lazy read, including while disconnected. Later preparations can reclaim a verified obsolete tree once an exclusive lock succeeds (`pi-extension/subagents/ssh-cache.mjs`, `test/integration/fixtures/ssh-check.mjs`).
```

- **Destination and classification:** `wiki/architecture/data-ownership.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** none found - Existing ownership and runtime pages cover session claims, not reusable directory locks.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** An independent consumer read old files after both staging clients exited; release allowed reclamation.
- **Expected future benefit:** Preserve lazy reads across updates.
- **Why this tier:** Linux cache lifetime contract.

### Bootstrap verification

- **Exact written text:**

```markdown
| `node --test test/ssh-bootstrap.test.ts` vs. `APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts` | The first simulates transport with Python 3; only the second tests real SSH and offline Pi control loading. | The second writes and reclaims cache versions. Require explicit approval and a disposable Linux account with fresh HOME, default cache, no bridge, PowerShell or inference credentials (`README.md`). |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:21` "working-tree Pi TUI and RPC clients" - Local tests do not exercise SSH.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The standalone simulation and approved clean target exercised distinct boundaries.
- **Expected future benefit:** Avoid accidental writes to work accounts and false remote coverage.
- **Why this tier:** Specific to the two bootstrap fixtures.

### RPC probe streams

- **Exact written text:**

```markdown
- **Separate Pi RPC probe output by stream.** In Pi 1.1.0, extension writes to `process.stdout` appear on stderr. Read the probe's active-tool event there and parse `get_commands` replies from stdout (`test/integration/fixtures/ssh-check.mjs`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:21` "Offline synthetic progress" - No stream selection for probe events.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The stdout assertion failed; local reproduction and the corrected Linux check confirmed stderr routing.
- **Expected future benefit:** Distinguish a missing event from failed activation.
- **Why this tier:** Specific to Pi RPC fixtures.

### Clean tmux shell

- **Exact written text:**

```markdown
- **Set `SHELL=/bin/bash` for macOS tmux tests with a fresh HOME.** The zsh first-run prompt consumed the first character of the detached recorder command, causing a timeout before `READY` (`test/integration/tmux-surface.test.ts`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Convention` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:39` "Keep a UTF-8 locale in isolated tmux tests." - A locale does not suppress interactive shell setup.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** Both fresh-home runs timed out before the explicit shell reruns passed.
- **Expected future benefit:** Keep detached pane commands intact.
- **Why this tier:** Applies across isolated macOS tmux tests.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/03.02

Date: 2026-12-30
Dream log: [2026-12-30-1356-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-30-1356-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Selector routing

- **Exact written text:**

```markdown
- `subagent`: requires `agent` and `task`; accepts `name`, `model`, `cwd` and a configured SSH `host` for flat Pi roles. Both spawn and `subagents_list` accept `profileFrom`. Listing rejects `host`; both reject `workspace`. Unsupported destinations never fall back to local execution.
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/map.md:36` "reject explicit `host` or `workspace`" - Spawn now routes SSH separately from discovery.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The working-tree RPC fixture launched a configured host via `runSsh`.
- **Expected future benefit:** Do not reject valid SSH spawns or extend listing to remote catalogs.
- **Why this tier:** Public tool routing.

### Activation module

- **Exact written text:**

```markdown
| `pi-extension/subagents/subagent-capability-activation.ts` | Child-only lifecycle control (last locally, before runtime control on SSH) that activates selected Pi built-ins, required MCP support, and declared extension tools without promoting indirect/hidden MCP tools. |
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/map.md:21` "Child-only trailing lifecycle control" - The remote load order differs.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `ssh-target.ts` orders activation before runtime control.
- **Expected future benefit:** Preserve remote tool checks when changing extension order.
- **Why this tier:** Module responsibility.

### Activation registration

- **Exact written text:**

```markdown
The runtime control registers protected `ask_question` and `Ctrl+Alt+O` for the tools widget. The capability control registers no tools and applies the resolved profile capability set (`pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/subagent-capability-activation.ts`).
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/map.md:43` "The trailing capability control" - The registration summary also assumes one fixed order.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The remote control list in `ssh-target.ts` puts activation first.
- **Expected future benefit:** Keep the registration summary valid for both launch paths.
- **Why this tier:** Public extension map.

### SSH prerequisites

- **Exact written text:**

```markdown
- tmux is the only pane backend. Local splits and private detached panes need the tmux executable. SSH also needs a trusted, noninteractive Linux login, compatible Node and Pi, tmux, `flock`, declared tools and direct provider access on the target. An SSH account is not a sandbox (`docs/agent-definitions.md`, `pi-extension/subagents/ssh-loader.mjs`).
```

- **Destination and classification:** `wiki/overview.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/overview.md:15` "only the `tmux` executable is required" - The local pane prerequisite is not the SSH execution contract.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The pinned target ran the loader probes and supplied its own synthetic provider.
- **Expected future benefit:** Check both machines before diagnosing launch failures.
- **Why this tier:** Runtime requirements.

### Viewer versus owner

- **Exact written text:**

```markdown
The numbered launch and completion flow below describes local execution. On SSH, `ssh-owner.ts` supervises Pi in target tmux and passes the writer and cache locks to Pi. The local pane only attaches a viewer. Use `ssh-control.ts` and the target exit record for completion, not viewer loss or local pane polling. RPC v1 omits `sessionFile`; read the transcript through `/subagent-control` (`pi-extension/subagents/ssh-target.ts`, `test/integration/ssh-lifecycle.ts`).
```

- **Destination and classification:** `wiki/architecture/spawn-and-completion.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/spawn-and-completion.md:13` "A confirmed missing pane produces an interrupted result" - SSH separates the observed terminal from the writer and its exit proof.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Closing the viewer left the same child available to RPC; offline exit produced one result.
- **Expected future benefit:** Avoid declaring interruption or reading a foreign path locally.
- **Why this tier:** SSH lifecycle boundary.

### Direct launch guard

- **Exact written text:**

```markdown
Local extension order, path-based replay and pane completion rules on this page apply to local launches. SSH loads capability activation before runtime control. Before publishing the socket, the direct child requires an exact supplied model match, a healthy registry, configured target access and exactly the selected built-ins plus `ask_question`. The owner submits the task only through that verified socket (`pi-extension/subagents/{ssh-target,ssh-owner,subagent-runtime-control}.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:5` "Explicit extension order is runtime control first" - Local order would not describe direct SSH validation.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Read the `PI_SUBAGENT_DIRECT` checks and verified synthetic target requests.
- **Expected future benefit:** Keep task delivery behind target authority and tool validation.
- **Why this tier:** Direct Pi startup safety.

### Task prompt scope

- **Exact written text:**

```markdown
`lineage-only` and `fork` are profile-defined rather than public tool arguments. `system-prompt: append` or `replace` routes the body through the corresponding Pi flag. `system-prompt: task` is an explicit opt-in that restores body-in-task routing: locally no role flag is passed, the body is prepended to the first message (task wrapper, or the direct task in `fork`), and the local loadout records `systemPromptMode: null` and `identity: null` like other body-in-task children (`pi-extension/subagents/index.ts` `prepareAgentLaunch`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:68` "no flag is passed" - SSH passes an explicit append file even in task mode.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `ssh-target.ts` supplies a default file independent of the role flag.
- **Expected future benefit:** Do not remove the SSH append override in task mode.
- **Why this tier:** Profile prompt semantics.

### Ambient append suppression

- **Exact written text:**

```markdown
Append mode saves one default before the role unless the flat Pi profile or Pi target sets `disable-default-append-system: true`. Ordinary local lookup prefers the trusted child cwd's `.pi/APPEND_SYSTEM.md` to the child agent directory's `APPEND_SYSTEM.md`. Alternate catalogs and portable preflight use the trusted source project and launching agent directory instead. Only matching cwd and agent directory use active trust; otherwise use the child's Pi trust store, falling back only on no decision to the agent directory's `defaultProjectTrust`. Local replace and task leave append discovery to Pi. SSH always passes an explicit default file, empty when no default is selected, to suppress target append discovery (`pi-extension/subagents/ssh-target.ts`, `pi-extension/subagents/index.ts`, `docs/agent-definitions.md`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:70` "Replace and task leave append discovery to Pi" - Remote discovery is suppressed in every mode.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The target argument builder always adds the default file. The synthetic provider checked source order and absence of target append text.
- **Expected future benefit:** Keep target defaults out of portable roles.
- **Why this tier:** SSH prompt selection.

### Link recovery

- **Exact written text:**

```markdown
- **Reconnect by run, not by resending input.** `SshControl` probes the proposed run after a lost launch receipt and never replays an uncertain steer or answer. Only timely control heartbeats renew the target uptime deadline (`graceSeconds`, default 1800). Expiry requests Pi shutdown and retains the session (`pi-extension/subagents/{ssh-control,ssh-owner,ssh-target}.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:6` "not permission to retry" - SSH recovery must restore observation without reviving an expired lease.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Injected clock and lost-receipt tests passed; the target stopped at the short fixture deadline.
- **Expected future benefit:** Avoid duplicate work and indefinite orphan execution.
- **Why this tier:** SSH transport recovery.

### Explicit continuation

- **Exact written text:**

```markdown
- **After parent loss, do not scan.** An explicit `subagent_message` in the same parent session rechecks the SSH registry binding, grants, endpoint and session. Steer a verified live owner. Start a new writer only with matching exit proof, an exclusive writer lock and no remaining Pi claim. Use only the new message (`pi-extension/subagents/{index,session,ssh-target}.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:7` "Finished Pi and AGY names resolve" - SSH resume uses an opaque target reference, not a local session path.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The RPC restart refused retargeting, steered a live child and admitted one of two concurrent resumes.
- **Expected future benefit:** Refuse ambiguous ownership and prevent duplicate writers.
- **Why this tier:** Remote name-based recovery.

### Lifecycle proof

- **Exact written text:**

```markdown
| `node --test test/ssh-control.test.ts` vs. `test/integration/ssh-lifecycle.ts` | Simulated deadlines and lost receipts do not prove terminal attachment, target expiry or continuation. | The manual proof interrupts real SSH and stops a test child. Require explicit approval, a disposable isolated Linux account, pinned login and the synthetic loopback provider. Check target call counts for replay (`README.md`). |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:24` "only the second tests real SSH and offline Pi control loading" - Bootstrap does not exercise a running child through disconnect and restart.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Two real stdio SSH runs produced the expected synthetic call sequence.
- **Expected future benefit:** Do not substitute cache preparation or simulated transport for lifecycle proof.
- **Why this tier:** Repository-specific verification boundary.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/03.03

Date: 2026-12-30
Dream log: [2026-12-30-1425-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-30-1425-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### SSH prerequisites

- **Exact written text:**

```markdown
- tmux is the only pane backend. Local splits and private detached panes need the tmux executable. SSH also needs a trusted, noninteractive Linux login, compatible Node and Pi, tmux, `flock`, declared tools and a model known to target Pi. Only absent target credentials permit the same model to use an authorized parent account. SSH is not a sandbox (`docs/agent-definitions.md`, `pi-extension/subagents/ssh-loader.mjs`).
```

- **Destination and classification:** `wiki/overview.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/overview.md:15` "direct provider access on the target" - SSH no longer requires a local provider account for every run.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The combined SSH proof ran real Pi with and without target access.
- **Expected future benefit:** Avoid requiring credential copies on trusted SSH destinations.
- **Why this tier:** SSH runtime prerequisites.

### Target authentication

- **Exact written text:**

```markdown
Local extension order, path-based replay and pane completion rules on this page apply to local launches. SSH loads capability activation before runtime control. Before publishing the socket, require a known model matching any explicit selection, a healthy registry and exactly the selected built-ins plus `ask_question`. Use configured target access first. Relay only when `targetRoute` confirms absent access through both status and request authentication. An unresolved stored key can report `configured: false` with `source: stored`; never switch accounts on ambiguous status or provider failure. The owner submits the task only through the verified socket (`pi-extension/subagents/{inference,ssh-owner,subagent-runtime-control}.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:5` "configured target access" - Both routes must prove model identity, registry health and active tools before publishing control.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The SDK probe showed different configured flags for the same unresolved stored command across Pi versions.
- **Expected future benefit:** Prevent accidental billing on the parent account.
- **Why this tier:** SSH authentication boundary.

### Parent provider authority

- **Exact written text:**

```markdown
- **Authorize the relay on the parent.** Bind the effective selection to an exact provider and model, a unique short ID or, if omitted, the current parent model at authorization. Recheck grants before generation. Pass transcript data to the parent registry, never child endpoints, headers or authentication options. Preserve Pi retry and overflow classes without forwarding raw diagnostics (`pi-extension/subagents/{inference,inference-relay}.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:5` "an exact supplied model match" - The target model check does not grant use of the parent registry.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Model mismatch, revoked grants and child option injection tests exercised the parent handler.
- **Expected future benefit:** Keep provider authority and error handling separate from child-controlled data.
- **Why this tier:** Specific to delegated inference.

### Socket frame limits

- **Exact written text:**

```markdown
- Each Pi socket connection carries one versioned command. Keep steers and answers within 64 KiB; only relay-enabled sockets accept inference polls up to 8 MiB. Match run and command IDs in the receipt. The child rejects duplicate input IDs without evicting earlier ones. Ordinary Pi steers report `submitted`; only an accepted answer reports `delivered`. A missing or mismatched receipt after writing is `unconfirmed`, not permission to retry (`pi-extension/subagents/pi-control.ts`, `test/integration/pi-control.test.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:6` "Each connection carries one versioned command of at most 64 KiB" - The original limit remains for input, not for the inference exchange.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The control server applies a separate byte limit before dispatching ordinary input.
- **Expected future benefit:** Do not widen input privileges or truncate valid inference frames.
- **Why this tier:** Private Pi socket protocol.

### Inference receipts

- **Exact written text:**

```markdown
- **Reconcile relay turns by channel epoch and serial.** Text previews cannot dispatch tools. During link loss, retain the final in memory until cumulative settlement or expiry. Cancellation affects only that stream. A replacement parent interrupts an outstanding turn rather than regenerating it. Only target Pi executes completed tool calls (`pi-extension/subagents/{inference,inference-relay,ssh-control}.ts`, `test/inference.test.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/messaging-and-resume.md:7` "Reconnect by run, not by resending input." - A waiting generation also needs receipt reconciliation independent of input delivery.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Lost receipt tests and the SSH proof showed one tool dispatch after reconnect and no replay after replacement.
- **Expected future benefit:** Prevent duplicate provider work and repeated tool actions.
- **Why this tier:** Specific to inference recovery.

### Relay verification

- **Exact written text:**

```markdown
| `node --test test/inference.test.ts` and `PI_OFFLINE=1 node test/integration/inference-auth.ts` | Check receipts and real SDK authentication separately in a clean environment. Use `A8_PI_ENTRY` for another SDK entry point. | For the approved isolated SSH lifecycle proof above, also set `APPROVED_A8_PROVIDER=synthetic` at target fixture startup and `APPROVED_A8_SSH=a7-fixture` on the local test. Check both accounts' call counts (`README.md`). |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:25` "Check target call counts for replay" - The base lifecycle fixture exercises only direct access.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The paired fixture exercised native retry, two concurrent streams and parent replacement.
- **Expected future benefit:** Distinguish SDK coverage from actual SSH relay proof.
- **Why this tier:** Repository-specific verification modes.

### Bootstrap cache preconditions

- **Exact written text:**

```markdown
- **Check cache state before interpreting SSH bootstrap counts.** The cold assertion assumes a fresh cache. A changed runtime can reuse verified files from older versions. Use `A6_WARM_RETRY=1` only when both requested bundles are already staged; zero transfers prove warm reuse, not a cold launch (`test/integration/ssh-bootstrap.ts`, `pi-extension/subagents/ssh-cache.mjs`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:24` "a disposable Linux account with fresh HOME" - A partially warm cache can reuse unchanged bytes even after the runtime changes.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The cold assertion failed on incremental reuse; the confirmed warm retry sent no files.
- **Expected future benefit:** Avoid misdiagnosing partial reuse as corruption or resetting a valid cache.
- **Why this tier:** Specific to the bootstrap test.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.01

Date: 2026-12-30
Dream log: [2026-12-30-2023-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-30-2023-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### D1. Storage boundary

- **Exact written text:**

```markdown
- Pi sessions and artifacts retain conversation state. Private workspaces and independent exports instead persist under `storageRoots().data` in XDG data storage. Regular Pi also claims `<session>.control` beside the session and uses private runtime storage for its socket and owner record, with a short per-user fallback when `XDG_RUNTIME_DIR` is absent or too long (`pi-extension/subagents/{session,pi-control-binding,destinations,workspace}.ts`).
```

- **Destination and classification:** `wiki/overview.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/overview.md:16` "Durable state stays in Pi session and artifact directories" - This excluded the XDG store.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The tests reopened private work and preserved exports after removal.
- **Expected future benefit:** Look outside Pi artifacts for retained files.
- **Why this tier:** Corrects the runtime overview.

### D2. Main-only management

- **Exact written text:**

```markdown
- `subagent_workspace`: main-only file control by ID, separate from launch. List before adopting inactive work in the same trusted project. Cross-project transfer needs fresh TUI approval; untrusted scratch stays session-bound. Removal can discard unexported work without confirmation (`pi-extension/subagents/workspace.ts`, `workspace.py`).
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/map.md:36` "both reject `workspace`" - This describes launch and listing, not file management.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** SDK registration and adoption denials passed.
- **Expected future benefit:** Use the right tool and authority for takeover.
- **Why this tier:** A public interface belongs in the map.

### D3. Tree and writer lifetimes

- **Exact written text:**

```markdown
- **Keep the workspace tree lease until confirmed shutdown.** Expose only `workspace/`, not its baseline or metadata. Pair every possible writer, including descendants, with `beginWrite()` and its release callback. `stopped()` rejects outstanding writers; a live tree blocks adoption and removal (`pi-extension/subagents/workspace.ts`, `workspace.py`, `test/workspace.test.ts`).
```

- **Destination and classification:** `wiki/architecture/data-ownership.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:12` "Hand off both cache locks before releasing staging." - SSH cache locks do not govern workspace idleness.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Two writers blocked stop until both released; active removal failed.
- **Expected future benefit:** Avoid declaring a live project idle.
- **Why this tier:** Specific to workspace ownership.

### D4. Workspace checks

- **Exact written text:**

```markdown
| `node --test test/workspace.test.ts` | Snapshot, file conflicts, leases, adoption, export and removal, not live guest isolation. | Run separately from `npm test` with disposable HOME/XDG and Git fixtures. The helper uses `/usr/bin/python3` 3.9+ with Unix descriptor operations and `flock`; snapshots and patches need `/usr/bin/git` 2.30+ (`README.md`). |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:14` "Unit and source-level regression suite in `test/test.ts`." - It omits the separate workspace suite.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The isolated suite exercised the real helper and simulated guest writes.
- **Expected future benefit:** Test destructive paths separately without overstating coverage.
- **Why this tier:** Suite prerequisites belong with verification tiers.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.02

Date: 2026-12-30
Dream log: [2026-12-30-2051-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-30-2051-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### D1. Sandbox workspace selector

- **Exact written text:**

```markdown
- `subagent`: requires `agent` and `task`; accepts `name`, `model`, `cwd` and a configured SSH or sandbox `host` for flat Pi roles. Only a main-session sandbox launch accepts `workspace`: `snapshot`, `empty` or a controlled ID. Both spawn and `subagents_list` accept `profileFrom`. Listing rejects `host` and `workspace`. Unsupported destinations never fall back to local execution.
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/map.md:36` "Listing rejects `host`; both reject `workspace`." - Spawn now takes sandbox workspace selection.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** Real spawn and continuation accepted a controlled ID.
- **Expected future benefit:** Keep selectors out of listing and ordinary local launch.
- **Why this tier:** Corrects the public interface map.

### D2. Guest tool identity

- **Exact written text:**

```markdown
- **Check the executor, not just the tool name.** For a sandbox destination, keep Pi, inference and protected control on the host. Disable ambient discovery and verify each selected SDK tool uses the guest adapter before starting the TUI. Only reuse host parameter schemas: path handling, search and shell execution belong in the guest, with no host fallback (`pi-extension/subagents/guest-pi.mjs`, `guest-owner.mjs`, `guest-files.cjs`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:11` "The trailing activation control enables selected built-ins" - Local capability activation does not prove guest execution.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The SDK bootstrap compares executor identity. Identical paths produced different host and guest markers for all seven operations.
- **Expected future benefit:** Check actual execution before granting tools to a guest role.
- **Why this tier:** Specific to sandbox tool activation.

### D3. Live parent windows

- **Exact written text:**

```markdown
- **Keep the workspace tree lease until confirmed shutdown.** Expose only `workspace/`, not its baseline or metadata. Pair every possible writer, including descendants, with `beginWrite()` and its release callback. For Gondolin, hold the writer across commands and live parent access: pause and drain guest VFS operations between tools, then release the writer only after clean daemon exit and confirmed absence of both daemon and VM runner. `stopped()` rejects outstanding writers; a live tree blocks adoption and removal (`pi-extension/subagents/guest.ts`, `guest-owner.mjs`, `workspace.ts`, `workspace.py`, `test/workspace.test.ts`).
```

- **Destination and classification:** `wiki/architecture/data-ownership.md` - `Topic-specific dynamic knowledge` - `MERGE`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:13` "Keep the workspace tree lease until confirmed shutdown." - The rule lacked VFS coordination and concrete exit proof.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The role read live parent input under lease and reopened the same files after both runtime processes exited.
- **Expected future benefit:** Do not unlock on command completion or SDK close alone.
- **Why this tier:** Extends the existing store ownership rule.

### D4. Real role verification

- **Exact written text:**

```markdown
| `APPROVED_A10=synthetic PI_OFFLINE=1 node test/integration/gondolin/role.ts` | Manual working-tree Pi TUI and synthetic provider: distinguish host and guest paths for all seven tools, test network boundaries, edit live and reopen after stop. | Obtain the same approvals as the browser proof. Follow the [separate role setup](../../test/integration/gondolin/README.md) through `prepare.mjs` only. Never reuse a disk booted by `proof.mjs`. |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:23` "Manual Apple Silicon guest isolation, shared files, Chromium and fresh-VM reopen." - The browser proof does not run the Pi tool adapters.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The separate fixture exercised a synthetic provider, real Pi and guest-only paths.
- **Expected future benefit:** Choose the correct test and a clean disk for guest tool changes.
- **Why this tier:** Specific to the manual verification tier.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.03

Date: 2026-12-30
Dream log: [2026-12-30-2117-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-30-2117-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### D1. Sandbox routing

- **Exact written text:**

```markdown
- `subagent` requires `agent` and `task`; `name`, `model` and `cwd` are optional. A configured SSH `host` accepts flat Pi roles. A sandbox also accepts a chain with exactly one non-fork Pi target, without a model override. Only a main-session sandbox launch accepts `workspace` (`snapshot`, `empty` or a controlled ID). Both spawn and `subagents_list` accept `profileFrom`. Listing rejects `host` and `workspace`. No local fallback.
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/map.md:36` "a configured SSH or sandbox `host` for flat Pi roles" - Sandbox routing now also accepts a constrained chain.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** `guestRole` and the real reviewer launch selected one Pi model; tests rejected ambiguity and overrides.
- **Expected future benefit:** Route existing review profiles without enabling remote fallback.
- **Why this tier:** Corrects the public tool map.

### D2. Alternate catalog scope

- **Exact written text:**

```markdown
- Ordinary project discovery uses active Pi trust. `profileFrom` requires a canonical absolute trusted project root with its own `.pi/agents` directory. It selects flat Pi roles except on a sandbox launch, where `guestRole` also permits exactly one non-fork Pi target from a chain. That target runs as regular Pi, not an AGY or fallback attempt. Session-only trust does not authorize another root (`pi-extension/subagents/authority.ts`, `pi-extension/subagents/guest.ts`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:8` "currently selects only flat Pi roles" - Trusted alternate catalogs now have a sandbox-only exception.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The alternate catalog test selected the review target with its prompt and thinking level intact.
- **Expected future benefit:** Preserve catalog trust checks without rejecting the permitted role.
- **Why this tier:** Corrects the discovery rule.

### D3. Same-guest delegation

- **Exact written text:**

```markdown
- Every spawn requires a known role and nesting requires `subagent_agents`. Ordinary Pi uses `PI_SUBAGENT_ALLOWED`; sandbox Pi leaves it empty. The controller checks lineage through a private per-parent channel, keeps names and concurrency limits per parent, and issues separate grants in the same guest and workspace. If a coordinator exits with children outstanding, report interruption and drain the branch before stopping the VM (`pi-extension/subagents/index.ts`, `guest-tree.ts`, `guest-owner.mjs`).
```

- **Destination and classification:** `wiki/architecture/invariants.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/architecture/invariants.md:5` "is constrained through `PI_SUBAGENT_ALLOWED`" - Sandbox children do not use the ordinary local spawning extension.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** A sibling steer and a third concurrent launch were refused. A child read the VM-only marker after its coordinator quit.
- **Expected future benefit:** Avoid exposing local execution or releasing the shared lease early.
- **Why this tier:** Corrects a cross-cutting nesting invariant.

### D4. Host exceptions

- **Exact written text:**

```markdown
- **Check the executor, not just the tool name.** Keep Pi, inference and protected controls on the host. Disable ambient discovery. For guest file, search and shell tools, reuse only SDK schemas and verify adapter identity before starting the TUI. Never fall back to host built-ins. Host integrations require both profile selection and destination approval: pin canonical extension entries by SHA-256 and global or global-registry MCP references by source, scope, name and semantic digest. Recheck on resume and authorize indirect support separately. Approved code, dependencies and network calls are not guest-isolated (`pi-extension/subagents/guest.ts`, `guest-trust.mjs`, `guest-pi.mjs`, `guest-owner.mjs`, `guest-files.cjs`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:8` "verify each selected SDK tool uses the guest adapter" - Guest execution and explicitly authorized host integrations have different checks.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** A late web tool worked, a reserved edit tool stayed unavailable, and changed extension and MCP identities blocked resume.
- **Expected future benefit:** Prevent name-based approval, stale grants and incorrect network isolation claims.
- **Why this tier:** Corrects the tool isolation boundary.

### D5. Guest skill ceiling

- **Exact written text:**

```markdown
- **Bound descendant skills by the root snapshot.** Compare complete skill and support roots, file digests and executable flags, not just names. Restrict nested file and search operations to `/workspace` and the role's matching roots under `/skills`. Refuse Bash with a reduced view: shell access reaches the shared guest (`pi-extension/subagents/guest.ts`, `guest-files.cjs`, `test/integration/gondolin/tree.ts`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/runtime-safety.md:8` "For a sandbox destination, keep Pi, inference and protected control on the host." - Tool location alone does not constrain a shared skill mount.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** A nested role read approved support but failed alias and traversal probes. Unit checks reject incomplete roots, mode drift and reduced-view Bash.
- **Expected future benefit:** Reject a shell grant that bypasses role-specific file limits.
- **Why this tier:** Specific to the shared guest filesystem.

### D6. Delegation teardown proof

- **Exact written text:**

```markdown
| `APPROVED_A11=synthetic PI_OFFLINE=1 node test/integration/gondolin/tree.ts` | Manual working-tree delegation, host integration stand-ins, Chromium interaction and stopped export. | Obtain approval and use a fresh [A11 setup](../../test/integration/gondolin/README.md). Quit the coordinator with Ctrl+D and verify MCP process exit. Killing a tmux pane left a suspended Pi process and a live MCP server. |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:24` "Manual working-tree Pi TUI and synthetic provider" - The single-role proof does not check coordinator exit or host integrations.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The pane-loss probe left both processes present. The revised proof quit Pi, checked MCP PIDs and showed the child still had its guest.
- **Expected future benefit:** Verify actual teardown rather than inferring it from a vanished pane.
- **Why this tier:** Specific to the manual integration fixture.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.04

Date: 2026-12-30
Dream log: [2026-12-30-2139-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-30-2139-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Published package versus checkout

- **Exact written text:**

```markdown
The ESM Pi package registers `pi-extension/subagents/index.ts` and ships the agent-definition reference, the `subagent-profiles` skill, status and destination examples, and the Claude Code completion-hook plugin. Profiles are user-managed. Run tests from the source checkout, not the published package (`package.json`, `docs/agent-definitions.md`, `test/`).
```

- **Destination and classification:** `wiki/overview.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/overview.md:9` "and unit plus live integration tests" - Tests are checkout-only; both examples ship.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The exact 50-file dry run included both examples and no tests.
- **Expected future benefit:** Use the checkout for tests instead of expecting a suite in a Pi install.
- **Why this tier:** This corrects the project overview of the deliverable.

### Package example checks

- **Exact written text:**

```markdown
Check `npm pack --dry-run --json` against `package.json`: runtime source, `skills/`, `docs/agent-definitions.md`, `README.md`, `LICENSE` and both examples. `config.json.example` is the status fallback; `destinations.json.example` is only a template for user-owned XDG configuration. Exclude `spec/`, `wiki/`, tests, repository instructions and `agent-examples/`.
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/development.md:56` "limits publication to runtime source" - The published list omitted the destination template.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The final manifest and dry run included both examples; isolated parsing and preflight used separate locations.
- **Expected future benefit:** Check both examples without mistaking the template for an active grant.
- **Why this tier:** This changes the package verification procedure, not profile semantics.

### Local peers for the second runtime

- **Exact written text:**

```markdown
- **Keep Pi peers local in the SSH cache fixture.** The second runtime copy imports Pi through `destinations.ts` and `mcp-config.ts`. Link the worktree's `node_modules` beside the temporary `runtime/` so Node can resolve it. Do not add peers to the SSH transfer manifest (`test/integration/fixtures/ssh-material.ts`, `pi-extension/subagents/ssh-bootstrap.ts`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:11` "a fixed runtime file list" - The transfer boundary does not explain peer lookup by the local staging copy.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The second local import failed in mcp-config.ts. With worktree peers beside the copy, the standalone tests and real cold SSH bootstrap passed.
- **Expected future benefit:** Diagnose local module resolution before changing remote staging or cache counts.
- **Why this tier:** This failure belongs to SSH fixture maintenance, not general runtime setup.
