# Slice 03.01: Bootstrap SSH helpers and versioned skill assets

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T03 - Deliver SSH execution and inference`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

A compatible SSH destination with no installed bridge can be prepared. Concurrent launches share identical bundles. Old lazy reads work across updates; partial bundles never run. Missing requirements fail without installation.

## Why this slice exists now

Prove trust and effective permission checks before transferring data to another machine.

## Relevant context

- D51-D53: support compatible Linux targets with SSH, Pi and tmux but
  no manually installed extension. Verify noninteractive prerequisites
  and stage only needed runtime and authorized resources. Use the private
  XDG cache, separate fingerprints for runtime and skills, complete atomic
  publication and current-plus-in-use retention. Account for lazy skill
  reads, shared sibling resources and children reconnecting during an update.
- Use explicit launch-time extension loading and the source-resolved role
  and append text. Keep per-session inputs out of the reusable cache.
  Check destination compatibility and restored permissions before reuse.

On conflict or uncertainty read the [plan](../plan.md): R1, R3, R4 and T03, Acceptance criteria A6 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No global install, service, agent forwarding, credential copy, permissive
remote shell interpolation or automatic changes to SSH config. Remote
staging tests need a controlled, approved destination. Do not copy entire
global agent directories. Do not expose a half-functional remote launch.

## Expected source and test areas

Portable launch resolution, new SSH bootstrap and cache code in
`pi-extension/subagents/`, package contents, two-endpoint test fixtures
and bootstrap documentation. See [SDK evidence](../../../../wiki/research/rpc-child-observation-and-isolation.md).

## Acceptance and checks

- Acceptance: satisfy A6 above.
- Check: run the index common checks and the following evidence checks.
- Simulate missing commands, missing profile dependencies, canceled
  transfer and simultaneous cache misses. Use an approved clean target
  to load child controls without a global bridge. Demonstrate reuse, a
  single changed skill, two overlapping runtime versions, live late reads,
  and eventual reclamation after release. Inspect staged files and logs
  using synthetic secret markers. Check `npm pack --dry-run --json`.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-29 11:36 UTC - A6 passed

- Verified T02 and started T03 at
  `e5d5838f46402bd5a598ba3cac6b3ee0a60b51c4`. Preserved unrelated
  `spec/backlog.md`. Updated the segment checkpoint in the index.
- Changed `pi-extension/subagents/{index,portable,pi-control-binding,session}.ts`;
  added `session-header.ts`, `ssh-bootstrap.ts`, `ssh-loader.mjs` and
  `ssh-cache.mjs` there. Added `test/ssh-bootstrap.test.ts`,
  `test/integration/ssh-bootstrap.ts` and its fixtures
  `fixtures/{ssh-check.mjs,ssh-material.ts}`. Updated `README.md` and
  `docs/agent-definitions.md`. No public launch, install or settings change.
- Internal preparation resolves authorization before capture and rechecks
  saved material. Sends only explicit runtime and selected skill bytes
  requested by digest. Private XDG cache uses verified manifests, atomic
  rename, serialized publication and shared directory locks. Target users
  must acquire both locks before releasing staging pins and keep them
  through reconnect. Task, role and captured append text stay on the parent.
- Clean disposable HOME, TMPDIR, TMUX_TMPDIR, XDG_RUNTIME_DIR, UTF-8,
  working-tree modules and Pi CLI, no inherited child restrictions.
  macOS arm64, Node 26.15.1, Pi 1.1.0.
  - `node --test test/ssh-bootstrap.test.ts` 3/3 including missing and
    incompatible tools, changed grants, concurrent misses, canceled and
    damaged transfers, unsafe cache and unrequested reads.
  - `npm test` 354/354; `node --test test/integration/pi-control.test.ts`
    4/4; `node --test test/integration/human-control.test.ts` 2/2;
    `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts` 4/4.
  - `node --test test/integration/tmux-surface.test.ts` disposable Python
    PTY attached 17/17 and under `env -u TMUX -u TMUX_PANE` detached 5/5.
    Both initial runs hit the zsh first-run prompt in the fresh HOME;
    corrected the fixture with `SHELL=/bin/bash`.
  - `npm pack --dry-run --json` 35 allowed files including new helpers.
    Changed modules passed `node --check`; docs fences and new anchor,
    `git diff --check` and spec item validation passed.
- Separate approval phases covered local Docker discovery, setup,
  stdio SSH, corrected probe and exact cleanup. Disposable Linux arm64
  container from cached Node 24.23.0 bookworm-slim, apt openssh-server
  and tmux 3.3a, locked Pi 1.1.0 via manifest-only npm ci without scripts,
  no installed bridge. Unprivileged node account with temporary fixture
  key and pinned host key, no mounts, ports or networks during tests.
  - `APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts`
    refused missing pwsh and simultaneous cold launches transferred 15/0
    files. Probe failed because Pi RPC diverts extension stdout to stderr;
    reproduced on the local offline CLI. Corrected the probe, not production.
  - Repeated with `A6_WARM_RETRY=1` on the same cache: 0/0 transfers;
    offline Pi RPC activated only read and ask_question and both skills.
    One changed skill file transferred. Two runtime versions overlapped.
    Independent target pins kept lazy and sibling reads working after both
    staging clients left. Next connection after release retained only the
    current pair. No synthetic secret in staged files, Pi output or diagnostics.
    Two runs, 12 SSH calls. Verified removal of this container by exact ID
    and of both private temporary trees, including keys and review diff.
- Independent Focused 03.01 PASS, no findings, zero retries. Reviewed
  complete scoped HEAD diff including untracked files via --no-index,
  direct dependency graph, grants, publication, retention and test evidence.
  Reused checks; verified diff byte-for-byte before progress edits.
- No blockers or backlog candidates. Other Pi versions and distributions
  unverified. No model inference, Wolfram, lifecycle or reconnect test.
  Stop for a user-controlled checkpoint before a fresh 03.02 invocation.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 03.02. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
