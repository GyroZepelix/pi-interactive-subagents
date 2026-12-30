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

### 2026-12-30 20:32 UTC - final-state checks before review

- Start HEAD `b4afff1e88285f7db8feff21abf812b7e53d6756`, clean index,
  protected unrelated `spec/backlog.md` excluded throughout. Confirmed
  strict ancestry from the index's whole-plan and T04 checkpoints and
  preceding gates. Updated README, profile reference and packaged skill.
  Kept the live legacy status fallback `config.json.example` separate;
  shipped `destinations.json.example` via `package.json`. No dependency
  or production code change. Fixed the temporary copy in
  `test/integration/fixtures/ssh-material.ts` (see failure below).
- Working tree, Darwin arm64, Node 26.15.1, Pi 1.1.0, tmux 3.8a,
  /usr/bin/python3 3.9.6, /usr/bin/git 2.50.1. Clean `env -i` with
  private HOME, XDG and temp roots, isolated tmux, UTF-8, SHELL=/bin/bash,
  no inherited subagent flags. No live model or paid service authorized.
- A1/A3-A5: unchanged pre/post extraction comparison in 01.01; final
  `npm test` 361/361 (launch, caps/names, old replay, settlement,
  shutdown, orphan, catalog, prompt, skills and grant checks).
  `node --test test/integration/tmux-surface.test.ts` 17/17 attached via
  disposable Python PTY; same under `env -u TMUX -u TMUX_PANE` 5/5
  detached (split intentionally absent). `node --test` separately on
  `test/integration/pi-control.test.ts` 4/4 (real fresh/resume drafts,
  receipt loss, answer races and stale socket refusal) and
  `test/integration/human-control.test.ts` 2/2 (TUI, RPC, v1, direct
  transcript, steer and answer); `node --test --test-concurrency=1
  test/integration/mcp-capability.test.ts` 4/4.
- A6-A9: `node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts
  test/inference.test.ts test/workspace.test.ts` initially 21/22. The
  isolated second local runtime could not resolve Pi via 04.03's new
  destinations -> mcp-config import. Linked only the temporary local
  fixture root to worktree node_modules for peer resolution; no new
  files in the SSH bundle. Repeated 22/22: cache corruption, disconnect,
  duplicate receipts, lost generation state, dirty/empty snapshot, extras,
  version conflicts, adoption, races, independent exports and removal.
  `PI_OFFLINE=1 node test/integration/inference-auth.ts` SDK 1.1.0 absent
  completed via adapter; native, invalid and broken-config stayed direct;
  broken stored command and missing variable denied. See 03.03 for prior
  1.0.0/1.10.0 auth-only comparisons, not full compatibility claims.

#### Approved disposable real VM (A2, A9-A11)

- Followed [manual setup](../../../../test/integration/gondolin/README.md)
  in three new private roots. Verified HTTPS/script-disabled npm lock
  and exact SDK/native/krun 0.15.0 inventory, pinned Alpine 0.5.0 arm64
  archive, manifest and asset checksums. `node prepare.mjs`: signed Alpine
  packages, verified Playwright 1.60.0, Chromium 149.0.7827.53. Cloned
  pristine inputs before booting, matching dev.ext4 SHA-256
  `0114f3e4f01a2b5b3c5479579b6abaf3364f388f1204897b64037cc5294341c3`.
- `node proof.mjs` passed two clients, host marker, socket and loopback
  isolation, private literal denied (403), example.com HTTPS, guest-local
  DOM Click -> 123, screenshot and fresh base VM reopen.
- `APPROVED_A10=synthetic PI_OFFLINE=1 node test/integration/gondolin/role.ts`
  passed all seven guest operations, read-only skills, denied ambient
  grants, public HTTPS and isolated loopback, live/stopped parent edits,
  two guest stops, continuation and explicit removal.
- `APPROVED_A11=synthetic PI_OFFLINE=1 node test/integration/gondolin/tree.ts`
  passed sole Pi reviewer, shared files, denied mutation and privilege
  changes, correlated answer and resume, cap, early coordinator exit,
  required/optional and stale integrations, indirect grants, synthetic
  search, rendered Markdown and paging. Chromium click, stopped patch and
  PNG export, active removal refusal and independent export after deletion.
  Both browser proofs: 1621-byte PNG SHA-256
  `87cbe0f6c497f6b66ad1de9805b5f8b6234d833b26d212a7038b75a5ea3592df`.
  No live web integration, WebSocket endpoint or service isolation claim.
- 20:23-20:27 UTC including setup and cleanup, serial 2 vCPU/3 GiB VM.
  Archive 106095794 B, declared package responses 303117903 B, npm cache
  11788 KiB. Trees 1394244/1265212/1265292 KiB plus disposable VM disk.
  Estimates not peak or wire meters, within 40 active minutes, 2 GiB
  transfer and 12 GiB disk. Verified guest shutdown, no runner, daemon
  or open handles in roots; removed only owned roots and verified absent.

#### Approved controlled SSH (A6-A8)

