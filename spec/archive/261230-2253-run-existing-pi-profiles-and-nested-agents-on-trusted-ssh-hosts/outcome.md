# Outcome: Run existing Pi profiles and nested agents on trusted SSH hosts

Work item: `261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts`
Disposition: Completed
Date: 2026-12-30

## Delivered scope

C1-C7 delivered. Shared command and activation policy was extracted before changing behavior. The launching Pi authorizes the initial profile. The target resolves enabled extension entries, Codemode support and filtered MCP, and verifies readiness before task delivery. Direct SSH chains select the sole non-fork Pi target. Delegating roles use the target's installed spawning extension, profiles and accounts, including native AGY-first chains. Continuation rechecks grants. Grace expiry closes admission and stops the owned tree without stopping unrelated work.

## Deviations from plan

None. The verification used controlled service and AGY stand-ins, not live accounts.

## Verification summary

V1 passed before and after extraction (361 unit tests) and after implementation (362 unit, 15 SSH/inference, 4 MCP, 6 control, 5 detached and 17 attached tmux). Package dry run included 52 files. Git whitespace and operational spec checks passed.

V2/V3 used pinned OpenSSH and real Pi on isolated Linux. Verified target tool calls, filtering, missing capabilities, changed grants, both chain paths, named child questions and results, relay separation, viewer loss, reconnect and explicit continuation. Four owned PIDs stopped on expiry; an unrelated tmux session survived. A separate grandchild outlived its parent but not expiry. A prior HEAD session resumed without gaining its omitted MCP grant. Independent medium Contract-quality review passed with no findings or retries.

## Retained, reverted, or transferred work

Retained implementation, tests, operator documentation, profile guidance and evidence. Across attempts, 39 synthetic sessions had exit records and 27 selected synthetic MCP starts were observed. Verified cleanup of the disposable container, network, temporary roots and fixture keys. No persistent installation or transfer to a real server.

## Residual risks

Extensions are trusted code. Absent access for the directly controlled Pi can incur parent inference costs. Managed jobs require Linux job control and readable `/proc`; arbitrary code detaching outside a managed job is not sandboxed. Direct MCP startup checks for server tool registration within ten seconds, not resource-only service compatibility. No live service or production compatibility claim.

## Follow-up work items

Backlog candidates (not added): none.

## Glossary candidates

G1: **Direct SSH launch**: The Pi session controlled across SSH, whether it uses target inference or parent relay. Its children are server-local launches, not additional direct SSH launches. Reason: avoids conflating the control boundary with the `direct` inference route or applying relay to descendants. Source: `docs/agent-definitions.md` (SSH bootstrap and control), `pi-extension/subagents/{ssh-owner,subagent-runtime-control}.ts`.

Decision: G1 rejected by the user. No glossary change.

## Source references

- [Canonical plan](./plan.md) and [verification, including failures and recovery](./verification.md).
- `pi-extension/subagents/{capability-rules,agents,authority,index,ssh-resolve,ssh-target,ssh-owner,ssh-control,subagent-runtime-control,tmux}.ts` and `test/integration/{ssh-bootstrap,ssh-lifecycle}.ts`.

## Wiki updates

Corrected SSH selection, account, startup and ownership guidance in `wiki/overview.md`, `wiki/map.md`, `wiki/architecture/invariants.md`, `wiki/conventions/agent-profiles.md` and `wiki/conventions/runtime-safety/tool-and-extension-isolation.md`. Appended `wiki/log.md`. Stale-status sweep: zero hits. Left the previously documented historical link at `wiki/log.md:338` untouched. No glossary or backlog changes.
