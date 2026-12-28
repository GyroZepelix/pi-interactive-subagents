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

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 04.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
