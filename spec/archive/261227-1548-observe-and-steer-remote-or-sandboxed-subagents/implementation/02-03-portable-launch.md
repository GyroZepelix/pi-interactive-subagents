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

### 2026-12-29 - A5 and T02

- Started at `9a484e796fb516d2b47438e1bdca9d46f307f225` after 02.02.
  Verified the T02 base `4c8dd80cdf8d73eb90d432816cd6110c051e1c5d`
  is a strict ancestor. Protected unrelated `spec/backlog.md`.
- Added `pi-extension/subagents/{authority,destinations,portable}.ts`;
  changed sibling `agents.ts`, `index.ts`, `session.ts`, `README.md`,
  `docs/agent-definitions.md`, `test/test.ts` and
  `test/integration/{human-control.test.ts,fixtures/human-client.ts}`.
  Parent confirmed user-only XDG aliases, canonical trusted project roots,
  independent source/host lists, working local profileFrom and explicit
  refusal of host/workspace requests until execution is available.
- A5 passed. List and direct preflight use one source, not child cwd.
  Covered dotted and hidden names, trust refusal, invalid overrides,
  unknown targets, fork and mandatory capability denial, optional MCP
  diagnostics, XDG defaults, prompt placement/opt-out/replay, explicit
  registry and enabled global skills, disabled inheritance, executable
  and shared files, collisions, missing dependencies and link refusal.
  Scoped v4 lineage and revalidation reject changed roles, destinations,
  saved grants and assets. Existing loadout versions retain their shapes.
- Clean temporary HOME/TMPDIR/TMUX_TMPDIR/XDG_RUNTIME_DIR, UTF-8,
  working-tree extension and Pi CLI, no inherited child restrictions.
  macOS 26.4 arm64, Node 26.15.1, Pi 1.1.0, tmux 3.8a.
  - `node --test --test-name-pattern='authorized portable roles' test/test.ts`
    5/5; `npm test` 354/354. Supplemental `PI_OFFLINE=1 node --input-type=module -`
    loaded a fresh child registration with a real scoped sidecar; verified
    nested list/direct eligibility in a different cwd, allowlist rejection,
    grant revocation and changed sidecar refusal without launching a pane.
  - `node --test test/integration/pi-control.test.ts` 4/4: A3 real sockets,
    fresh/resumed CLI draft preservation, correlated reply, loss and drift.
  - `node --test test/integration/human-control.test.ts` 2/2: A4 offline
    RPC used the alternate role and saved source prompt with independent
    cwd; TUI kept the default role. Both observed progress, steered and
    answered once without transcript injection, with v1 status and result.
  - `node --test test/integration/tmux-surface.test.ts` 17/17 attached
    (disposable Python PTY, 12 split), repeated under
    `env -u TMUX -u TMUX_PANE` 5/5 detached as intended.
    `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts` 4/4.
  - `git diff --check`, changed TypeScript `node --check`, docs links,
    examples and fences, spec helper validation passed.
    `npm pack --dry-run --json` 31 allowed files. Initial ad hoc checker
    omitted three tracked Claude plugin assets; corrected the checker.
- Independent Focused 02.03, Standards T02 and Spec T02: PASS, no
  findings. One coverage retry per gate, also PASS: supplied exact full
  diffs to read-only reviewers without shell access, including untracked
  files via --no-index. Verified byte-for-byte before progress edits.
  Reviewers reused the above checks. No code correction retries.
- No blocker or backlog candidate. No live model, older Pi, SSH, transfer
  or guest execution tested here. T02 passed; stop for a user-controlled
  Git checkpoint before a fresh 03.01 invocation.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T02 only after its gate passes. Next slice: 03.01. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
