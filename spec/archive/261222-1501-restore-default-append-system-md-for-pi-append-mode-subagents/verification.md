# Verification: Restore default APPEND_SYSTEM.md for Pi append-mode subagents

Work item: `261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents`
Date: 2026-12-22

## Environment

Direct, medium assurance: child project trust and replay across loadout formats.
Starting HEAD: `19b7bf4bacbfd3e51a6a0ff9a22cb7c2d2860076`. The active plan,
manifest and index row predated implementation. Unrelated `spec/backlog.md`
remained unstaged and unchanged (worktree blob `d98f8b722785d47d983aa2c60a24428f7e1c27b5`).
Node v26.15.1, Pi 1.1.0; temporary `PI_CODING_AGENT_DIR` and all inherited
`PI_SUBAGENT_*` variables unset for the tests.

## Commands and checks

| Check | Result | Evidence |
| --- | --- | --- |
| `node --test --test-name-pattern='APPEND_SYSTEM\|Pi profile defaults\|subagent loadout snapshot\|applySandboxToParts\|model-chain' test/test.ts` | Pass | 35/35, including real Pi resource loading without a model. |
| `npm test` | Pass | 344/344; no skips. |
| `npm pack --dry-run --json` | Pass | 23 entries; checked allowlist and all three published references against the parser. |
| `git diff --check` and Markdown checks | Pass | No whitespace errors, missing local link targets or unbalanced fences. |
| `uv run spec/scripts/manage-spec-item.py --root . validate --operational` | Pass | 24 items; no warnings. |

## Requirement coverage

| Requirement | Evidence | Status |
| --- | --- | --- |
| D1, A1 | `pi-extension/subagents/index.ts` and `test/test.ts`: ordered, distinct, escaped files for omitted and explicit append; Pi's `DefaultResourceLoader` received the original default and role. Missing or unavailable files never become literal prompts. | Pass |
| D2, A2 | Child cwd and agent directory select trust. Isolated trust, settings and file-read spy fixtures checked denial, unknown and malformed trust, explicit allowance, global fallback, no ancestor search, and no reads of untrusted project prompts or settings. | Pass |
| D3, A3 | `pi-extension/subagents/agents.ts` and launch preparation: strict booleans, indexed placement errors, independent chain targets, body-only opt-out, and native discovery in replace/task modes. | Pass |
| D4, A4 | `pi-extension/subagents/session.ts` and shared command builder: strict original/extended v2 and v3, unchanged legacy/v1, native Pi winner, saved replay after edits, deletion and trust changes, fresh lookup and no retroactive default. | Pass |
| D5 | `README.md`, `docs/agent-definitions.md` and `skills/subagent-profiles/SKILL.md` agree on placement, trust, precedence, saved text and question-tool differences. | Pass |

## Review findings

Independent direct contract-quality review (`append-contract-quality`): PASS,
zero retries. Reviewed all seven implementation/test/reference paths against
the plan and repository standards, including spawn and resume callers. Reused
the passing checks above; no blocking or non-blocking findings.

## Failures and skipped checks

No required check failed. No live model or tmux session was used. The repository
defines no separate lint, build or type-check script.

## Unverified areas

The model-free checks cover generated argv and SDK prompt order, not a live
provider or prompt-cache behavior. Saved append text intentionally survives
trust withdrawal; use a fresh spawn for current permissions and content.
