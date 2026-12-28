# Slice 04.03: Enforce nested isolation, trusted integrations and browser acceptance

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T04 - Deliver retained sandbox workspaces and verify the whole system`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

A sandbox twin can delegate to the sole Pi reviewer in its workspace without granting writes or desktop access. Demonstrate trusted web integrations, optional versus required denials, browser interaction and screenshot access. No indirect or stale grants.

## Why this slice exists now

An individual role must be confined before allowing it to delegate.

## Relevant context

- D18-D20/D22-D26/D53: one guest per delegation tree. Constrain every
  descendant, including nested resume, to that guest and its own role.
  Check source, inherited grants, explicit target policy and trusted
  integration identity before loading. Do not grant the reviewer's caller
  permissions to the reviewer. Select only an unambiguous compatible Pi
  chain target, report the model and never execute AGY there.
- Prove generic approved host extension and MCP behavior, including web
  search, rendered fetch and handling of large output without trusting
  host paths from result text. Host services have independent network
  reach. Check indirect codemode and late tool registrations. Keep the
  guest alive while any descendant needs it.

On conflict or uncertainty read the [plan](../plan.md): R1, R4-R6 and Confinement and ownership, Acceptance criteria A11 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

Do not special-case provider or tool names, grant desktop access, modify
user profiles or edit external integrations. Host integrations remain
trusted exceptions, not isolated code. Report missing mandatory grants.
Do not use the installed global package in place of the working tree.

## Expected source and test areas

Profile resolution, `subagent-capability-activation.ts`,
`subagent-mcp-control.ts`, guest owner, workspace, script resources,
runtime settlement and tree integration fixtures in `test/integration/`.

## Acceptance and checks

- Acceptance: satisfy A11 above.
- Check: run the index common checks and the following evidence checks.
- Use a twin, constrained reviewer and adversarial descendant. Inspect
  shared files, denied writes, direct hidden-name requests, host-escape
  attempts, skill dependency access and permission changes at resume.
  Check competing children and premature parent shutdown. Run MCP checks.
- Test approved and denied host integrations with local stand-ins and
  proof of the configured service boundary before claiming it. Exercise
  actual Playwright/Chromium in guest: serve an app, click, verify DOM,
  retrieve a screenshot, and inspect on-demand export after VM stop.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 04.04. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
