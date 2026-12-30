# Slice 04.02: Confine a single role and persist its workspace

Plan: `../plan.md`
Implementation index: `./index.md`
Segment: `T04 - Deliver retained sandbox workspaces and verify the whole system`
Assurance: high - remote inference uses provider authority, guest isolation protects personal files and credentials, and autonomous deletion can lose unexported work.
Review required now: Focused Current review.

## Outcome

Host Pi's seven file, search and shell operations act only on guest files. Unsupported operations never fall through. Public web and guest loopback work, private services do not. Idle VM disposal preserves work.

## Why this slice exists now

Prove input boundaries and destructive cleanup independently before attaching a live guest.

## Relevant context

- D10/D14-D16/D26-D28/D34/D42: attach the proven private workspace to
  one Gondolin guest while Pi and its model stay on the host. Confine read,
  write, edit, grep, find, ls and bash. Align skill paths with a separate
  read-only approved view. Parent file access stops at the workspace.
- Apply positive-list checks before any executable grant. Gate unknown
  built-ins, unmediated extensions, nested routes and indirect actions until
  supported. Permit intended public web and guest loopback, not general
  private networks, forwarded credentials, home directory or host sockets.
  Stop idle guests while retaining files and guard against unsafe fallback.

On conflict or uncertainty read the [plan](../plan.md): R5, R6, Confinement and ownership and T04, Acceptance criteria A10 and Verification plan. Stop for correction on conflict.

## Constraints and non-goals

Do not claim guest isolation for host inference. No new desktop control,
private-network-wide exception, raw egress expansion, arbitrary execution
integration or silent use of a local tool. Do not release unconfined
delegation as an intermediate state.

## Expected source and test areas

Guest owner and file, search and shell adapters, launch/loadout replay,
activation and workspace modules, browser image and integration fixtures
from 01.02. See [runtime evidence](../../../../wiki/research/local-agent-sandboxes.md).

## Acceptance and checks

- Acceptance: satisfy A10 above.
- Check: run the index common checks and the following evidence checks.
- Repeat real VM proof with one working-tree Pi role and a synthetic
  provider. Use differing host and guest markers for all seven operations.
  Test absolute and relative paths, symlinks, skill reads, missing guest,
  restricted network and absence of non-granted host resources. Confirm
  host changes appear only through the private copy.
- Prove idle stop, parent access while stopped and restart using the same
  private files. Rerun local socket, RPC and MCP isolation checks.

## Review gate

Focused Current review. Reviewers apply the credible-harm blocker standard without widening scope. At most two reruns of an affected gate after targeted corrections.

## Attempt log

### 2026-12-30 19:49 UTC - A10 PASS

- Started at `487901bb5720dd4517762552870ef52f3f460cde`, the verified
  04.01 checkpoint and sole commit since T04 base
  `999c1a69a10801fed36d1f619a5ba85881734f89`. No staged work. Unrelated
  modified `spec/backlog.md` excluded throughout.
- Changed `pi-extension/subagents/`: new `guest.ts`, `guest-owner.mjs`,
  `guest-pi.mjs` and guest-only `guest-files.cjs`; integrated with
  `destinations.ts`, `index.ts`, `session.ts`, `pi-control-binding.ts`,
  `workspace.ts` and `workspace.py`. Updated `README.md`,
  `docs/agent-definitions.md`, `test/test.ts`, `test/workspace.test.ts`
  and the manual `test/integration/gondolin/{README.md,prepare.mjs,role.ts}`
  proof. Progress only in this packet and the implementation index.
- User via Gamemaster authorized exact operator-supplied Gondolin 0.15.0,
  native daemon, krun and verified local guest disk for sandbox only.
  No dependency/lockfile change, persistent install, automatic provisioning,
  live model, real project input or SSH. Only a trusted, owner-only
  installation is admitted; verify package tree, image and disposable disk
  before boot. Host Pi uses explicit SDK custom tools, not overrides with a
  built-in fallback. No delegation, chain or host integration grants here.
- The owner keeps a tree and writer lease from before VM boot, not just
  during foreground commands. A parent window drains and pauses guest VFS
  operations without dropping either lease. Check daemon exit and runner
  disappearance before releasing; uncertain shutdown stays locked. The
  parent can supply files, not read arbitrary guest paths.
