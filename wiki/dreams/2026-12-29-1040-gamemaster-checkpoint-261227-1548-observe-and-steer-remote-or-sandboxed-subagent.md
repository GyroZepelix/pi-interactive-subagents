---
schema_version: 1
episode_id: "2026-12-29-1040-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent"
timestamp: "2026-12-29T10:40:58+01:00"
summary: "The real Apple Silicon Gondolin proof closed T01 with guest Chromium, synthetic workspace isolation, fresh-VM persistence and local parity checks."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261227-1548-observe-and-steer-remote-or-sandboxed-subagents"
current: "01.02"
---

# Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/01.02

Date: 2026-12-29
Work item: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents
Status: shipped
In one line: The real Apple Silicon Gondolin proof closed T01 with guest Chromium, synthetic workspace isolation, fresh-VM persistence and local parity checks.

## Goal

Establish whether the chosen runtime can meet the local guest boundary before adding routing or control features. The earlier extraction had already passed local parity.

## How we approached it

After approval, the proof ran from a temporary copy of the fixtures on macOS arm64 with Gondolin 0.15.0 and krun. We checked the official archive and its five assets, then prepared a separate development disk with Alpine packages and an integrity-checked Playwright Core tarball. The host retained control. Only a disposable project crossed the boundary.

Two independent guest commands exchanged writes. A browser clicked a button served inside the guest on the same loopback port as a host trap. The host retrieved the resulting PNG. After shutdown the host added an input, then a different VM with the unmodified base image reopened the project. All test-owned resources were removed.

## Key decisions

- A real private network was unnecessary: the host loopback address reached the IP policy, while a private literal was rejected at the request policy. Neither test borrowed a personal service.
- An unmodified base VM distinguished workspace persistence from accidentally reusing the development disk.

## What did not work

- The first development disk boot failed when the SDK treated a raw copy as qcow2. Explicit raw format in the fixture resolved it.
- A wall-clock jump interrupted the attached suite and the first check window elapsed. After renewed approval, a canonical temporary path alone still left detached lookup failing. A locale comparison isolated the delimiter change; the corrected runs passed.

## Current state and where we left off

- Shipped/verified: slice 01.02 and segment T01 passed, with no production routing or repository dependency changes.
- Pending: the next slice is 02.01. No subsequent implementation started here.

## Source of truth

- `test/integration/gondolin/README.md`, `prepare.mjs` and `proof.mjs`: setup, guest actions and assertions.
- Work item `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`, `implementation/01-02-gondolin-proof.md`: approval limits, test versions, screenshot digest, failures, retries and review evidence.
- `pi-extension/subagents/tmux.ts` and `test/integration/tmux-surface.test.ts`: pane lookup and affected assertions.

## Verification

- Done: concurrent sharing, denied host files, credentials, socket and service, public HTTPS, DOM change, 480x240 PNG and fresh reopen. Unit 346/346, MCP 4/4, tmux 17/17 attached and 5/5 detached, package allowlist and spec checks passed. Focused, Standards and Spec reviews passed on first review.
- Not verified yet: production routing, live models, remote guests or unrestricted network behavior. Transfer figures are estimates, not metered totals.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: none for T01.
- Next safe action: have the parent reconcile the user-controlled Git checkpoint before a fresh implementation session.

## Dynamic knowledge trail

- `wiki/conventions/development.md`: topic-specific verification guidance.
