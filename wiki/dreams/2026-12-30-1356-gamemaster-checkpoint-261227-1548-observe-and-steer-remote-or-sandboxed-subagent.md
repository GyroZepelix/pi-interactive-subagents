---
schema_version: 1
episode_id: "2026-12-30-1356-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-30T13:56:44+01:00"
summary: "Verified direct SSH Pi lifecycle, independent terminal and RPC controls, link recovery, target expiry and explicit same-name continuation."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "03.02"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/03.02

Date: 2026-12-30
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: shipped
In one line: Verified direct SSH Pi lifecycle, independent terminal and RPC controls, link recovery, target expiry and explicit same-name continuation.

## Goal

Complete only slice 03.02. Prove that a person can watch a real target-owned Pi child and control it without making the viewer responsible for its lifetime.

## How we approached it

Started at the verified bootstrap checkpoint and extended the working-tree launcher and name registry. Ran focused simulations, then used an approved disposable Linux arm64 account with pinned OpenSSH stdio, no external network during testing and a loopback synthetic provider. An offline RPC parent launched real interactive Pi. We interrupted control separately from the terminal, restarted the parent, tried retargeting its alias and raced two continuations.

## Key decisions

- **Authority and ownership** - kept the session and writer on the target rather than exporting a foreign path to a local reader.
- **Receipt loss** - after the first real proof, tightened live-owner checks and probed a proposed run after a lost launch receipt instead of redispatching the task. Repeated the full controlled proof on the updated code.

## What did not work

- **Unversioned image lookup** - the generic local image tag was absent. The approved pinned cached version supplied the fixture without a pull. Both lifecycle runs passed.

## Current state and where we left off

- Shipped/verified: A7 passed at high assurance in the working tree. Independent focused review passed with no findings or retries. Cleanup of both disposable resources was verified.
- Pending: the index points at 03.03. The SSH segment remains open; no relay work, staging or commit occurred.

## Source of truth

- Work item packet `implementation/03-02-ssh-lifecycle.md` and its sibling index: evidence, review and slice boundary.
- `pi-extension/subagents/{index,ssh-control,ssh-target,ssh-owner,session}.ts`: routing and lifecycle.
- `test/integration/ssh-lifecycle.ts`, `test/integration/fixtures/ssh-provider.mjs`, `test/ssh-control.test.ts`: controlled and simulated verification.

## Verification

- Done: two controlled runs with Pi 1.1.0, Node 24.23.0 and tmux 3.3a. Each used one target session and 13 SSH connections. The draft survived RPC steering, a stale answer failed, offline completion arrived once, only one resume launched, and the seven-second fixture deadline stopped a pending child before explicit continuation. Each target log showed seven expected synthetic provider calls.
- Done: local Node 26.15.1 unit 355, SSH 8, Pi and human control 6, MCP 4, tmux attached 17 and detached 5 passed. Package inspection, changed-module syntax, documentation, diff and spec checks passed.
- Not verified yet: live inference, other target runtimes or relayed execution.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none for this slice.
- Next safe action: return the checkpoint to Gamemaster for the user-controlled Git boundary.

## Dynamic knowledge trail

- `wiki/map.md`: topic-specific dynamic knowledge.
- `wiki/overview.md`: topic-specific dynamic knowledge.
- `wiki/architecture/spawn-and-completion.md`: topic-specific dynamic knowledge.
- `wiki/conventions/runtime-safety.md`: topic-specific dynamic knowledge.
- `wiki/conventions/agent-profiles.md`: topic-specific dynamic knowledge.
- `wiki/architecture/messaging-and-resume.md`: topic-specific dynamic knowledge.
- `wiki/conventions/development.md`: topic-specific dynamic knowledge.
