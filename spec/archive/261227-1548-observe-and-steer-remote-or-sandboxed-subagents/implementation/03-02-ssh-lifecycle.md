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

### 2026-12-30 12:53 UTC - A7 passed

- Started at `b4c3e046983907c1840d0055019cbe0b64fee204`, verified
  the A6 checkpoint and left unrelated `spec/backlog.md` untouched.
- Under `pi-extension/subagents/` added `ssh-{control,owner,target}.ts`
  and changed `{activity,destinations,index,local-control,session,ssh-bootstrap,subagent-runtime-control,tmux}.ts`
  and `ssh-loader.mjs`. Changed `README.md`, `docs/agent-definitions.md`,
  `test/{test,ssh-bootstrap.test}.ts`, `test/integration/ssh-bootstrap.ts`;
  added `test/ssh-control.test.ts`, `test/integration/ssh-lifecycle.ts`
  and `test/integration/fixtures/{ssh-client.ts,ssh-provider.mjs}`.
- Separate real tmux viewer and replaceable SSH control. Target owner
  holds shared cache locks and exclusive writer lock through Pi exit.
  One monotonic target deadline (1800s default). Direct provider only;
  verify model, access and exact active tools before submitting the task.
  Strict parent registry binding has no session path or original task.
  Recheck endpoint, session, name, grants and saved prompt. Reconnect
  probes the same run without replay. Explicit stopped continuation
  requires exit proof, free writer lock and no remaining control claim.
- Clean fixture HOME, TMPDIR, TMUX_TMPDIR and XDG_RUNTIME_DIR, UTF-8,
  SHELL=/bin/bash, no inherited child restrictions. macOS arm64 Node
  26.15.1, Pi 1.1.0, working-tree extension and CLI.
  - `npm test`: 355/355 including registry shape and prior variants.
  - `node --test test/ssh-control.test.ts test/ssh-bootstrap.test.ts`:
    8/8 including injected deadline boundaries, changed endpoint,
    lost launch and input receipts, wrong run and stale shutdown.
  - `node --test test/integration/pi-control.test.ts test/integration/human-control.test.ts`:
    6/6. `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`: 4/4.
  - `node --test test/integration/tmux-surface.test.ts`: disposable
    attached Python PTY 17/17; `env -u TMUX -u TMUX_PANE` detached 5/5.
  - `npm pack --dry-run --json`: 38 allowed files. Changed modules
    `node --check`, Markdown paths, fences and new anchor,
    `git diff --check` and spec item validation passed.
- Separate approvals for Docker discovery, setup, fixture login,
  each proof and teardown. Unversioned Node image tag absent; used
  cached 24.23.0-bookworm-slim, Linux arm64, Pi 1.1.0 from locked
  manifest-only npm ci without scripts, tmux 3.3a, flock 2.38.1.
  Pinned OpenSSH stdio login as node, fresh fixture key, no forwarding,
  networks, mounts or ports during testing. Synthetic loopback SSE only.
  - `APPROVED_A7_SSH=a7-fixture A7_CONFIG=<pinned-temp-config> node test/integration/ssh-lifecycle.ts`
    passed twice, 13 SSH connections per run. Second proof followed
    stricter reconnect liveness checks and lost launch receipt recovery.
    Each used one target session across real Pi RPC parent replacements.
    Viewed real Pi and preserved a terminal draft across RPC steering.
    Transcript, stale answer rejection and matching answer worked.
    Interrupted the link before and after a question; viewer closure
    alone did not end the run. Verified no restart scan, retarget refusal,
    live same-run continuation, one offline result, one winner of two
    resumes, target-enforced 7s expiry and explicit post-expiry resume.
    Target log per proof: initial, question, answer, question, answer,
    expired question, continuation. No duplicate provider calls.
  - Verified exact disposable container ID and private fixture root
    (including key, pin, settings and review diff) absent after teardown.
- Independent Focused 03.02 PASS, no findings, zero retries. Reviewed
  scoped HEAD diff including untracked files via --no-index, integrations
  and check evidence; verified byte-identical diff before progress edits.
  No blockers or backlog candidates. Other runtimes, live providers,
  relay and Wolfram untested. T03 remains open. Stop for user-controlled
  checkpoint before a fresh 03.03 invocation.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 03.03. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
