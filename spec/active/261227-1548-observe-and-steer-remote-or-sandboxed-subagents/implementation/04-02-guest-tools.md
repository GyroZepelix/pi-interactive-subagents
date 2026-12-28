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

No attempts recorded.

## Completion and handoff

Append interrupted attempts with time, starting HEAD, changes, checks, failures, blockers and exact next action. Preserve earlier entries. On success record changed paths, acceptance evidence, review verdicts, uncertainty and next action. Update the checkbox and pointer only in [the index](./index.md). Do not close the segment yet. Next slice: 04.03. Stop for a user-controlled Git checkpoint; suggest Dream without invoking it.
