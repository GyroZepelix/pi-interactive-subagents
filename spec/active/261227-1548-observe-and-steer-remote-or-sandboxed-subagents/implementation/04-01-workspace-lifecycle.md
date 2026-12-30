# Slice 04.01: Manage private snapshots, export and removal

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T04 - Deliver retained sandbox workspaces and verify the whole system`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

Dirty snapshot and empty inputs, trusted extras, parent edits, project adoption and post-stop continuation work. Export only on request against the launch baseline. Refuse concurrent owners, unsafe paths and active deletion. Removal without export cannot erase independent exports.

## Why this slice exists now

Separate account choice, billing and duplicate-delivery failures from guest execution.

## Relevant context

- D28/D32-D43: create private current-tree or empty inputs under XDG
  data storage. Maintain an independent baseline, workspace ID and metadata.
  Honor trusted .worktreeinclude automatically, with exclusions and
  containment. Separate the private copy from the original checkout.
- Provide project-scoped management, parent file operations, exclusive
  adoption and permission rechecks. Preserve work until explicit removal.
  On completion report only a summary and ID beside the result. Support
  on-demand patch and/or selected artifact export including after adoption.
  Report host drift without applying. The authorized main agent may remove
  any inactive owned workspace by managed ID, even without an export.

On conflict or uncertainty read the [plan](../plan.md): R6, Confinement and ownership and T04, Acceptance criteria A9 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No original checkout mounts, arbitrary deletion paths, descendant removal,
automatic expiry, data under ~/.pi, automatic edits or Git staging. Test
destruction only on disposable fixtures explicitly within the test scope.
Keep unsupported launches blocked until their guest path is ready.

## Expected source and test areas

Workspace store, management API, ownership checks, snapshot/export
boundary and XDG resolution in `pi-extension/subagents/`. Use temporary
Git and non-project fixtures. See [workspace evidence](../research/target-options.md#q11-workspace-usage).

## Acceptance and checks

- Acceptance: satisfy A9 above.
- Check: run the index common checks and the following evidence checks.
- Exercise dirty tracked files, deletions, permitted extras, ignored and
  sensitive inputs, untrusted rules and escaping links. Edit parent and
  guest copies independently; prove only the worker delta is exported
  against the launch baseline. Check empty inputs, new files, separate
  screenshots, re-export, and preservation of earlier exports.
- Race adoption, launch and deletion. Check project authorization, stale
  ownership, refusal of active/unknown records, cleanup with no export,
  and continuation without the original host directory being mounted.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-30 19:21 UTC - PASS

- Started at T04 checkpoint `999c1a69a10801fed36d1f619a5ba85881734f89`.
  Verified T03 acceptance and reviews. Protected `spec/backlog.md` excluded.
  User via Gamemaster approved isolated standard-library Python 3 for this
  feature and existing Git, no install; synthetic fixture creation, export,
  deletion, race tests, cleanup and reruns only.
- Added `pi-extension/subagents/workspace.ts` and `workspace.py`, main-only
  registration in `index.ts`, usage and prerequisites in `README.md`, tests
  in `test/test.ts` and `test/workspace.test.ts`. Updated the slice index.
  The per-request helper uses absolute executables, isolated imports, no
  project Git config or shell, a private locked store and pinned descriptors.
- A9 PASS. Dirty tracked B, working deletion and selected ignored/untracked
  extras only; excluded secrets, Git metadata and escaping links. Parent
  supplied a live file; simulated guest changed B to C and stale writes
  failed. On demand only, after stop, adoption and reopen, verified B-to-C
  patch with `git apply --check` against the synthetic baseline, binary
  screenshot copy, host D and new-file collision reporting, re-export
  and independent preservation after removal. Empty scratch, trusted
  non-Git adoption, untrusted session binding, permission changes, bound
  TUI confirmation and stale confirmation denial passed. Held the real
  store lock against launch/adopt/remove; denied active trees, stale
  owners/leases, malformed state, redirected/replaced roots, descendants
  and arbitrary paths. Inactive removal also passed without export.
- Working-tree checks on Darwin arm64, Node 26.15.1, Pi 1.1.0, system
  Python 3.9.6, Git 2.50.1 and tmux 3.8a. Clean `env -i`, temporary
  HOME/XDG/TMPDIR/TMUX_TMPDIR, UTF-8, SHELL=/bin/bash, no inherited
  child settings or personal fixtures:
  - `node --test test/workspace.test.ts` 6/6. Initial fixture wrongly
    expected a child negation under an excluded Git directory; changed
    the rule to match its contents. A later HOME guard test replaced the
    JS env object without changing native homedir; fixed fixture setup
    to update environment keys. Full rerun passed.
  - `npm test` 357/357; `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`
    4/4. `node --test test/integration/tmux-surface.test.ts` disposable
    attached PTY 17/17; `env -u TMUX -u TMUX_PANE` detached 5/5.
    `PI_OFFLINE=1 node --input-type=module` SDK smoke loaded the working
    tree index via DefaultResourceLoader and used the registered tool to
    create/remove scratch without prompting.
  - `npm pack --dry-run --json`: 42 allowed paths including both workspace
    files. `git diff --check`, untracked whitespace and item validation
    passed. No installs, live models, SSH, external services or guest.
- Independent Focused 04.01 PASS, zero retries. Compared the seven-path
  review diff byte-for-byte before recording success, including untracked
  files via `--no-index`. No blockers. Non-blocking: a failed replacement
  can leave staging data which makes cleanup fail closed; explicit undefined
  fields from direct JS calls are rejected (not representable in tool JSON).
- No glossary or backlog candidates. Guest launch remains disabled. Evidence
  covers lifecycle hooks, not live guest enforcement: the adapter must
  bracket every possible writer and retain the tree lease until confirmed
  stop. Stop for a user-controlled checkpoint before a fresh 04.02 session.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 04.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
