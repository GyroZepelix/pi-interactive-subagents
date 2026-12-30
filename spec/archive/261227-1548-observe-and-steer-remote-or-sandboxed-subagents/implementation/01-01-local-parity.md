# Slice 01.01: Extract local control without behavior change

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T01 - Establish local parity and runtime feasibility`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

Before and after extraction, split/detached launch, name and cap rules, questions, settlement, failure, shutdown, orphan handling, resume and RPC fixtures produce equivalent outcomes. No public behavior change.

## Why this slice exists now

D5 requires a verified local extraction before any new feature. Local pane and file assumptions currently span state, delivery, watching and resume.

## Relevant context

- D5: before changing behavior pin existing local launch/registration,
  status, active/waiting steer, pending question, completion, shutdown,
  orphan detection and same-name continuation. Preserve split/detached
  launch selection, reservations and the original capability preflight.
- Extract the operations that currently depend on a surface and a local
  session file. Keep decisions about who may run, when to settle, and how
  results are delivered separate from the local operations. Keep loaded
  extensions out of shared protocol imports.

On conflict or uncertainty read the [plan](../plan.md): R2, Control and recovery, T01, Acceptance criteria A1 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No new tools, sockets, SSH, guest runtime, provider behavior or persistent
format changes. Do not repair unrelated local issues or modify legacy
Claude, AGY, fallback, question or tmux behavior under cover of refactoring.

## Expected source and test areas

`pi-extension/subagents/index.ts` (running state, steering, launch,
watch and registry replay), `tmux.ts`, `session.ts`, `question-protocol.ts`
in that directory; `test/test.ts` and `test/integration/tmux-surface.test.ts`.

## Acceptance and checks

- Acceptance: satisfy A1 above.
- Check: run the index common checks and the following evidence checks.
- Run the same unit, tmux and MCP checks before and after the extraction.
  Characterize missing coverage first. Compare user-facing outcomes, exact
  answer and timeout guards, inactive pane handling and cleanup. Isolate
  project baseline failures. Do not proceed to 01.02 until parity is proven.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-28T20:58:41+01:00 - A1 passed

- Starting HEAD: `439843f47b6671059ca971a16a015a0707558964`, no staged
  or source changes. Pre-existing planning, backlog and wiki work excluded.
  macOS 26.4 arm64, Node 26.15.1, Pi SDK 1.1.0, tmux 3.8a. Approved locked
  setup: `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline`;
  npm rejected duplicate /dev/null config paths before installation, then
  succeeded with distinct empty user/global config paths. No lockfile change.
- Pinned missing coverage in `test/test.ts` before production edits. A
  controlled tmux capture held the registered tools' watcher through launch,
  registry persistence, success, same-name resume and a nonzero exit. The
  initial tag assertion needed the canonical path; fixture shutdown leaked
  an aborted poll into another test. Fixed with realpath and fresh module
  isolation before extraction. No remaining baseline failures.
- Extracted local pane, question, activity, polling and transcript operations
  to `pi-extension/subagents/local-control.ts`, local launch artifacts and
  Pi spawn/resume submission to `pi-extension/subagents/local-launch.ts`.
  `pi-extension/subagents/index.ts` retains preflight, reservations, guards,
  settlement and parent delivery. Git blob IDs in that order: `02eb71c`,
  `8094242`, `2e1a8fe`; same test blob `31b1cdb` on both runs.
- Before and after: isolated `env -i` with disposable HOME, TMPDIR and
  TMUX_TMPDIR per suite, no inherited PI_SUBAGENT_* or credentials:
  - `npm test`: 346/346 both. Same cap/name, active submission, waiting
    activity and timeout/no replay, exact question ID, orphan refusal,
    settlement/retries, interruption, shutdown and RPC v1 behavior. Detached
    background launch registered before completion, split resume kept the
    saved read grant despite profile drift, exit 7 did not reuse prior success,
    both panes closed once. Lost pane removed only the unread request and
    preserved a different answer ID.
  - `node --test test/integration/tmux-surface.test.ts`: 17/17 on a disposable
    attached PTY (`tmux -L b7 -f /dev/null new-session -s parity`, client
    verified): 12 split and 5 detached including paste, tags and pane loss.
    `env -u TMUX -u TMUX_PANE node --test test/integration/tmux-surface.test.ts`:
    5/5 detached, split omitted by design. No unexpected skips.
  - `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`:
    4/4 isolated Pi SDK cases. `git diff --check`: clean.
- After: `node --check` passed on all four source/test files.
  `npm pack --dry-run --json`: 25 allowed files including both modules.
  `node --input-type=module -` smoke with in-memory Pi DefaultResourceLoader
  and only the worktree index as additionalExtensionPaths: RPC bound and
  exactly the three existing tools active. No live child model or external CLI lifecycle
  test; evidence covers local fixtures, real tmux and SDK, not provider calls.
- Independent focused Current review (parity-focused): PASS, no findings,
  zero review retries. Inspected both new files, integration in index.ts,
  protocol and tests; reused reported checks rather than independently
  running Git diff or tests. Implementer compared the HEAD diff, inspected
  untracked modules and verified unchanged reviewed blobs.
- No blocker. Stop at a user-controlled Git checkpoint. Next: 01.02 in a
  separate invocation, subject to its own approvals. T01 remains open.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 01.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
