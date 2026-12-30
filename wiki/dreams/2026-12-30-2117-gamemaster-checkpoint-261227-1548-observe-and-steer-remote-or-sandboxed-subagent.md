---
schema_version: 1
episode_id: "2026-12-30-2117-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-30T21:17:46+01:00"
summary: "Verified sandbox delegation, trusted host integration boundaries and Chromium export in slice 04.03, including a child surviving coordinator exit."
kind: "gamemaster-checkpoint"
status: "partial"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "04.03"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.03

Date: 2026-12-30
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: partial
In one line: Verified sandbox delegation, trusted host integration boundaries and Chromium export in slice 04.03, including a child surviving coordinator exit.

## Goal

Enable a sandbox twin to delegate read-only review without giving its reviewer the twin's shell, write or desktop powers. Prove the workflow through real Pi sessions and a local Gondolin guest.

## How we approached it

The starting point was the single-role guest implementation at `798c84c`. The working tree gained a controller-owned delegation path, per-run tool checks and a separate host integration preflight. The fixture ran Pi SDK terminal sessions against a synthetic provider, two competing children and local HTTP and MCP services. A later continuation exercised coordinator exit independently of the initial browser run.

## Key decisions

- **Reuse one guest** - kept private workspace ownership on the main controller and used a guest-only temporary marker to distinguish VM sharing from workspace persistence.
- **Test both selectors** - compared an operator's approved host identities with each role's grants. The hidden reviewer used its Pi target without an AGY launch.
- **Inspect the export after stop** - compared the retrieved PNG against the independent copy and checked it again after removing the managed workspace.

## What did not work

- **Indirect denial assertion** - the codemode proxy threw on an unknown tool rather than returning an undefined property. The corrected probe distinguished the rejection from tool availability.
- **Pane-loss simulation** - teardown inspection found a suspended fixture Pi and its MCP process after pane removal. After verifying the fixture identities, the owned processes were closed and their absence checked. The final proof quit Pi from the TUI and independently checked server exit. Early coordinator departure now reports interruption even when the remaining child succeeds.

## Current state and where we left off

- Verified: A11 and focused review passed, including one targeted re-review of the teardown correction. The disposable setup was removed.
- Pending: the parent-controlled Git checkpoint and the final slice. The implementation index points to 04.04; no work on it began here.

## Source of truth

- Work item `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`, `plan.md` R1 and R4-R6, `implementation/04-03-guest-delegation.md`: scope and reviewed proof.
- `pi-extension/subagents/guest.ts`, `guest-tree.ts`, `guest-pi.mjs`, `guest-owner.mjs` and `index.ts`: admission, role execution and settlement.
- [Manual proof](../../test/integration/gondolin/tree.ts) and [setup](../../test/integration/gondolin/README.md): reproducible local checks and approval boundaries.

## Verification

- Real Apple Silicon guest, Gondolin 0.15.0, Pi 1.1.0, Playwright 1.60.0 and Chromium 149.0.7827.53. The button changed from Click to 123 and the exported 480x240 PNG matched all 1621 bytes. Checked nested questions, resume drift, skill access, cap, hidden roles, denied writes, late and indirect registrations, result paging and guest lifetime.
- Unit suite 361 passed. Workspace 7, MCP 4, Pi control 4, human control 2, attached tmux 17 and detached tmux 5 passed. Package inspection, syntax, whitespace and spec checks passed.
- Not verified: live provider or external web service behavior, private-network filtering by a real web service, or cleanup guarantees on hard kill.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: no remaining slice blocker.
- Next safe action: return the reviewed working tree and this checkpoint to Gamemaster for Git checkpoint reconciliation.

## Dynamic knowledge trail

- `wiki/map.md`, `wiki/architecture/invariants.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/development.md`: topic-specific dynamic knowledge.
