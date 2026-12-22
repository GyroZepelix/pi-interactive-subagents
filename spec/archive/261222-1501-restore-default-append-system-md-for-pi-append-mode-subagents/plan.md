# Plan: Restore default APPEND_SYSTEM.md for Pi append-mode subagents

Work item: `261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents`
Status: Planned
Created: 2026-12-22
Updated: 2026-12-22
Assurance: medium - a mistaken lookup can inject untrusted instructions, and saved prompts must replay across existing loadout formats. The change is local and reversible without migration.

## Goal

A new Pi append-mode child gets the same default `APPEND_SYSTEM.md` it would discover without the profile, then the unchanged profile body. Resuming that child reuses those two inputs, not today's files.

## Context

`pi-extension/subagents/index.ts` prepares Pi loadouts in `prepareAgentLaunch`. Both spawn and resume call `applySandboxToParts`, which currently passes only the identity artifact in append mode. In Pi 1.1.0 (repository) and 1.10.0 (installed), `dist/core/resource-loader.js` discovers the default only without explicit append sources. `resolvePromptInput` can treat a missing path as text. `dist/cli/args.js` collects repeated flags in order. Pi's `docs/configuration.md` describes project precedence, not concatenation of both defaults.

## Requirements and decision log

| ID | Confirmed decision | Reason |
| --- | --- | --- |
| D1 | For omitted or explicit `system-prompt: append`, pass `--append-system-prompt <saved-default-file>` before the existing `--append-system-prompt <body-file>`. Without a default, pass only the body. | Restore discovery without changing the role or inserting text in the task. |
| D2 | At fresh launch preparation only, select the existing trusted `<child-cwd>/.pi/APPEND_SYSTEM.md`, otherwise the existing `<child-agent-dir>/APPEND_SYSTEM.md`. Never read an untrusted project file. | A child may run outside the parent's project with a different agent directory. |
| D3 | `disable-default-append-system` is a strict YAML boolean, default `false`, on a flat Pi profile or an individual `cli: pi` chain target. `true` skips lookup in append mode only. | Let one role or attempt opt out without affecting others. |
| D4 | Save the selected text, not its path or a separate opt-out bit. Absent text means profile-only replay. No new trust check even after trust is withdrawn. | Keep the original instructions across edits and avoid a prompt change on resume. This is not a cache-hit guarantee. |
| D5 | Cover the contract with model-free tests and the three user-facing references below. | Inherited instructions can refer to tools the child lacks. |

## Implementation outline

- [x] **T01 - Parse and select.** In `pi-extension/subagents/agents.ts` use the existing boolean parser and field diagnostics, including indexed Pi targets. Keep the key invalid on chain roots, AGY targets and flat AGY/Claude profiles. In `index.ts` propagate the per-target value into the prepared definition. Select only for Pi append mode with an identity, after resolving `targetCwdForSession` and `effectiveAgentDir`, including each Pi target during chain preparation.
- [x] **T02 - Resolve trust at capture.** Pass the active trust decision into preparation, including recursion. Use it only for the matching cwd and agent directory. For a different child context use Pi's `ProjectTrustStore` for that agent directory and cwd, respecting explicit denial and the agent-directory `defaultProjectTrust` fallback only when no decision exists. Do not load project settings to establish trust. Unknown, interactive or ambiguous trust is not permission. No parent-directory prompt search, prompts for trust, or trust writes. Read an existing file before saving its text; never supply a missing or unreadable path as prompt content.
- [x] **T03 - Replay exactly.** In `pi-extension/subagents/session.ts` allow one optional `defaultAppendSystem` string only in append-mode v2/v3 loadouts. Validate the exact original or extended field set; reject malformed values, extra keys and inconsistent modes. Leave legacy and v1 shapes unchanged. Omit the field for opt-out or no file. In `applySandboxToParts` materialize saved text as a separate, uniquely named context artifact using `buildArtifactPath` and shell-escape its path like the identity. Write before passing it. Use the same path through the code for spawn and native resume, including a winning Pi target. Do not rediscover defaults, reload profiles or rewrite old snapshots on resume.
- [x] **T04 - Document and verify.** Update `docs/agent-definitions.md`, `README.md` and `skills/subagent-profiles/SKILL.md` for defaults, placement, precedence, opt-out and saved-copy semantics. Note that ordinary and native-resumed Pi children have `ask_question`, not the parent's `ask_user_question`; autonomous chain attempts omit both (`subagent-runtime-control.ts`). Do not rewrite inherited instructions.

## Acceptance and verification

Use temporary cwd, agent directory, trust and artifact fixtures in `test/test.ts`, isolated from real user files. Exercise parsing, `prepareAgentLaunch`, loadout write/read and `applySandboxToParts` rather than matching source text.

- **A1:** Omitted and explicit append produce two ordered flags with distinct existing files containing the selected default and exact body. Verify the effective order with Pi's `DefaultResourceLoader` without a model. Missing defaults and opt-out produce only the body, never a literal missing path.
- **A2:** Trusted project wins over agent-dir; absent, denied or unknown project falls back to agent-dir. Exercise different parent/child cwd and agent directories, including a trusted parent and untrusted child. Prove the untrusted file is not read.
- **A3:** Omitted, false, true and malformed booleans, invalid placements and mixed Pi chain targets behave independently. Replace keeps only `--system-prompt`; task keeps the body in the first message with no prompt flags. Neither mode interferes with Pi's native default discovery.
- **A4:** Round-trip v2/v3 and a Pi chain winner. After source edits, deletion, trust changes or profile edits, replay the original default and role. A fresh spawn sees current permitted inputs. Missing-at-spawn, opted-out and pre-fix append loadouts remain body-only even if a file appears. Preserve legacy/v1/v2/v3 replay and strict rejection of invalid snapshots.

Run `node --test --test-name-pattern='APPEND_SYSTEM|Pi profile defaults|subagent loadout snapshot|applySandboxToParts|model-chain' test/test.ts` (name the new suite `APPEND_SYSTEM`), then `npm test`, `npm pack --dry-run --json` and `git diff --check`. Check packaged docs and skill against the parser. No live model calls required.

## Out of scope

AGY or Claude runtime changes, question-tool changes, dotfiles, live prompt refresh, revocation checks on saved text, migrations, unrelated cleanup and any change to `spec/backlog.md` (including B6).

## Execution handoff

Read `item.yaml`, this plan and applicable repository instructions in full. Implement the smallest change meeting D1-D5 at medium assurance. Record verified outcomes, failures, skipped checks and residual uncertainty. Stop for approval before scope or assurance changes, new dependencies, migrations, destructive actions, paid runs, external writes, production actions, commits or pushes.
