# Verification: Observe and steer remote or sandboxed subagents

Work item: `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`
Date: 2026-12-30

## Environment

High assurance: delegated provider use, protection of personal data and
permanent removal of unexported work. [Plan](plan.md), [packet sequence
and checkpoints](implementation/index.md), [final commands, approvals,
measurements and teardown](implementation/04-04-system-verification.md).
Verified the working tree, not an installed extension. Darwin arm64,
Node 26.15.1, Pi 1.1.0, tmux 3.8a, Python 3.9.6, Git 2.50.1. Isolated
HOME, XDG, temp and tmux roots; UTF-8, Bash, no inherited child settings.
No personal project, account, persistent dependency or service change.

## Commands and checks

| Check | Result | Evidence |
| --- | --- | --- |
| `npm test` | 361/361 | Earlier before/after comparison in [01.01](implementation/01-01-local-parity.md), final local and portable regressions |
| `node --test test/integration/tmux-surface.test.ts` | 17/17 attached; 5/5 detached | Disposable PTY, then no TMUX/TMUX_PANE |
| `node --test` on pi-control, human-control and serial mcp-capability integration suites | 4/4, 2/2, 4/4 | Real sockets, terminal, RPC and synthetic MCP |
| `node --test test/{ssh-bootstrap,ssh-control,inference,workspace}.test.ts` | 22/22 after fixture fix | Fake transport, receipts, stream errors and real workspace/Git operations |
| Offline inference-auth, real SSH bootstrap and combined lifecycle | Passed | Pinned OpenSSH, isolated Linux arm64, Node 24.23.0, Pi 1.1.0, tmux 3.3a, synthetic providers |
| Gondolin prepare/proof, role and tree | Passed | SDK/native/krun 0.15.0, Alpine base 0.5.0, Playwright 1.60.0, Chromium 149.0.7827.53 |
| `npm pack --dry-run --json`, example loading, docs checks, Git whitespace and helper validation | Passed | 50 exact files; isolated entry and preflight with shipped examples |

## Requirement coverage

| Requirement | Evidence | Status |
| --- | --- | --- |
| R1, R4 (A5-A6) | [Portable launch](implementation/02-03-portable-launch.md), [real bootstrap](implementation/03-01-ssh-bootstrap.md): source and target authority, prompts, denials, skill dependencies and independent cache pins | Pass |
| R2 (A1, A3-A4) | [Sockets](implementation/02-01-pi-sockets.md), [human control](implementation/02-02-human-control.md): fresh/resume drafts, single answer, old records, independent inspection and v1 consumers | Pass |
| R3 (A6-A8) | [SSH lifecycle](implementation/03-02-ssh-lifecycle.md), [relay](implementation/03-03-inference-relay.md): real viewer, loss and offline results, explicit continuation, route, cancellation, failure and replay counts | Pass |
| R5 (A2, A10-A11) | [Boundary](implementation/01-02-gondolin-proof.md), [guest tools](implementation/04-02-guest-tools.md), [delegation](implementation/04-03-guest-delegation.md): private mounts, seven operations, restricted descendants, host exceptions, DOM change and PNG | Pass |
| R6 (A9-A11) | [Workspace](implementation/04-01-workspace-lifecycle.md) and real guests: dirty and empty seeds, adoption, conflicting edits, live and stopped reuse, export, active refusal and permanent inactive cleanup | Pass |
| A12 | [Final proof](implementation/04-04-system-verification.md): integrated regressions, package, documented setup and separate Wolfram blocker | Pass with experiment limitation |

## Review findings

See [implementation index](implementation/index.md) and individual packets
for independent focused and segment gates. Focused 04.04 passed without
retry. Expanded T04 and whole-plan Standards and Spec reviews each passed,
including one targeted coverage retry each on unchanged bytes. No final
findings. Complete implementation diffs verified against strict ancestors
439843f (whole), 999c1a6 (T04) and b4afff1 (04.04), including the untracked
example. Protected unrelated backlog excluded.

## Failures and skipped checks

The second temporary SSH staging copy lacked the worktree's Pi peer after
destination validation gained an SDK import. Fixed local test resolution,
repeated the failed group and verified cold bootstrap on real SSH.
No approved live-model lifecycle run; deterministic target and parent
providers exercised routing instead. The expected detached run lacks split
cases; the attached run exercised them.

## Unverified areas

Wolfram prerequisites only: verified Linux aarch64 with no usable /dev/kvm
and no Node, npm, QEMU aarch64 or Gondolin on the noninteractive PATH.
No remote VM execution, performance or recovery claim. Live accounts,
external host integrations and WebSocket services were not tested.
Public web access can disclose guest-readable files. Host integrations
are trusted code. Interrupted generations may need explicit continuation;
uncertain VM shutdown may leave a workspace locked. Export important work
before removal.
