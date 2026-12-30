---
schema_version: 1
episode_id: "2026-12-30-2051-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-30T20:51:48+01:00"
summary: "Slice 04.02 proved seven Pi tools in a real Gondolin guest, live parent file access and retained workspace continuation after shutdown."
kind: "gamemaster-checkpoint"
status: "partial"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "04.02"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/04.02

Date: 2026-12-30
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: partial
In one line: Slice 04.02 proved seven Pi tools in a real Gondolin guest, live parent file access and retained workspace continuation after shutdown.

## Goal

Attach a single confined role to the workspace store without exposing the checkout or changing ordinary Pi or SSH execution. Delegation was outside this checkpoint.

## How we approached it

We used the approved disposable Apple Silicon setup from the earlier runtime proof, adding ripgrep to the development image. A synthetic loopback provider drove a working-tree Pi TUI. Host and guest received different markers at identical absolute paths, in addition to the snapshot and live parent inputs. The provider checked the active tool set and the results of each operation. A second guest reopened the workspace and started without the first guest's temporary files.

## Key decisions

- **Separate launch path** - used the SDK to select custom tools explicitly rather than relying on a CLI override extension. This kept execution independent of normal local capability activation.
- **Operator-managed runtime** - verified a dedicated Gondolin installation and development disk without adding repository dependencies or provisioning anything at launch.
- **Independent lifetime evidence** - checked both runtime processes because a returned command does not account for background writers and the SDK can suppress close errors.

## What did not work

- **Early process lookup** - the probe read handles before lazy startup. Explicit VM start exposed both process identities for the shutdown check.
- **Fixture socket path** - the first run exercised the tools but inspected a long XDG path after Pi selected the short fallback. A shorter private runtime root made the cleanup assertion meaningful. The full rerun passed.

## Current state and where we left off

- Verified: the single-role implementation, focused review and disposal of the owned SDK, images, VMs, synthetic data and tmux servers. The implementation index advanced once.
- Pending: the next slice was not started. No Git checkpoint was made by the implementation session.

## Source of truth

- Work item 261227-1548-observe-and-steer-remote-or-sandboxed-subagents, `plan.md` R5/R6 and `implementation/04-02-guest-tools.md`: scope, approvals, proof details and limitations.
- `pi-extension/subagents/guest.ts`, `guest-pi.mjs`, `guest-owner.mjs`, `guest-files.cjs` and `workspace.py`: launch, execution and lifetime boundaries.
- `test/integration/gondolin/README.md` and `role.ts`: controlled real-guest proof.

## Verification

- Done: A10 passed with Pi 1.1.0 and Gondolin 0.15.0. Checked skill write denial, guest links, public HTTPS, guest loopback, controlled private denials, active removal refusal, failed boot, changed grants and explicit resume. Focused review passed without retries. Unit, workspace, socket, RPC/TUI, MCP, attached and detached tmux, package and spec checks passed.
- Not verified yet: live providers, other runtime versions, an external WebSocket endpoint or integrated delegation and browser behavior. Dream did not rerun guest tests.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: no implementation blocker. The sandbox terminology distinction is pending review, not an approved glossary entry.
- Next safe action: reconcile this checkpoint before a fresh 04.03 invocation.

## Dynamic knowledge trail

- `wiki/map.md`, `wiki/conventions/runtime-safety.md`, `wiki/architecture/data-ownership.md`, `wiki/conventions/development.md`: topic-specific dynamic knowledge.
- Lint queue: L1.