- Approved private disposable setup per the
  [manual instructions](../../../../test/integration/gondolin/README.md):
  script-disabled HTTPS npm, checked SHA-512 lock, pinned archive SHA-256
  and five manifest checksums, signed Alpine packages plus checked
  Playwright. `node prepare.mjs` passed. Darwin arm64, Node 26.15.1,
  Pi 1.1.0, tmux 3.8a, Alpine 0.5.0 aarch64 base, Chromium 149.0.7827.53,
  Playwright 1.60.0. SDK inventory SHA-256 `654d63b4...dc8cc85`;
  dev disk `96abc97b3213f0aabf621225a221f973ae5e77a88d47ab9082cd9c9fcbb461f9`.
- `APPROVED_A10=synthetic PI_OFFLINE=1 node test/integration/gondolin/role.ts`
  passed. Working-tree parent registrations, actual detached Pi SDK TUI
  with synthetic loopback provider, real krun VMs. All seven operations
  distinguished identical absolute paths with different host/guest markers
  and used the private copy, not the changed checkout. Verified relative
  paths, guest symlinks, no escaping links, read-only approved skill, no
  ambient extension, credentials, SSH socket or original project access.
  Example Domain HTTPS GET and guest loopback passed; forced mediated
  loopback/private requests returned 403, host traps zero hits. Missing
  and incompatible SDKs refused; bad guest cwd shut down safely. Active
  removal denied, live parent input visible. Idle stop, stopped read/write,
  rejection of changed grants, continuation in a fresh VM with the same
  private files, second stop and removal passed.
- A preliminary VFS hook probe checked daemon handles before lazy startup
  and failed after close. Explicit start before handle capture proved both
  PIDs gone after close. First integrated run passed the tool sequence but
  checked a long XDG path instead of Pi's private short fallback. Switched
  the fixture to a short private XDG runtime directory and reran successfully,
  including the expanded negative cases. No product fallback to host tools.
- Clean `env -i`, temporary HOME/XDG/TMPDIR and tmux servers, UTF-8,
  SHELL=/bin/bash, no inherited child restrictions. `npm test` 359/359;
  `node --test test/workspace.test.ts` 7/7;
  `node --test test/integration/pi-control.test.ts` 4/4;
  `node --test test/integration/human-control.test.ts` 2/2 (RPC and TUI);
  `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`
  4/4. `node --test test/integration/tmux-surface.test.ts` 17/17 with
  attached disposable PTY, 5/5 detached under `env -u TMUX -u TMUX_PANE`
  (split cases intentionally absent). `npm pack --dry-run --json` 46
  allowed paths including guest assets. Guest syntax, whitespace and item
  validation passed.
- Independent Focused 04.02 review PASS, no findings, zero retries.
  Reviewer reused the checks above. Compared reviewed and final 17-path
  source/test/doc diffs byte-for-byte, including untracked files via
  `--no-index`, SHA-256
  `06515df188e7efab6a5c7878fcef3e106de006e17d682762d716e5aed6e53e39`.
- Setup to verified disposal 19:28:51 to 19:48:51 UTC including coding
  and review (30 active test minutes allowed). One 2 vCPU/3 GiB VM at
  a time. Archive 106,095,794 B, declared setup responses 303,117,903 B,
  npm cache 11,788 KiB, small proof GETs, measured tree 2,308,516 KiB
  plus a disposable disk during runs. Estimates, not wire or peak meters;
  within 2 GiB transfer and 8 GiB additional disk limits. Confirmed no
  remaining fixture VMs or live tmux servers and verified removal of the
  owned temporary root including SDK, images, fixtures and review diff.
- No blocker or backlog candidate. No claim of live provider, other SDK,
  WebSocket endpoint or full browser workflow testing here. Pending glossary
  candidate for the parent's closing review: **Sandbox destination**: A
  configured Gondolin guest for a Pi role's tools. A legacy Pi sandbox
  snapshot records a tool and extension loadout, not VM isolation.
  This prevents mistaking ordinary `SubagentLoadout` replay for confinement
  (`session.ts`, `guest-pi.mjs`). No glossary edit.
- Stop for a user-controlled checkpoint. Next Current 04.03, not started.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 04.03. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
