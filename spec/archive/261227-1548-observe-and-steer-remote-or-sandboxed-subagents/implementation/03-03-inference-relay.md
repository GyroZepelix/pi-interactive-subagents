# Slice 03.03: Relay inference only when remote credentials are absent

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T03 - Deliver SSH execution and inference`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review plus separate Standards and Spec reviews over T03.

## Outcome

Direct access wins; absent credentials use the authorized parent. Broken credentials, quota and failures never silently switch accounts. Two relayed children stream independently; cancellation, partial streams, lost receipts and restart do not leak credentials or repeat dispatch.

## Why this slice exists now

Establish direct execution and interruption behavior before multiplexing inference traffic.

## Relevant context

- D17/D44-D49: one shared parent inference handler for authorized runs
  over the existing channel. Target authentication wins. Only absent
  provider access uses the parent. Resolve the same selected model under
  parent authority. Never switch on a provider failure or take arbitrary
  child credentials, endpoints, headers or environment.
- Multiplex bounded independent streams and cancellation. The child alone
  executes tools. Preserve the final in memory for link-only loss and
  reconcile receipts. On process loss use ordinary Pi reporting, retry
  and continuation, not a novel recovery workflow or replay journal.
  Confirm the actual authentication path across Pi versions.

On conflict or uncertainty read the [plan](../plan.md): R3, Inference boundary and T03, Acceptance criteria A8 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

No separate proxy server, model-account override, upstream key export,
transcript payload logging, injection into the parent conversation or
custom recovery prompts. Get approval for live provider calls. Do not
substitute installation of third-party middleware for this contract.

## Expected source and test areas

Pi provider registration, shared bridge, runtime control and model
resolution in `pi-extension/subagents/`; deterministic fake providers and
SSH integration fixtures. [Provider evidence](../../../../wiki/research/rpc-child-observation-and-isolation.md#pi-inference-is-not-session-rpc).

## Acceptance and checks

- Acceptance: satisfy A8 above. Segment acceptance: The same controls work on a configured SSH target without manual bridge installation. Correct provider selection, expiry and explicit resume are verified.
- Check: run the index common checks and the following evidence checks.
- Use distinct sentinel accounts and two concurrent children. Compare
  native, absent, broken, exhausted and missing-parent routes. Check
  cross-child spoofing, sanitized diagnostics, partial tool calls, lost
  acknowledgment, timeout and parent replacement. Count calls and prove
  canceling one stream does not interrupt the other.
- Rerun T03 as one flow on an approved controlled SSH target with Pi
  provider fixtures. Establish supported-version results, not just mocks.

## Review gate

Focused Current review plus separate Standards and Spec reviews over T03. Prove direct and relayed execution, cache safety, reconnect and loss cases on a controlled target. A simulated SSH success alone does not close this segment. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-30 13:23 UTC - A8 and integrated T03 passed

- Started at `a552e080991befcd24834e341a664e38cbaf4986`. Verified T03
  base `e5d5838f46402bd5a598ba3cac6b3ee0a60b51c4` is an ancestor.
  Index clean, unrelated `spec/backlog.md` preserved. No dependencies
  or production settings changed.
- Under `pi-extension/subagents/` added `inference.ts` (target adapter)
  and `inference-relay.ts` (parent); changed `index.ts`, `pi-control.ts`,
  `ssh-{bootstrap,control,target}.ts` and `subagent-runtime-control.ts`.
  Updated `README.md`, `docs/agent-definitions.md`, `test/{test,ssh-bootstrap.test}.ts`,
  `test/integration/{ssh-bootstrap,ssh-lifecycle}.ts` and `fixtures/ssh-provider.mjs`.
  Added `test/inference.test.ts`, `test/integration/inference-auth.ts`
  and `test/integration/fixtures/ssh-relay.ts`.
- One registry-backed handler over existing SSH and private Pi controls.
  Recheck grants and bind the exact effective model; per parent clarification
  require a unique short ID or, when omitted, match the parent's selected
  model at authorization. Target access first, no switch on provider errors.
  Per-channel epochs, monotonic generation/settlement receipts, bounded
  text previews and one retained final. Only Pi on the target runs tools.
  No payload journal. Retry/overflow classes preserved without raw errors.
- Isolated HOME, TMPDIR, TMUX_TMPDIR, XDG_RUNTIME_DIR, UTF-8, SHELL=/bin/bash,
  no inherited child restrictions. macOS arm64 Node 26.15.1, Pi 1.1.0.
  - `npm test`: 356/356. `node --test test/{inference,ssh-bootstrap,ssh-control}.test.ts`:
    15/15 including isolated cold cache, authorization, spoofing,
    cancellation, partial calls, dropped receipts, expiry and restart.
    First two relay assertions exposed undefined optional fields in the
    in-process fake; fixed the fake to exercise JSON wire encoding.
  - `node --test test/integration/{pi-control,human-control}.test.ts` 6/6;
    `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts` 4/4.
    `node --test test/integration/tmux-surface.test.ts` in disposable
    attached Python PTY 17/17 and `env -u TMUX -u TMUX_PANE` detached 5/5.
  - `npm pack --dry-run --json`: 40 allowed files. Changed JS/TS
    `node --check`, Markdown fences, diff checks and spec validation passed.
- `PI_OFFLINE=1 node test/integration/inference-auth.ts` against locked
  1.1.0, installed 1.10.0 SDK via A8_PI_ENTRY (read-only), and disposable
  Linux 1.0.0 minimum. All completed an SDK request through the absent
  adapter. All denied unresolved stored commands (configured true on
  1.0/1.1 vs false on 1.10, source stored on all) and missing key variables.
  Configured, invalid and failing configured commands stayed direct.
- Approved disposable Linux arm64 Docker, cached Node 24.23.0 bookworm-slim,
  tmux 3.3a, flock 2.38.1, locked Pi 1.1.0, no installed bridge.
  Manifest-only npm ci and isolated minimum install without scripts.
  Fresh key and pinned OpenSSH stdio login as node. No networks, mounts,
  ports or forwarding during tests. Synthetic target loopback and parent
  extension providers only. No live model or external host.
  - `APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts`
    cold 19/0 (8 calls). After hardening, the cold-only assertion failed
    on a partially warm target (9/0, 3 calls): existing verified runtime
    bytes were reused. Approved `A6_WARM_RETRY=1` rerun 0/0 (8 calls).
    Both complete runs denied missing pwsh, loaded offline controls, sent
    one changed skill, preserved lazy reads and reclaimed obsolete versions.
  - `APPROVED_A7_SSH=a7-fixture APPROVED_A8_SSH=a7-fixture A7_CONFIG=<pinned-temp-config> node test/integration/ssh-lifecycle.ts`
    passed twice (30 connections each). Real terminal draft, RPC steer,
    correlated question, offline completion, one resume winner, grace
    expiry and explicit continuation. Two independent previews; cancel
    one, finish the other offline and answer one tool after reconnect.
    Direct initial, two question/answer pairs, expired question and resumed
    turn, plus invalid and exhausted once each, per run. No parent call
    on these failures or missing parent. One native retry. Replacement
    parent did not scan or regenerate; explicit new input ran once.
    No parent sentinel or diagnostic on target. First run's two native
    error sessions retained synthetic target diagnostics locally. Added
    message-end sanitization; combined marker file count stayed at two
    across the second proof.
  - Verified removal of the exact approved test container and owned
    temporary root, including key, settings, test logs and review diffs.
- Independent Focused 03.03 PASS, Standards T03 PASS, Spec T03 PASS,
  zero review retries. No blockers. Spec noted the intentionally pending
  progress update. Reviewers inspected source and reused the above checks.
  Compared full scoped diffs byte-for-byte before progress edits: HEAD
  (18 paths), T03 base (49 paths), both including untracked files via
  `--no-index`, excluding protected backlog.
- No backlog or glossary candidates. Other distributions, SDK versions
  and live accounts unverified. Stop for a user-controlled Git checkpoint
  before a fresh 04.01 invocation.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Check plan task T03 only after its gate passes. Next slice: 04.01. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
