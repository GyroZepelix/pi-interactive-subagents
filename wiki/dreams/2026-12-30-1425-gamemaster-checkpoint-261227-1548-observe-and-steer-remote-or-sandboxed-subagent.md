---
schema_version: 1
episode_id: "2026-12-30-1425-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-30T14:25:52+01:00"
summary: "Verified target-first SSH inference and the shared parent relay with offline Pi authentication probes, interrupted streams and explicit continuation, closing T03."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "03.03"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/03.03

Date: 2026-12-30
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: shipped
In one line: Verified target-first SSH inference and the shared parent relay with offline Pi authentication probes, interrupted streams and explicit continuation, closing T03.

## Goal

Complete slice 03.03 without lending provider credentials, changing accounts after failures or repeating a tool call when an SSH receipt goes missing.

## How we approached it

We compared the installed SDK authentication paths with the locked development runtime, then exercised the minimum version in an isolated Linux fixture. We connected a target adapter to a parent registry handler through the existing controls and tested the wire protocol independently of the real SSH lifecycle. The integrated fixture used a direct loopback provider and a separate parent extension provider. It held two streams open, canceled one, finished the other while disconnected and answered the resulting question after reconnect.

## Key decisions

- **Authority:** The parent confirmed how to resolve short and omitted model selections without letting the target select a different account. A stored command that did not resolve yielded different configured flags on different SDKs, ruling out a boolean-only check.
- **Recovery:** Link-only recovery and loss of a controller were tested separately. The proof counted provider calls and tool effects, not just displayed results.
- **Diagnostics:** The first trial left synthetic native error text in two target session files. A message-end filter was added before repeating the combined trial. The count stayed at two across that second run and no parent marker appeared on target.

## What did not work

- **In-memory wire fake:** Two assertions compared absent optional properties to explicit undefined values. The corrected fake round-tripped JSON like the transport.
- **Cold cache assumption:** The first bootstrap pair transferred 19 and zero files. A later pair transferred nine and zero because verified content was still available. The cold assertion correctly failed. The separately approved warm retry transferred zero on both connections.

## Current state and where we left off

- Shipped/verified: the working-tree implementation, tests and documentation passed the slice and segment gates. The disposable fixture and its temporary files were removed.
- Pending: the parent-controlled checkpoint. The implementation index points to 04.01; that work was not started.

## Source of truth

- Work item 261227-1548-observe-and-steer-remote-or-sandboxed-subagents, `plan.md` R3 and A6-A8, and `implementation/03-03-inference-relay.md`: scope, commands and results.
- `pi-extension/subagents/{inference,inference-relay,pi-control,ssh-control,ssh-target,subagent-runtime-control}.ts`: routing and transport.
- `test/inference.test.ts` and `test/integration/{inference-auth,ssh-bootstrap,ssh-lifecycle}.ts`: repeatable verification boundaries.

## Verification

- Done: 356 unit tests, 15 focused tests, six control integrations, four MCP tests, 17 attached and five detached tmux tests, package allowlist, syntax, diff and spec checks. Offline SDK probes passed on Pi 1.0.0, 1.1.0 and 1.10.0. Both integrated Linux arm64 Pi 1.1.0 runs used 30 SSH connections and matched expected call counts. Focused, Standards and Spec reviews passed without retries.
- Not verified yet: live providers, other Linux distributions or other SDK versions.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none for the completed segment.
- Next safe action: return the reviewed checkpoint to the parent for Git handling.

## Dynamic knowledge trail

- `wiki/overview.md`, `wiki/conventions/runtime-safety.md`, `wiki/architecture/messaging-and-resume.md`, `wiki/conventions/development.md`: topic-specific dynamic knowledge.
