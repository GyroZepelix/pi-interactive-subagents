# Slice 02.03: Resolve destinations and authorized portable roles

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T02 - Establish shared Pi control and destination rules`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review plus separate Standards and Spec reviews over T02.

## Outcome

Trusted alternate sources and independent cwd work without changing default discovery. Reject unauthorized names, malformed or changed grants, fork and unknown targets. Check prompt order, opt-outs, inherited and explicit skills, and nested limits.

## Why this slice exists now

Verify a working local client contract before adding destination-dependent routing.

## Relevant context

- D4/D8/D12/D13/D30: resolve host alias, profile name, trusted profileFrom
  and destination cwd separately. No implicit SSH discovery. Check nested
  source/target grants as well as allowed names before side effects.
  Exclude fork on new destinations and retain legacy local behavior.
- D41/D52/D53: use the approved XDG namespace. Define portable logical
  launch data and its validation before sending it anywhere. Capture the
  trusted source default append text before the role and preserve opt-outs.
  Resolve explicit skills, per-target inheritance and shared files without
  copying arbitrary trees. Keep secrets and local executable paths out.

On conflict or uncertainty read the [plan](../plan.md): R1, R4, R6 and Confinement and ownership, Acceptance criteria A5 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

Implement and test resolution without executing unfinished targets. Do
not modify actual user settings, install packages, change local defaults,
or accept a project-defined host trust exception. Preserve registry-first
resolution and fail-closed invalid project overrides.

## Expected source and test areas

`pi-extension/subagents/`: schema and preflight in `index.ts`, `agents.ts`,
`session.ts`, `mcp-config.ts`, `status.ts`, new configuration/material
helpers; `test/test.ts`, MCP integration fixtures and profile documentation.

## Acceptance and checks

- Acceptance: satisfy A5 above. Segment acceptance: A regular local Pi child is observable and controllable independently of the editor. Existing clients work. Only authorized portable launches resolve.
- Check: run the index common checks and the following evidence checks.
- Run MCP and relevant tmux checks. Compare list and direct spawn
  eligibility under trusted, untrusted, alternate-source and nested
  contexts. Include omitted host, profile name containing a dot, unknown
  destination, invalid override, empty allowlist, changed grants, skill
  dependencies and disabled inheritance. Verify XDG fallbacks and old config.
- Rerun local socket and terminal/RPC interaction acceptance together.

## Review gate

Focused Current review plus separate Standards and Spec reviews over T02. Demonstrate local terminal and RPC parity, independent steering, old session safety, and denied target access before any SSH transfer. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T02 only after its gate passes. Next slice: 03.01. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
