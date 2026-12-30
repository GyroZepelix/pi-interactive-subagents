---
schema_version: 1
episode_id: "2026-12-30-2335-gamemaster-checkpoint-261230-2253-run-existing-pi-profiles-and-nested-agents-on-"
timestamp: "2026-12-30T23:35:28+01:00"
summary: "Existing Pi profiles now run with target-resolved tools on trusted SSH accounts, with native nested chains, separate inference authority and owned-tree expiry."
kind: "gamemaster-checkpoint"
status: "shipped"
work_item: "261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts"
current: "direct"
---

# Gamemaster checkpoint: 261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts/direct

Date: 2026-12-30
Work item: 261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts
Status: shipped
In one line: Existing Pi profiles now run with target-resolved tools on trusted SSH accounts, with native nested chains, separate inference authority and owned-tree expiry.

## Goal

The previous SSH smoke test launched a plain role but did not exercise the packages, MCP servers or delegation real profiles need. The goal was to run those profiles unchanged on a provisioned account without copying local integrations or credentials.

## How we approached it

We ran the clean local suite, extracted the common launch and activation rules with the old denials still in place, then repeated the suite. Direct execution came next: the source selected the profile while an offline target Pi resolved the requested capabilities. We exercised the actual writer with remote-only packages, a tool-free provider, late web registration, filtered MCP and Codemode. Only after that worked did we enable the server's own spawning extension and test its lifecycle under one SSH owner.

The Linux fixture used pinned OpenSSH over container stdio, with networking disconnected after provisioning. Synthetic model turns drove real Pi tool calls. The final probes also resumed a session from the starting revision and tested a grandchild surviving the exit of its intermediate parent.

## Key decisions

- **Direct versus nested chains** - direct control required one compatible Pi target; the server's native launcher retained AGY ordering and exhaustion-only fallback for children.
- **No distributed scheduler** - the remote parent handled child names, questions and results. The launching machine observed the root, not a second registry of every descendant.
- **Process ownership** - viewer lifetime was kept independent of lease renewal. The expiry proof checked live owned jobs and a separate witness session, not just missing panes.

## What did not work

- **Fixture provisioning** - a package stub lacked a version and a partial spawner install lacked the default status configuration. Correcting those inputs separated loader failures from model failures.
- **Observation** - the first tree assertion looked for a custom child notice in an interface that returns transcript messages. A later observable tool-result marker and target process checks established the intended state.
- **Missing account** - the first unauthenticated descendant waited at login. A target-only pre-input check turned this into a failure through its parent, with no descendant generation on the parent account.

## Current state and where we left off

- Shipped/verified: direct work T01-T03 passed, was independently reviewed and archived as completed. All disposable resources were removed. The working tree remained uncommitted.
- Pending: the supervising workflow owns the post-checkpoint terminology decision. No backlog candidates were added.

## Source of truth

- [Archived plan](../../spec/archive/261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts/plan.md), [verification](../../spec/archive/261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts/verification.md) and [outcome](../../spec/archive/261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts/outcome.md): contract, attempts, limitations and terminal state.
- `pi-extension/subagents/{index,ssh-resolve,ssh-target,ssh-owner,subagent-runtime-control,tmux}.ts`: current implementation. The starting revision was `02d2dec`.
- `test/integration/ssh-lifecycle.ts` and `test/integration/fixtures/ssh-{roles,tree}.mjs`: direct and nested proof drivers.

## Verification

- Done: final local suites passed 409 tests across unit, SSH/inference, MCP, control and both tmux modes. Package dry run, whitespace and spec checks passed. Real OpenSSH and Pi verified calls, drift refusal, reconnect, expiry, explicit continuation and account separation. Independent contract-quality review passed without retries.
- Not verified yet: live providers, GUI, production hosts and resource-only MCP service compatibility. These were not live-service tests.
- Remaining gate violations: none.

## Open questions, blockers, next safe action

- Open/blocked: no implementation blocker. The glossary candidate remains pending with Gamemaster.
- Next safe action: reconcile this checkpoint's episode and ledger with the archived outcome before closing choices.

## Dynamic knowledge trail

- [Agent profiles](../conventions/agent-profiles.md): topic-specific stale-fact correction.
- [Development](../conventions/development.md): topic-specific failure prevention.
- Lint queue: L2.
