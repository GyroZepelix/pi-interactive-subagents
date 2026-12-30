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

### 2026-12-30 20:15 UTC - A11 PASS

- Started at `798c84c73aab9381ac174da5870b86d44b0a4e1d`, verified 04.02;
  T04 base `999c1a69a10801fed36d1f619a5ba85881734f89` is an ancestor.
  Only pre-existing change: protected `spec/backlog.md`, excluded. No
  staging or commits. High assurance, focused Current only.
- Changed `pi-extension/subagents/{authority,destinations,portable,index,guest}.ts`,
  `guest-{owner,pi}.mjs`, `guest-files.cjs`; added `guest-tree.ts`,
  `guest-client.mjs`, `guest-trust.mjs`. Changed `README.md`,
  `docs/agent-definitions.md`, `test/test.ts` and
  `test/integration/gondolin/{README.md,role.ts}`; added
  [tree proof](../../../../test/integration/gondolin/tree.ts).
  Progress in this packet and index only.
- Controller binds every branch to the same destination, VM and workspace.
  Private per-parent admission, registry, cap, async results and correlated
  questions; per-run operation token and separate role checks at launch,
  steering and replay. No local or AGY fallback. Coordinator loss with
  children is interruption, not success. Guest lease retained through drain.
  Gamemaster confirmed the immutable root skill inventory as the ceiling:
  exact file and support subsets for restricted children, no descendant
  Bash with a reduced view. Bash can see shared guest state.
- Gamemaster confirmed exact operator pins plus independent profile selection:
  canonical extension entry and SHA-256, canonical global MCP source, scope,
  name and semantic digest, explicit indirect support, no codemode model
  helpers. Trusted host code, dependencies and service network reach are
  **not** guest-isolated. Paging retains only returned text, not file paths.
- Real approved clean disposable setup per the
  [manual instructions](../../../../test/integration/gondolin/README.md):
  script-disabled HTTPS npm, SHA-512 lock checks, SDK/native/krun 0.15.0
  inventory `654d63b4...dc8cc85`, pinned Alpine 0.5.0 aarch64 archive and
  manifest checksums, signed Alpine packages and checked Playwright 1.60.0.
  `node prepare.mjs` passed. Dev disk SHA-256
  `bb01d10a9e77f643bb20b153575ea5a7ce144a3e0715e602d3f57bf835080c84`.
  Darwin arm64, Node 26.15.1, Pi 1.1.0, tmux 3.8a.
- `APPROVED_A11=synthetic PI_OFFLINE=1 node test/integration/gondolin/tree.ts`
  passed. Working-tree parent and Pi SDK TUIs, controlled loopback HTTP,
  synthetic provider, local extension and stdio MCP. Hidden direct reviewer
  selected only `fixture/review`, saw shared work, had read/grep/question only,
  rejected attempted write, received a correlated answer, refused changed
  grants then resumed with prior history. Competing adversary denied hidden
  role, sibling steering, indirect writes, host path/skill aliases and
  desktop access; allowed support file read. Third child hit the parent cap.
  Checked source, host and workspace escapes, optional omission, mandatory
  denials, direct, deferred, hidden and codemode exposure, late registration,
  synthetic search/rendered Markdown, paging, hostile path and stale
  extension/MCP identities. No live service or Firecrawl isolation claim.
- Real guest-local app, Chromium 149.0.7827.53, Playwright click and DOM
  `Click -> 123`. Stopped workspace read and separate on-demand patch and
  PNG export matched, no checkout write. 480x240 PNG, 1621 bytes, SHA-256
  `87cbe0f6c497f6b66ad1de9805b5f8b6234d833b26d212a7038b75a5ea3592df`.
  Fresh VM after stop, new /tmp marker shared with a child after coordinator
  quit. Removal refused while child live, succeeded after drain, exported
  artifact still identical.
- Initial codemode negative test expected undefined; Pi's proxy throws on
  unknown tool lookup. Corrected the assertion and passed. Expanded proof
  passed but teardown found a suspended fixture Pi and MCP after tmux
  kill-pane. Verified exact owned UID, PID, argv and parentage, sent TERM
  and CONT to the stopped disposable Pi, confirmed both gone. Changed proof
  to quit the actual coordinator via Ctrl+D, verify MCP PIDs gone and
  require interrupted status. Reran successfully. Pane loss alone does
  not prove process death. No product kill or orphan recovery added.
- Clean `env -i`, disposable HOME/XDG/TMPDIR and tmux servers, UTF-8,
  SHELL=/bin/bash, no inherited child restrictions. `npm test` 361/361;
  `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`
  4/4; `node --test test/workspace.test.ts` 7/7;
  `node --test test/integration/pi-control.test.ts` 4/4;
  `node --test test/integration/human-control.test.ts` 2/2;
  `node --test test/integration/tmux-surface.test.ts` 17/17 attached via
  disposable PTY and 5/5 detached under `env -u TMUX -u TMUX_PANE`
  (split cases intentionally absent). Reused unchanged workspace and tmux
  checks after the coordinator-outcome correction; repeated the others.
  `npm pack --dry-run --json` 49 allowed files, all seven guest assets;
  Node syntax, Markdown links/fences, `git diff --check` and item validation
  passed. A10 public GET not repeated; A11 traffic after setup was local.
- Independent Focused 04.03 review PASS, no findings. One targeted
  re-review after the teardown correction: PASS, no findings; reviewer
  inspected actual proof output and reused scoped checks. Final 17-file
  source/test/doc diff matched reviewed bytes including untracked files via
  `--no-index`, SHA-256
  `9875bd92382445641e095262cad6bc07aa42c868d9f5a1c7f1f31e8a07c996ba`.
- Approved setup 20:05:18 UTC to verified cleanup 20:14:43 UTC, including
  diagnostics and review. One 2 vCPU/3 GiB VM at a time, under 30 active
  test minutes. Archive 106095794 B, declared package responses 303117903 B,
  npm cache 11788 KiB; measured tree 1402064 KiB plus disposable disk while
  running. Estimates, not wire or peak meters; within 2 GiB transfer and
  8 GiB additional disk limits. Verified fixture processes gone, no live
  tmux servers, removed only this run's private root including SDK, images,
  fixtures and diffs. No persistent install, live provider, credentials,
  personal project or remote effects.
- No blocker or new glossary/backlog candidate. Parent defers all closing
  decisions. Stop for a user-controlled checkpoint. Next Current 04.04,
  not started.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 04.04. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
