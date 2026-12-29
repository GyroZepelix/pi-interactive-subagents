# Slice 02.01: Control regular Pi children through private sockets

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T02 - Establish shared Pi control and destination rules`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

An independent steer preserves the editor draft. Only the matching question answer can win; duplicates, stale messages and acknowledgment loss cannot cause replay. Regular local Pi uses sockets for new and resumed children. Prior sessions remain safe.

## Why this slice exists now

No production routing should depend on an unproven guest. Stop if the selected runtime cannot enforce the boundary.

## Relevant context

- D7/D11: separate machine commands from tmux editor input. Use a short
  private per-run Unix socket with validated identity, bounded messages
  and cleanup on settlement or shutdown. Keep human terminal attachment.
- Cover regular local Pi fresh launch, active steering, exact question
  acceptance, resume and restart lookup. Preserve question waiting and
  settlement guards, result authority and status truthfulness.
  Distinguish an accepted message from a completed generation.

On conflict or uncertainty read the [plan](../plan.md): R2, Control and recovery and T02, Acceptance criteria A3 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No public network listener, SSH inference or new run journal. Do not
route Claude, AGY or autonomous chain attempts through the new transport.
Never send unsupported commands to an old child or start a second writer.
Do not let user text become a shell command or consume the editor draft.

## Expected source and test areas

`pi-extension/subagents/`: `index.ts`, extracted control seam, runtime
control, question protocol, session, tmux and new socket contracts;
`test/test.ts` steering, settlement and orphan fixtures, integration tests.

## Acceptance and checks

- Acceptance: satisfy A3 above.
- Check: run the index common checks and the following evidence checks.
- Run tmux checks and real socket tests. Leave a draft, steer, race
  answers for one question and lose a receipt. Check malformed, stale,
  oversized and wrong-run input; no duplicate resolution. Verify permissions
  and fallback when XDG_RUNTIME_DIR is unset. Kill a test child, replace
  the parent and confirm no stale delivery or resume escalation.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-29 - 02.01

- Started T02 at `4c8dd80cdf8d73eb90d432816cd6110c051e1c5d` after
  T01 passed. Protected unrelated `spec/backlog.md`; no installs or model
  calls in tests. macOS 26.4 arm64, Node 26.15.1, Pi 1.1.0, tmux 3.8a.
- Under `pi-extension/subagents/`, added `pi-control-binding.ts` and
  `pi-control.ts`; updated `local-launch.ts`, `local-control.ts`, `index.ts`,
  `tmux.ts` and `subagent-runtime-control.ts`. Updated `test/test.ts` and
  added `test/integration/pi-control.test.ts`. Registry and loadout formats
  unchanged. As confirmed by the parent, only a verified old launch tag
  permits legacy orphan delivery. An ambiguous run cannot fall back to
  terminal input, replay automatically or claim another writer.
- A3 passed. Real private Unix streams: one winning answer, preserved
  unanswered request across watcher cancellation, exact stale and duplicate
  rejection, wrong-run/malformed/oversized frames contained, lost receipt
  after execution unconfirmed with one dispatch, 0700 directories and 0600
  socket including without XDG_RUNTIME_DIR. Verified runtime, pane, session
  and endpoint mismatch refusal and stale cleanup against a successor.
  Fresh and resumed offline Pi CLI in disposable tmux used the worktree
  runtime and a fixture intercepting every input before inference. A
  replacement controller submitted multiline shell-like text without changing
  the TUI draft. Killed both fixture children; each first post-loss request
  refused delivery, leaving continuation explicit and subject to replay checks.
- Isolated `env -i`, temporary HOME/TMPDIR/TMUX_TMPDIR, UTF-8 locale, no
  inherited child settings. Commands and results:
  - `npm test`: 347/347. Adding PI_OFFLINE=1 to the unit harness suppressed
    Pi's missing-package callback on both HEAD and Current; reran clean.
    The initial HEAD comparison fixture lacked config.json.example; supplied
    that tracked file before comparison.
  - `node --test test/integration/pi-control.test.ts`: 4/4. Initially Pi
    moved the synthetic root-level JSONL; separated session and agent
    roots. Kept PI_OFFLINE=1 for the CLI. Supplemental
    `node --input-type=module -` probe: wrong-ID and missing replies both
    unconfirmed, two commands/two writes, legacy resume strict read and
    ask_question only with socket, chain no binding.
  - `node --test test/integration/tmux-surface.test.ts`: 17/17 including
    12 split and 5 detached on a disposable attached PTY (one client);
    `env -u TMUX -u TMUX_PANE node --test test/integration/tmux-surface.test.ts`
    5/5 detached, split excluded as designed. No disposable server left.
  - `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`:
    4/4. `node --check` on all changed TypeScript, `git diff --check` and
    `npm pack --dry-run --json` passed (27 allowed files including both modules).
- Independent Focused Current review: PASS, no findings. One targeted
  coverage retry to confirm the initially missed packet, PASS. Reviewer
  reused checks. Verified the full reviewed diff, including three untracked
  files, was identical before progress updates.
- No blocker. Pi's extension API returns submission, not generation success.
  No live-provider test. Stop for a user-controlled checkpoint before a
  fresh 02.02 invocation. T02 remains open.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 02.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
