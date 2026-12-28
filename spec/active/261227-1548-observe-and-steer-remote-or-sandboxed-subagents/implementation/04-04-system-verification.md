# Slice 04.04: Evaluate Wolfram and close the whole contract

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T04 - Deliver retained sandbox workspaces and verify the whole system`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review plus separate Standards and Spec reviews expanded over T04 and the whole plan.

## Outcome

Run whole-system regressions and package inspection. Record local proof, controlled SSH proof, supported versions and a separate bounded Wolfram result or concrete blocker. Publish no unsupported runtime guarantee.

## Why this slice exists now

Verify the complete local workflow before interpreting remote performance results.

## Relevant context

- D29: with separate approval, compare the Wolfram ARM64 environment
  against the working local proof: prerequisites, startup, representative
  build, headless browser, resource use, disconnect behavior and cleanup.
  No KVM was visible in the discovery check. Document a concrete blocker
  rather than claiming unsupported remote VM compatibility. Do not
  substitute this experiment for required controlled SSH or local VM proof.
- Check integration boundaries across all destinations. Update public
  guidance, agent profile skill and configuration examples. Explain
  permission exceptions, cache lifetime, routes and costs, interruption
  behavior, workspace adoption, permanent deletion risk and export.

On conflict or uncertainty read the [plan](../plan.md): R1-R6, Acceptance criteria A1-A12, Verification plan and Risks and blockers. Stop for correction on conflict.

## Constraints and non-goals

No production deployment, arbitrary host installs, external project
changes, new network modes or consumer UI. Keep approval requirements for
remote effects, destructive actions, new packages, credentials and costs.
Do not mark complete when any required local or controlled SSH proof is absent.

## Expected source and test areas

`README.md`, `docs/agent-definitions.md`, `skills/subagent-profiles/SKILL.md`,
`config.json.example`, package allowlist, complete working-tree unit and
integration suites and operator verification evidence.

## Acceptance and checks

- Acceptance: satisfy A12 above. Segment acceptance: A confined delegation tree uses a persistent private project. Browser, export, autonomous cleanup, failure isolation and end-to-end compatibility have evidence.
- Check: run the index common checks and the following evidence checks.
- Verify A1-A12 against the final tree, including changed paths since
  the earlier gates. Run unit, tmux, MCP, new controlled SSH, fake-provider,
  guest/browser and workspace checks. Record live-test approvals or limits.
- Run `npm pack --dry-run --json`, inspect included files and verify
  documented setup with isolated roots. Check Markdown links and fences,
  `git diff --check` and the item validation command in the plan.
- Document Wolfram evidence and remaining uncertainty separately.
  Require the final T04 and whole-plan Standards and Spec verdicts.

## Review gate

Focused Current review plus separate Standards and Spec reviews expanded over T04 and the whole plan. Require local integrated proof, documented Wolfram experiment disposition, documentation and package checks. Expand both final reviews to the entire contract. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T04 only after its gate passes. Set Current to complete only after whole-plan evidence passes. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
