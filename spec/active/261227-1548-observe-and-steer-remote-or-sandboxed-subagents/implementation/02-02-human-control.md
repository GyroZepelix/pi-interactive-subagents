# Slice 02.02: Expose terminal and RPC observation and control

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T02 - Establish shared Pi control and destination rules`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

Terminal and headless clients each observe work before completion, steer and answer directly. RPC v1 local status and result consumers still work. No stale delivery, foreign file access or transcript injection into the parent's model context.

## Why this slice exists now

Delivery, draft preservation and lost acknowledgments must work before exposing controls to clients.

## Relevant context

- D2/D7: keep the actual Pi TUI. Expose activity, transcript inspection,
  steering and answering through a versioned client interface usable
  without an LLM or an attached pane. Anchor actions to authorized live
  children. Provide bounded reads that tolerate partial transcript writes.
- Retain the RPC v1 status key, existing TUI widget and result notification
  behavior. Keep inspection events distinct from ordinary model context.
  Leave room for nonlocal child references without giving clients raw
  filesystem or shell authority.

On conflict or uncertainty read the [plan](../plan.md): R2, Control and recovery and T02, Acceptance criteria A4 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No A.Y.A. or Blacksmith edits. No new terminal emulator, screen-scraped
transcript authority or implicit widening of client access. Keep the
existing status protocol compatible; do not claim a path exists locally
unless the host can use it.

## Expected source and test areas

`pi-extension/subagents/index.ts` RPC status and tool/command registration,
`session.ts` transcript handling, control modules, `test/test.ts` RPC mocks,
`test/integration/` client fixtures and host-facing documentation.

## Acceptance and checks

- Acceptance: satisfy A4 above.
- Check: run the index common checks and the following evidence checks.
- Run tmux checks and exercise an actual non-model RPC client alongside
  a terminal scenario. Verify transcript updates before completion, exact
  answer acknowledgment, no transcript-only model turn, correct idle
  clearing, stale identity denial and one result. Preserve v1 fixture reads.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-29 - 02.02

- Started at `03e121d2770e0048991d1bc558ecf25abf6adedb` after 02.01
  passed. Unrelated `spec/backlog.md` protected. Parent confirmed the
  additive command and offline CLI proof. No dependency or consumer changes.
- Added `pi-extension/subagents/human-control.ts`, updated sibling
  `index.ts` and `pi-control-binding.ts`, `README.md` and `test/test.ts`;
  added `test/integration/human-control.test.ts` and
  `test/integration/fixtures/human-client.ts`. The v1 client command
  `/subagent-control` lists, reads, steers and answers over the current
  parent's regular Pi runs. RPC uses a separate ephemeral status key.
- A4 passed: actual attached TUI and headless RPC observed two transcript
  updates and activity before completion, submitted one steer, rejected
  the wrong question ID, confirmed the matching answer and observed one
  terminal result. Verified idle clearing and existing v1 records. No
  transcript in parent messages or queued input. Used worktree Pi CLI,
  extension, launch, watcher and socket with synthetic progress and a
  real ask_question tool invocation; fixture disabled the intentional
  question/result model wake-ups after recording their options.
- Direct command tests included busy context, stale parent/run and shutdown,
  racing answers, duplicate writes, post-dispatch receipt loss, wrong name,
  unsupported fields, file replacement/symlink, malformed and partial UTF-8
  records, bounded paging and control-character sanitization.
- Isolated `env -i`, temporary HOME/TMPDIR/TMUX_TMPDIR/XDG_RUNTIME_DIR,
  UTF-8, no inherited child settings. macOS 26.4 arm64, Node 26.15.1,
  Pi 1.1.0, tmux 3.8a. Checks:
  - `npm test`: 349/349. Initial mock shutdown leaked into v1 and watcher
    checks; isolated the instance and restored shared watcher state.
  - `node --test test/integration/human-control.test.ts`: 2/2. macOS
    script could not attach from a socket and a compile cache raced initial
    teardown. Used Python PTY, bounded fixture cleanup and removed the
    owned leftover cache. `PI_OFFLINE=1 node --input-type=module -`
    supplemental RPC probe loaded index.ts without wrappers, discovered
    the command and handled malformed, stale and list requests with no
    agent start, parent messages or queued work.
  - `node --test test/integration/pi-control.test.ts`: 4/4.
  - `node --test test/integration/tmux-surface.test.ts`: 17/17 with one
    attached disposable PTY, including all 12 split cases; repeated with
    `env -u TMUX -u TMUX_PANE`: 5/5 detached, split excluded as designed.
  - `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`:
    4/4. `git diff --check`, `node --check` on changed TypeScript,
    README links/fences/JSON examples and `npm pack --dry-run --json`
    passed (28 allowed files including the protocol).
- Independent Focused Current review: PASS, no findings, zero retries.
  Reviewer inspected the full diff including all three untracked files
  and direct integration, reusing passing checks. Verified byte-for-byte
  match before progress edits. No live model or older Pi version tested.
- No blocker. T02 remains open. Stop for a user-controlled Git checkpoint
  before a fresh 02.03 invocation.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 02.03. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
