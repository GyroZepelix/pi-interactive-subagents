# Slice 01.02: Prove the local Gondolin boundary

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T01 - Establish local parity and runtime feasibility`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review plus separate Standards and Spec reviews over T01.

## Outcome

On Apple Silicon, two clients share only intended guest files. Headless Chromium opens a guest app, clicks, verifies changed text and returns a screenshot. Host markers, control sockets and private services remain unreachable. A fresh VM reopens the private files.

## Why this slice exists now

A failing baseline must be distinguishable from a new runtime failure.

## Relevant context

- D15/D25/D27: use local Apple Silicon and a disposable Gondolin Linux
  guest with compatible Chromium, Playwright and fonts. Keep Pi/controller
  authority outside. Prove a private copy can outlive VM shutdown and that
  two guest clients can safely see the same intended files.
- Test intended web access and guest loopback separately from private
  host services. Use synthetic data, controlled endpoints and a simple app.
  Record versions, network policy and what was actually observable.

On conflict or uncertainty read the [plan](../plan.md): R5, R6, T01 and Risks and blockers, Acceptance criteria A2 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

Get dependency, install, image and external-operation approvals first.
Do not install silently or borrow user credentials, live home mounts, host
administration sockets or personal services as test targets. No Wolfram
deployment here. No alternate runtime substitution or public API rollout.

## Expected source and test areas

Disposable fixtures under `test/integration/`, development guest build
inputs and package/lock metadata only if approved. Research pointers:
[local runtime evidence](../../../../wiki/research/local-agent-sandboxes.md).

## Acceptance and checks

- Acceptance: satisfy A2 above. Segment acceptance: Existing local behavior is pinned and unchanged after extraction. An isolated Apple Silicon proof demonstrates the required guest and browser boundary.
- Check: run the index common checks and the following evidence checks.
- Run the real proof fixture explicitly. Demonstrate create, concurrent
  access, shutdown, reopen and cleanup. Confirm intended public access and
  rejection of controlled private destinations, host-only file and dummy
  credentials. Assert the browser changes the DOM and returns an image.
- Compare the verified local baseline with the proof in place. Evidence
  from an older container project or a pure mock cannot pass T01.

## Review gate

Focused Current review plus separate Standards and Spec reviews over T01. Pass the parity gate before the proof and the real local proof before T02. If either fails, stop; no silent runtime change. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-28/29 - A2 and T01

- Started at `7843b772010b2c07fdcfb0499bec228dd1a24e91` after A1.
  `git merge-base --is-ancestor` and `git log` confirmed segment base
  `439843f47b6671059ca971a16a015a0707558964`, one intervening commit.
  Complete tracked source diff: the three A1 modules and `test/test.ts`
  (same four blobs recorded for A1). No staged work. Unrelated modified
  `spec/backlog.md` excluded. Only new code: manual, non-packaged
  [Gondolin fixtures](../../../../test/integration/gondolin/README.md)
  (`prepare.mjs` 1d20019, `proof.mjs` 26ac298, README 997b83b).
- Approved isolated setup as documented there, macOS 26.4 arm64, Node
  26.15.1, Pi SDK 1.1.0, tmux 3.8a. `env -i`, private HOME/TMPDIR,
  script-disabled temporary npm install, HTTPS registry SHA-512 entries,
  Gondolin 0.15.0 native + krun, official alpine-base 0.5.0 aarch64
  (build 54dcf475-f250-58af-9aec-79b62dab0ad1). Verified archive SHA-256
  from pinned registry and all five manifest checksums. No repo dependency
  changes. `node prepare.mjs` initially failed before boot (qcow2 inferred);
  explicit raw disk succeeded. Signed Alpine 3.23 repositories, guest
  Alpine 3.23.7, Node 24.22.3, Chromium 149.0.7827.53-r0, DejaVu 2.37-r6,
  Playwright Core 1.60.0 npm tarball verified by SHA-512.
- `node proof.mjs` passed (byte-identical fixture copies). Two concurrent
  exec clients observed each other's atomic writes in the sole synthetic
  project. No original, sibling dummy credentials, escaping link, ambient
  key, SSH agent or host control socket access. Synthetic DNS and HTTP
  hooks: GET https://example.com/ returned Example Domain. Mediated host
  loopback returned 403 blocked by IP policy, private literal 10.77.0.1
  returned 403 by request policy (no LAN service contacted). Guest app on
  the same loopback port worked; host traps saw zero hits. Headless
  Chromium changed Click to 123 and returned a 480x240 PNG, 1621 bytes,
  SHA-256 `87cbe0f6c497f6b66ad1de9805b5f8b6234d833b26d212a7038b75a5ea3592df`.
  After shutdown, a new base VM without Playwright reopened both writes
  plus a stopped-state host input. This proves these boundaries, not all
  hostile inputs, general web protocols or production integration.
- `npm test` 346/346; `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`
  4/4; `npm pack --dry-run --json` 25 allowed; `node --check` both scripts
  and `git diff --check` clean. No provider, Wolfram or live-model test.
- `node --test test/integration/tmux-surface.test.ts` in disposable attached
  PTY (`tmux -L b7 -f /dev/null new-session -s parity`, client verified)
  and standalone with `env -u TMUX -u TMUX_PANE`: first run cancelled 8
  split cases after a 345s elapsed-time jump and both lost a detached tag.
  Canonical TMPDIR alone restored split coverage but not the tag. A local
  probe showed tmux emitted underscores instead of tab separators without
  a UTF-8 locale. `LC_ALL=en_US.UTF-8` restored tabs and lookup. With that
  clean environment and independent HOME/TMPDIR/TMUX_TMPDIR, attached
  17/17 (12 split + 5 detached), standalone 5/5 detached (split omitted as
  intended). Matches A1; non-UTF-8 limitation outside this proof unchanged.
- Setup began 22:02:07 CET, guest proof passed 22:23:52. First tmux run
  started 22:28 and unexpectedly crossed the 30-minute elapsed window at
  22:34. Stopped new testing until user approved 10 additional active
  minutes; two parallel-pair reruns took 41s and 43s plus a subsecond
  probe. One VM at a time (2 vCPU, 3 GiB), 1,414,708 KiB disposable tree
  measured. Image 106,095,794 B, declared guest responses 301,763,385 B,
  npm cache content 30,806,717 B; estimates, not metered wire or peak
  disk totals (approved caps 2 GiB transfer, 8 GiB additional disk).
- Independent focused Current, Standards T01 and Spec T01 reviews: PASS
  each, no findings, zero retries. Both segment reviewers inspected the
  full relevant tracked diff and all three untracked fixture files. All
  reused session check results rather than rerunning. Verified reviewed
  blobs, unchanged segment diff, VM closure, no live disposable tmux
  sessions and removal of this session's full temporary root (including
  SDK, caches, disks, synthetic data and review diff) at 10:38 CET.
- No blocker. T01 passed. Stop for a user-controlled Git checkpoint before
  a fresh 02.01 invocation.

### 2026-12-29 - Fixture blob correction

The staged index supersedes the mistaken filename mapping above:
`README.md` 26ac298, `prepare.mjs` 997b83b, `proof.mjs` 1d20019.
Only the labels were wrong; the reviewed and tested files are unchanged.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T01 only after its gate passes. Next slice: 02.01. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
