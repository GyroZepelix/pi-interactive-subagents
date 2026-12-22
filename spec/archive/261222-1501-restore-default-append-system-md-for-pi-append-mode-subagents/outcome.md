# Outcome: Restore default APPEND_SYSTEM.md for Pi append-mode subagents

Work item: `261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents`
Disposition: completed
Date: 2026-12-22

## Delivered scope

Fresh Pi append launches pass one saved `APPEND_SYSTEM.md` before the profile
body: the trusted child project file takes precedence over the child agent
directory file. A flat Pi profile or individual Pi chain target can opt out
with `disable-default-append-system: true`. Replace and task routing are unchanged.

Strict v2/v3 snapshots replay the saved text and role, including a winning Pi
target. Older snapshots, opted-out launches and launches with no default keep
body-only append behavior. Updated all three published references, including
the limits on question tools.

## Deviations from plan

None.

## Verification summary

[Verification](./verification.md): focused tests 35/35, full tests 344/344,
package dry run 23 expected entries, Markdown and whitespace checks passed.
Independent contract-quality review passed with no findings or retries.
Operational validation and archive preflight passed. Wiki stale-status sweep:
zero hits.

## Retained, reverted, or transferred work

Retained the implementation, tests, references and evidence locally. No
migration, handoff or change to the unrelated backlog edit.

## Residual risks

Saved text intentionally survives trust withdrawal. Spawn fresh to refresh
instructions. Model-free checks verified generated flags and Pi loader order,
not live model or tmux behavior. No prompt-cache guarantee.

## Follow-up work items

Backlog candidates (not added): none.

## Source references

[Plan](./plan.md), `pi-extension/subagents/{agents,index,session}.ts`,
`test/test.ts`, `docs/agent-definitions.md`, `README.md` and
`skills/subagent-profiles/SKILL.md`.

## Wiki updates

- `wiki/conventions/agent-profiles.md`: Pi-only field placement and child trust selection.
- `wiki/architecture/data-ownership.md`: optional saved text in append-mode v2/v3.
- `wiki/index.md` and `wiki/log.md`: updated routes and maintenance record.