- Local Docker Desktop Unix socket, pinned cached arm64 Node 24.23.0
  bookworm-slim, fresh CID `9f7ad35ebe39`, 2 CPUs, 3 GiB. Signed apt
  OpenSSH/tmux, locked manifests only `npm ci --ignore-scripts --no-audit
  --no-fund`. Disconnected bridge; verified no network, ports, mounts or
  privileges. Pinned key-only OpenSSH via stdio docker exec, no agent,
  forwarding, ambient config or installed bridge. Login verified node,
  Node 24.23.0, Pi 1.1.0, tmux 3.3a, flock 2.38.1.
- `APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts`
  passed cold 19/0, denied absent pwsh, one changed skill, offline Pi
  controls, overlapping runtime/lazy reads and reclamation.
- Target `APPROVED_A7_PROVIDER=synthetic APPROVED_A8_PROVIDER=synthetic
  node /opt/proof/provider.mjs` (ssh-provider.mjs); parent
  `APPROVED_A7_SSH=a7-fixture APPROVED_A8_SSH=a7-fixture
  A7_CONFIG=<pinned-temp-config> node test/integration/ssh-lifecycle.ts`
  passed real terminal draft, RPC steer, viewer loss, reconnect, questions,
  one offline result, no restart scan, live continuation, one resume
  winner, target expiry and explicit resume. Two relay previews, independent
  cancellation, offline final, one tool, missing parent denied, one native
  retry, replacement without regeneration. Target labels: first x1,
  questions x3, answers x2, continued x1, invalid and exhausted x1 each;
  zero parent sentinel or parent/target diagnostic files in checked target
  cache, data and Pi roots. Synthetic providers only.
- 20:26-20:31 UTC, 39/100 starts (identity 1, A6 8, A7/A8 30),
  44461503 received bytes before disconnect, final writable layer
  250720256 B; within 30 active minutes, 2 GiB transfer, 6 GiB disk.
  Rechecked full ID/label and isolation, removed only this container and
  owned local root including login material, and verified absence.

#### A12 - package and separate Wolfram disposition

- `npm pack --dry-run --json`: exactly 50 files matching runtime, plugin,
  skill, public docs, package metadata, license and both config examples;
  no tests, private settings, spec or wiki. Loaded both shipped examples
  under isolated roots with real status and destination parsers, checked
  both aliases and unknown rejection. `node --check` fixture, Markdown
  fences, relative paths/anchors, ASCII additions, `git diff --check` and
  `uv run spec/scripts/manage-spec-item.py --root . validate --item
  261227-1548-observe-and-steer-remote-or-sandboxed-subagents` passed (corrected a
  nonexistent local uv path to PATH lookup).
- Separate explicit user approval via parent, one-time read-only only.
  After local proofs, resolved the operator's server KB via Places, read
  Wolfram and remote operations instructions. SSH Manager: verified direct
  alias/account/port and existing trusted Ed25519 fingerprint against the
  negotiated key, strict batch, no forwarding or multiplexing. One SSH
  connection (of five allowed), under three minutes, 20:31 UTC. Checked
  identity, `uname -sm`, character/read/write tests on /dev/kvm,
  `command -v`, `nproc`, MemTotal and /tmp filesystem totals.
  Linux aarch64, 4 CPUs, 24226680 KiB memory, /tmp filesystem
  203272192 KiB total, 178952644 available. **Blocked:** no usable KVM
  character device and no node, npm, qemu-system-aarch64 or gondolin on
  noninteractive PATH. No VM, build, browser, runtime resource, disconnect
  or cleanup benchmark possible within that authority. No installs, files,
  transfers, service changes or remembered grant. Not a remote VM pass.
  Local isolation and controlled SSH evidence are independent.

### 2026-12-30 20:36 UTC - A1-A12 and final T04 gate passed

- Additional offline smoke: copied exactly the 50 dry-run files into
  a fresh private root with worktree peers. Imported the manifest entry,
  used the profile example from the packaged skill and resolved both
  destinations via `resolvePortableLaunch` (read, grep, find and ls;
  append, lineage-only). Removed the owned smoke and review roots.
- Independent read-only Focused Current PASS (zero retries), Standards
  and Spec PASS each over T04 and the whole plan (one targeted coverage
  retry each on unchanged bytes to make earlier local/SSH and R2 coverage
  explicit, both PASS). No findings or code corrections. Reviewers
  inspected implementation diffs and source and reused the recorded proof.
  Verified the complete non-narrative diffs byte-for-byte before progress
  edits: HEAD 6 paths, T04 27, whole 58, including the untracked example
  via `git diff --no-index`. Whole-plan diff SHA-256
  `3cd18436fa08ea1bb572a3b18c2ab6deb3ca8057ca7e47654c53dfc2f723c7eb`.
- No remaining implementation blocker. Wolfram limitation as above.
  No new backlog or glossary suggestions. Carry 04.02's pending term to
  the parent. Next: consolidated verification and approval-gated archive.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T04 only after its gate passes. Set Current to complete only after whole-plan evidence passes. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
