# Wiki Log

Curated append-only timeline of durable wiki maintenance events. This is not a codebase changelog, commit log, or session transcript.

Use this shape for new entries:

- Heading: `## [YYYY-MM-DD] <kind> | <short title>`.
- Trigger: why the wiki was updated.
- Inputs: source paths, commit ranges, specs, verification, outcomes, URLs, or raw files used as evidence.
- Wiki pages changed: wiki files changed.
- Verification: checks or source verification.
- Notes: gaps, conflicts, stale areas, or exceptions.

## [2026-09-09] install | repo wiki template

- Trigger: user requested installation from `https://git.dgjalic.com/dgjalic/repo-wiki-template`.
- Inputs: protocol version 1 payload from `https://git.dgjalic.com/dgjalic/repo-wiki-template/install/template/`.
- Wiki pages changed: `wiki/AGENTS.md`, `wiki/index.md`, `wiki/log.md`, `wiki/state.md`, `wiki/raw/README.md`.
- Verification: required files and managed regions exist; existing files were preserved or merged; protocol validation result was recorded.
- Notes: installed payload may also create or merge root and spec files; initial codebase ingest is still needed.

## [2026-09-09] ingest | initial codebase ingest

- Trigger: user requested a source-grounded initial wiki seed.
- Inputs: clean working tree at analysis commit `e17580a389d2157629a594c706ccadb972c213ef`; tracked source, agent profiles, manifests, documentation, tests, and repository guidance.
- Completion status: Complete.
- Output pages: `wiki/overview.md`, `wiki/map.md`, `wiki/architecture.md`, `wiki/development.md`, `wiki/conventions/index.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/typescript-modules.md`, `wiki/index.md`, `wiki/log.md`, `wiki/state.md`.
- Verification: all maintained pages indexed; convention pages routed; links and cited paths resolved; ASCII, fences, whitespace, diff, secret-pattern, checkpoint, and write-scope checks passed.
- Notes: no eligible safe project check was available. Package metadata and stale integration interfaces need review; CI, release, lint, format, type-check, and earlier design rationale remain unverified.

## [2026-09-09] update | validated user-managed agent profiles

- Trigger: implementation of `260909-1230-harden-agent-profiles-and-adapt-the-fork` changed durable discovery, sandbox, package, and verification behavior.
- Inputs: `pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `package.json`, `package-lock.json`, `docs/agent-definitions.md`, integration fixtures, and the active work-item plan.
- Wiki pages changed: `wiki/index.md`, `wiki/overview.md`, `wiki/map.md`, `wiki/architecture.md`, `wiki/development.md`, `wiki/conventions/index.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/log.md`, and `wiki/state.md`.
- Verification: claims were checked against the implementation working tree; `npm test` passed 163 tests and controlled detached tmux sessions passed all 7 surface tests at 90 and 180 columns.
- Notes: package-provided profiles and legacy Pi package namespaces were removed. Model-consuming lifecycle checks remain approval-gated, and no Git checkpoint was advanced from the uncommitted implementation tree.

## [2026-09-09] update | focused profile safety corrections

- Trigger: independent implementation review identified durable edge cases in malformed override identity, generated loadouts, runtime-name persistence, and CLI-specific resume behavior.
- Inputs: `pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `pi-extension/subagents/session.ts`, `docs/agent-definitions.md`, focused regression tests, and the active work-item verification record.
- Wiki pages changed: `wiki/architecture.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, and `wiki/log.md`.
- Verification: source-grounded corrections, 171 passing unit tests, and a green controlled tmux surface suite before repeated independent review.
- Notes: invalid project identities fail closed, generated prompt artifacts use per-launch UUIDs, Pi resume guarantees do not apply to finished Claude children, and model-consuming lifecycle checks remain approval-gated.

## [2026-09-09] dream | completed profile-hardening session

- Trigger: `/dream` run after completing and independently reviewing the user-managed profile and runtime-hardening work item.
- Inputs: current session, `spec/active/260909-1230-harden-agent-profiles-and-adapt-the-fork/plan.md`, its `verification.md`, changed production source and tests, and current dynamic wiki pages.
- Wiki pages changed: `wiki/dreams/2026-09-09-1616-completed-session.md`, `wiki/observations.md`, `wiki/map.md`, `wiki/development.md`, `wiki/index.md`, and `wiki/log.md`.
- Verification: re-read changed files, checked relative links and tier separation, ran memory safety scans, confirmed all changes remain under `wiki/`, and ran `git diff --check`.
- Notes: the model-consuming lifecycle suite remains intentionally unverified; no `MEMORY.md` pointer was needed because existing index routes already cover the dynamic topics.

## [2026-09-10] dream | child capability launch

- Trigger: `/dream` run after completing and independently reviewing profile-extension-loading slice 02.01.
- Inputs: current session, `spec/archive/260909-1952-profile-extension-loading/plan.md`, its 02.01 packet and implementation index, changed runtime source, focused tests, and current profile/runtime wiki pages.
- Wiki pages changed: `wiki/dreams/2026-09-10-1752-completed-session.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/observations.md`, `wiki/index.md`, and `wiki/log.md`.
- Verification: claims checked against staged source and spec evidence; focused and full tests had passed; changed files were re-read, links and tier separation checked, memory safety scans run, and `git diff --check` passed.
- Notes: versioned resume and the T02 segment gate remain Current 02.02; model-consuming lifecycle tests remain approval-gated; no `MEMORY.md` pointer was needed because existing index routes cover both convention pages.

## [2026-09-10] dream | versioned resume

- Trigger: `/dream` run after completing profile-extension-loading slice 02.02 and the T02 high-assurance segment gate.
- Inputs: current session, `spec/archive/260909-1952-profile-extension-loading/plan.md`, its 02.02 packet and implementation index, changed snapshot/resume source and tests, review verdicts, and current runtime-safety and observation pages.
- Wiki pages changed: `wiki/dreams/2026-09-10-1843-completed-session.md`, `wiki/conventions/runtime-safety.md`, `wiki/observations.md`, `wiki/index.md`, and `wiki/log.md`.
- Verification: claims checked against source and spec evidence; focused, integrated, full unit, controlled tmux, Standards, and Spec gates had passed; changed wiki files were re-read, links and tier separation checked, memory safety scans run, and `git diff --check` passed.
- Notes: Current is 03.01 for documentation and final whole-plan verification; configured-model lifecycle testing remains approval-gated; no `MEMORY.md` pointer was needed because the existing runtime-safety route covers the durable update.

## [2026-09-10] update | finalized profile extension contract

- Trigger: final documentation slice for `260909-1952-profile-extension-loading` synchronized durable profile guidance with the verified capability-resolution and resume implementation.
- Inputs: implementation range `486f582398eb6a79666e3ec05e868d33546c49eb..8037ba8ad8822f65b7e92db4859c933d07a3b473`, Current 03.01, `pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `pi-extension/subagents/session.ts`, and the completed T01/T02 evidence.
- Wiki pages changed: `wiki/architecture.md`, `wiki/map.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/typescript-modules.md`, and `wiki/log.md`.
- Verification: claims were compared with source at HEAD; 198 unit tests, 7 isolated tmux tests, package inspection, removed-interface and stale-wiki searches, Markdown checks, spec validation, diff validation, and final expanded Standards and Spec reviews passed.
- Notes: `wiki/conventions/runtime-safety.md` already describes verified launch, activation, and resume invariants. `wiki/state.md` was unchanged because no ingest, lint, or dedupe checkpoint advanced. Configured-model lifecycle testing remains approval-gated.

## [2026-09-10] dream | final profile-extension verification

- Trigger: `/dream` run after completing Current 03.01 and the whole-plan profile-extension-loading verification gate.
- Inputs: current conversation, `spec/archive/260909-1952-profile-extension-loading/verification.md`, its 03.01 packet, final documentation and wiki diffs, review verdicts, and the failed archive capability check.
- Wiki pages changed: `wiki/dreams/2026-09-10-1958-completed-session.md`, `wiki/development.md`, `wiki/index.md`, and `wiki/log.md`.
- Verification: re-read changed wiki files, checked relative links and tier separation, ran memory safety scans, confirmed wiki-only Dream write scope, and ran `git diff --check`.
- Notes: implementation and whole-plan verification are complete, but the item remains active because the repository helper lacks `archive`; configured-model lifecycle testing remains approval-gated; no `MEMORY.md` pointer was needed because `wiki/development.md` is already routed from the index.

## [2026-09-10] dream | global profiles and provider safety

- Trigger: `/dream` run after completing and archiving the global five-profile configuration and safe Cursor provider migration.
- Inputs: current conversation, `spec/archive/260909-1928-create-global-scout-researcher-and-worker-profiles/{plan,verification,outcome}.md`, installed provider source, `docs/agent-definitions.md`, and current profile/runtime convention pages.
- Wiki pages changed: `wiki/dreams/2026-09-10-2217-completed-session.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/index.md`, and `wiki/log.md`.
- Verification: re-read all five changed wiki files; memory safety, relative-link, ASCII, fence, tier-separation, wiki-only write-scope, and diff checks passed.
- Notes: user-specific profile contents and external staged state remain episodic; no observation, `MEMORY.md` pointer, or state checkpoint update qualified.

## [2026-09-11] update | removed obsolete safe-bash guidance

- Trigger: implementation of `260910-2235-repair-agent-profile-drift-and-remove-obsolete-safe-bash` removed an unreachable packaged extension and synchronized current-state guidance.
- Inputs: `pi-extension/subagents/index.ts`, deleted `pi-extension/subagents/tools/safe-bash.ts`, legacy snapshot regressions in `test/test.ts`, package dry-run output, and the active work-item plan.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture.md`, `wiki/conventions/index.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/typescript-modules.md`, and `wiki/log.md`.
- Verification: current source and documentation searches found no remaining activation route or stale claim; all 199 model-free unit tests passed; package dry-run excluded the deleted module and repository-only files.
- Notes: archived historical references remain unchanged, `wiki/state.md` was unchanged because no ingest, lint, or dedupe checkpoint advanced, and model-consuming lifecycle tests remain approval-gated.

## [2026-09-14] dream | frozen subagent reply delivery

- Trigger: `/dream` run after Gamemaster reconciliation of the completed and archived direct implementation for `260914-1641-fix-frozen-subagent-reply-delivery`.
- Inputs: current conversation, `spec/archive/260914-1641-fix-frozen-subagent-reply-delivery/{plan,verification,outcome}.md`, changed transport/lifecycle source and tests, review verdicts, and current runtime wiki pages.
- Wiki pages changed: `wiki/dreams/2026-09-14-1744-gamemaster-checkpoint-260914-1641-fix-frozen-subagent-reply-delivery-direct.md`, `wiki/development.md`, `wiki/conventions/index.md`, `wiki/index.md`, and `wiki/log.md`.
- Verification: re-read changed files, checked the checkpoint marker and relative links, ran memory safety scans, confirmed wiki-only Dream write scope, and ran `git diff --check`.
- Notes: existing architecture and runtime-safety pages already held the core transport and recovery guidance; no observation, `MEMORY.md` pointer, or state checkpoint update qualified. The configured-model lifecycle suite remains approval-gated.

## [2026-09-16] update | correlated parent-question rendezvous

- Trigger: fixing `ask_question` children that generated fabricated waiting commentary after successfully asking the parent.
- Inputs: `pi-extension/subagents/question-protocol.ts`, `pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/index.ts`, focused tests, Pi 0.85.1 input-handler semantics, and work item `260916-2339-stop-child-generation-after-ask-question`.
- Wiki pages changed: `wiki/architecture.md` and `wiki/log.md`.
- Verification: model-free protocol, runtime, routing, tmux, packaging, spec, Markdown, and patch-integrity checks passed; the separately approved GPT-5.5 lifecycle test and both independent reviews also passed.
- Notes: `wiki/state.md` was unchanged because no ingest, lint, dedupe, or Git checkpoint advanced.

## [2026-09-22] update | settled subagent finalization

- Trigger: implementation of `260922-1641-finalize-subagents-only-after-agent-settlement` moved auto-exit from low-level run end to Pi's final settled notification and aligned the development baseline.
- Inputs: `pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/activity.ts`, deterministic lifecycle regressions in `test/test.ts`, `package.json`, `package-lock.json`, and the active work-item plan.
- Wiki pages changed: `wiki/overview.md`, `wiki/architecture.md`, `wiki/conventions/runtime-safety.md`, `wiki/development.md`, and `wiki/log.md`.
- Verification: the Pi 0.87.0 dependency graph, all 222 model-free unit tests, 9 tmux surface tests, and package contents passed before the durable guidance update.
- Notes: `agent_end` remains a recoverable waiting boundary; only `agent_settled` records terminal auto-exit activity. `wiki/state.md` was unchanged because no ingest, lint, dedupe, or Git checkpoint advanced. The model-consuming lifecycle check remains separately approval-gated.

## [2026-09-25] update | Antigravity harness contract

- Trigger: implementation of `260925-1525-add-antigravity-harness-support` added a third, read-only external harness with exact completed-conversation continuation.
- Inputs: `pi-extension/subagents/agy.ts`, `pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `pi-extension/subagents/session.ts`, focused tests, and the active plan.
- Wiki pages changed: `wiki/architecture.md`, `wiki/map.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/development.md`, and `wiki/log.md`.
- Verification: source claims were compared with the implementation and focused model-free tests; full safe verification and independent reviews are recorded in the work-item verification artifact.
- Notes: no external dotfiles or AGY settings were changed. `wiki/state.md` was unchanged because no ingest, lint, dedupe, or Git checkpoint advanced. Real prompt-free reads and exact live-model resume remain explicitly unverified without separate approval.

## [2026-09-25] retrospective | Antigravity lifecycle workflow

- Trigger: whole-lifecycle Dream retrospective after the successful Gamemaster implementation, archive, Dream checkpoint, and local commit for `260925-1525-add-antigravity-harness-support`.
- Inputs: the archived plan, verification, outcome, per-spec Dream ledger, checkpoint commit `92a772fe49ba84403fb32a7dc37c991549406635`, and current-session Gamemaster handoffs.
- Wiki pages changed: `wiki/dreams/retrospectives/260925-1525-add-antigravity-harness-support.md`, `wiki/observations.md`, and `wiki/log.md`.
- Verification: retrospective identity and lifecycle state matched; memory safety, relative links, append-only structure, catalog separation, wiki-only scope, and `git diff --check` passed.
- Notes: one target-local workflow observation proposes a report-only correction when terminal Implement output omits its required structured handoff. No skill edit is authorized.

## [2026-09-26] update | AGY parent workspace boundary

- Trigger: implementation of `260926-1205-allow-agy-subagents-to-read-the-parent-workspace` added bounded parent-repository reads and actionable permission-denial reporting.
- Inputs: `pi-extension/subagents/agy.ts`, `pi-extension/subagents/index.ts`, focused regressions in `test/test.ts`, user documentation, and the active work-item plan.
- Wiki pages changed: `wiki/architecture.md`, `wiki/conventions/runtime-safety.md`, `wiki/development.md`, and `wiki/log.md`.
- Verification: focused AGY tests, the full model-free unit suite, a temporary non-model repeatable-`--add-dir` discovery probe, documentation checks, package inspection, and patch/spec validation passed.
- Notes: strict version 2 snapshots replay the exact additional workspace list, while valid version 1 snapshots retain their original boundary. Live model cross-workspace reads and exact continuation remain approval-gated and unverified.

## [2026-09-26] update | configurable model fallback

- Trigger: implementation of `260926-1248-configurable-model-fallback` added ordered AGY/Pi fallback for read-oriented profiles.
- Inputs: `pi-extension/subagents/model-chain.ts`, parser/orchestration/registry changes, focused regressions in `test/test.ts`, user documentation, repository scout example, and the active work-item plan.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/development.md`, and `wiki/log.md`.
- Verification: source claims were compared with the implementation; deterministic model-free tests cover strict parsing, target extension resolution, preparation, terminal evidence, classifier boundaries, sequential outcomes, registry state, and widget metadata. Full safe verification and independent reviews are recorded in the work-item verification artifact.
- Notes: bare 429 and resource exhaustion intentionally accept temporary-throttling ambiguity. Target extensions remain full trusted grants. Live model exhaustion, switching, and winner continuation remain separately approval-gated and unverified.

## [2026-10-11] update | filtered MCP and codemode profile grants

- Trigger: implementation of `261002-1653-add-mcp-and-codemode-profile-access` established Pi 1.0+ codemode and exact ambient MCP server grants for flat Pi profiles.
- Inputs: `pi-extension/subagents/agents.ts`, `mcp-config.ts`, `index.ts`, `session.ts`, `subagent-mcp-control.ts`, `subagent-capability-activation.ts`, focused unit tests, the non-model MCP lifecycle fixture, and the active work-item plan.
- Wiki pages changed: `wiki/architecture.md`, `wiki/map.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/development.md`, and `wiki/log.md`.
- Verification: source claims were compared with the implementation; disposable local process/HTTP fixtures prove selected-versus-ambient loading, exposure/resources/prompt integrity, native failure diagnostics, credential-safe state, and teardown without a model call. Whole-plan checks and independent reviews are recorded in the work-item verification artifact.
- Notes: ambient file filtering does not sandbox declared trusted extensions. Version 2 Pi replay pins exact source/digest while version 1 and legacy snapshots retain their existing paths. Configured-model lifecycle testing remains approval-gated and unverified.

## [2026-10-11] dream | final MCP isolation checkpoint

- Trigger: `/dream` run after archived completion of Gamemaster checkpoint `261002-1653-add-mcp-and-codemode-profile-access/02.02`.
- Inputs: current session, `spec/archive/261002-1653-add-mcp-and-codemode-profile-access/{plan,verification,outcome}.md`, final Current evidence, local MCP fixture, review verdicts, and archive validation.
- Wiki pages changed: `wiki/dreams/2026-10-11-2220-gamemaster-checkpoint-261002-1653-add-mcp-and-codemode-profile-access-02-02.md`, `wiki/dreams/episodes.jsonl`, `wiki/dreams/by-spec/261002-1653-add-mcp-and-codemode-profile-access.md`, `wiki/observations.md`, and `wiki/log.md`.
- Verification: re-read changed files; memory safety, catalog identity/coverage, exact checkpoint marker, ledger-link and prior-section preservation, archive-aware sources, wiki-only scope, relative links, fences, and `git diff --check` passed.
- Notes: retained one tentative Dream-workflow observation about archive-aware checkpoint source references. No additional dynamic MCP guidance qualified because the implementation session had already updated the relevant durable pages. Live configured-model and real external MCP/OAuth behavior remain intentionally unverified.

## [2026-10-24] dream | activity snapshot diagnostic-string boundary

- Trigger: `/dream` run after Gamemaster checkpoint `261024-1918-fix-false-stalled-status-from-invalid-activity-snapshots/direct` (archived completed).
- Inputs: current session, `spec/archive/261024-1918-fix-false-stalled-status-from-invalid-activity-snapshots/{plan,verification,outcome}.md`, `pi-extension/subagents/{activity,status,index}.ts`, regression tests in `test/test.ts`, live Cursor activity-file observations, and the completion review verdict.
- Wiki pages changed: `wiki/conventions/runtime-safety.md`, `wiki/architecture.md`, `wiki/development.md`, `wiki/dreams/2026-10-24-1955-gamemaster-checkpoint-261024-1918-fix-false-stalled-status-from-invalid-activity.md`, `wiki/dreams/episodes.jsonl`, `wiki/dreams/by-spec/261024-1918-fix-false-stalled-status-from-invalid-activity-snapshots.md`, and `wiki/log.md`.
- Verification: re-read changed files; memory safety scan, catalog coverage, exact checkpoint marker uniqueness, ledger link, wiki-only scope, and `git diff --check` passed.
- Notes: live new-code widget behavior and in-child recorder sanitization remain unit-tested only because the live session loads the installed package. The AGY reviewer `read_file` denial was kept episodic only.

## [2026-10-25] update | AGY operator read policy preflight and denial diagnostics

- Trigger: implementation of `261025-0909-enable-read-anywhere-agy-subagents-via-operator-permission-policy` (T01, T02) changed durable AGY launch, resume, and denial behavior.
- Inputs: `pi-extension/subagents/agy.ts`, `pi-extension/subagents/index.ts`, `test/test.ts`, `README.md`, `docs/agent-definitions.md`, and the active work-item plan.
- Wiki pages changed: `wiki/architecture.md`, `wiki/conventions/runtime-safety.md`, and `wiki/log.md`.
- Verification: claims checked against the implementation working tree; focused AGY tests and the full unit suite passed in a clean `PI_SUBAGENT_*` environment.
- Notes: live AGY 1.4.7 behavior under the `read_file(*)` and `write_file(*)` policy is unverified until the approval-gated canary runs.

## [2026-10-25] dream | AGY deny-rule reporting and child test environment

- Trigger: `/dream` run after Gamemaster checkpoint `261025-0909-enable-read-anywhere-agy-subagents-via-operator-permission-policy/direct` (archived completed).
- Inputs: current session, `spec/archive/261025-0909-enable-read-anywhere-agy-subagents-via-operator-permission-policy/{plan,verification,outcome}.md`, `pi-extension/subagents/agy.ts`, live canary evidence, and review verdicts.
- Wiki pages changed: `wiki/conventions/runtime-safety.md`, `wiki/development.md`, `wiki/dreams/2026-10-25-0946-gamemaster-checkpoint-261025-0909-enable-read-anywhere-agy-subagents-via-operato.md`, `wiki/dreams/episodes.jsonl`, `wiki/dreams/by-spec/261025-0909-enable-read-anywhere-agy-subagents-via-operator-permission-policy.md`, and `wiki/log.md`.
- Verification: re-read changed files; memory safety scan, catalog coverage, exact checkpoint marker uniqueness, ledger link, relative links, wiki-only scope, and `git diff --check` passed.
- Notes: the canary procedure and AGY 1.4.7 baseline stayed episodic; secret-path denies remain proven only by mechanism on a harmless path.

## [2026-11-10] update | stale session context after replacement or reload

- Trigger: implementation of `261110-1508-fix-stale-ctx-crash-in-subagent-result-renderer` (T01, T02) fixed a pi crash from stale extension context and changed durable shutdown and delivery behavior.
- Inputs: `wiki/raw/2026-11-10-stale-ctx-crash-in-subagent-result-renderer.md` (untrusted handoff), `pi-extension/subagents/index.ts`, `test/test.ts`, pi 1.5.1 `core/agent-session-runtime.js` and `core/agent-session.js`, and the active work-item plan.
- Wiki pages changed: `wiki/conventions/runtime-safety.md`, `wiki/index.md`, `wiki/state.md`, and `wiki/log.md`.
- Verification: claims checked against the implementation working tree and pi 1.5.1 shutdown-then-invalidate ordering; the full unit suite passed in a clean `PI_SUBAGENT_*` environment.
- Notes: the real-pi manual check of `/reload` with a running subagent was not run; the delivery guard is unit-tested only.

## [2026-11-10] dream | fresh-instance lifecycle tests and renderer test theme

- Trigger: `/dream` run after Gamemaster checkpoint `261110-1508-fix-stale-ctx-crash-in-subagent-result-renderer/direct` (archived completed).
- Inputs: current session, `spec/archive/261110-1508-fix-stale-ctx-crash-in-subagent-result-renderer/{plan,verification,outcome}.md`, `pi-extension/subagents/index.ts`, regression tests in `test/test.ts`, and the completion review verdict.
- Wiki pages changed: `wiki/conventions/typescript-modules.md`, `wiki/dreams/2026-11-10-1527-gamemaster-checkpoint-261110-1508-fix-stale-ctx-crash-in-subagent-result-rendere.md`, `wiki/dreams/episodes.jsonl`, `wiki/dreams/by-spec/261110-1508-fix-stale-ctx-crash-in-subagent-result-renderer.md`, and `wiki/log.md`.
- Verification: re-read changed files; memory safety scan, catalog coverage, exact checkpoint marker uniqueness, ledger link, wiki-only scope, and `git diff --check` passed.
- Notes: the runtime-safety stale-context rule was already written during implementation and was not duplicated. The mistaken placeholder reviewer launch and the skipped manual tmux check stayed episodic only.

## [2026-11-12] update | file-based subagent completion and AGY SSH login

- Trigger: implementation of `261112-1059-detect-subagent-completion-without-screen-scraping-and-fix-agy-ssh-login` after children in narrow tmux panes never reported back and AGY children failed login when tmux had been attached over SSH.
- Inputs: session `17fabee1` artifacts and AGY CLI logs, isolated tmux reproductions, `pi-extension/subagents/{tmux,agy,index}.ts`, `test/test.ts`, `test/integration/tmux-surface.test.ts`, and the active work-item plan.
- Wiki pages changed: `wiki/architecture.md`, `wiki/conventions/runtime-safety.md`, and `wiki/log.md`.
- Verification: unit suite passed; full integration runs passed except one intermittent unrelated failure per run (live model output, operator pane focus), each passing on isolated reruns; a negative control confirmed the narrow-pane test hangs without `capture-pane -J`.
- Notes: AGY `/dev/null` stdin does not shorten its 60-second login wait; no early-kill path was added by user choice.

## [2026-11-12] dream | integration flake triage observation

- Trigger: `/dream` run after Gamemaster checkpoint `261112-1059-detect-subagent-completion-without-screen-scraping-and-fix-agy-ssh-login/direct` (archived completed).
- Inputs: current session, `spec/archive/261112-1059-detect-subagent-completion-without-screen-scraping-and-fix-agy-ssh-login/{plan,verification,outcome}.md`, `pi-extension/subagents/{tmux,agy,index}.ts`, the tests, integration run logs, and the contract-quality review verdict.
- Wiki pages changed: `wiki/observations.md` and `wiki/log.md`. The run's episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: DISCARD `wiki/observations.md` "Read-only reviewers may still alter the Git index while trying to include untracked files" - aged 13 work items without recurrence; this session's read-only review over untracked files left the index unchanged.
- Verification: re-read changed files, ran the metrics gate against the pre-write snapshot, and ran the memory safety scan.
- Notes: completion-signal and AGY SSH guidance was already written during implementation and was not duplicated.

## [2026-11-12] update | Pi profile defaults and shipped profile skill

- Trigger: implementation of `261112-1435-default-pi-subagents-to-auto-exit-append-and-lineage-only-and-ship-a-profile-ski` after a profile that omitted `auto-exit` left its child waiting in its pane.
- Inputs: `pi-extension/subagents/index.ts`, `test/test.ts`, `test/integration/subagent-lifecycle.test.ts`, `docs/agent-definitions.md`, `README.md`, `package.json`, `skills/subagent-profiles/SKILL.md`, and the active work-item plan.
- Wiki pages changed: `wiki/conventions/agent-profiles.md`, `wiki/development.md`, `wiki/overview.md`, and `wiki/log.md`.
- Verification: unit suite and full integration suite passed (one unrelated screen-scraping flake passed on isolated rerun); package skill discovery confirmed through Pi's package manager.
- Notes: Pi-only omitted-field defaults are now `auto-exit: true`, `system-prompt: append`, and `session-mode: lineage-only`; Claude, AGY, and resume behavior are unchanged.

## [2026-11-12] dream | Pi profile defaults checkpoint

- Trigger: `/dream` run after Gamemaster checkpoint `261112-1435-default-pi-subagents-to-auto-exit-append-and-lineage-only-and-ship-a-profile-ski/direct` (archived completed).
- Inputs: current session, `spec/archive/261112-1435-default-pi-subagents-to-auto-exit-append-and-lineage-only-and-ship-a-profile-ski/{plan,verification,outcome}.md`, `package.json`, `test/integration/agents/test-defaults.md`, integration run logs, and `wiki/observations.md`.
- Wiki pages changed: `wiki/development.md`, `wiki/observations.md`, and `wiki/log.md`. The run's episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: MOVE `wiki/observations.md` "Full integration runs can fail one unrelated test intermittently" - promoted to `wiki/development.md` after a second independent item needed the isolated rerun.
- Disposition: SUPERSEDE `wiki/development.md` "Integration fixtures define `session-mode`, body and `system-prompt` behavior" - the new `test-defaults` fixture omits those fields.
- Disposition: SUPERSEDE `wiki/development.md` "limits publication to runtime source" - `package.json` `files` now includes `skills/`.
- Verification: re-read changed files, ran the metrics gate against the pre-write snapshot, and ran the memory safety scan.
- Notes: Pi default semantics were written to `wiki/conventions/agent-profiles.md` during implementation and were not duplicated.

## [2026-11-12] update | Pi system-prompt task opt-in

- Trigger: implementation of `261112-1521-add-system-prompt-task-option-for-pi-profiles` added `system-prompt: task`.
- Inputs: `pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `test/test.ts`, `docs/agent-definitions.md`, and the active work-item plan.
- Wiki pages changed: `wiki/conventions/agent-profiles.md` and `wiki/log.md`.
- Verification: `npm test` passed 304 tests; claims checked against the implementation working tree.
- Notes: replaces the earlier statement that body-in-task routing was no longer available; omitted `system-prompt` still means `append`.

## [2026-11-18] update | Subagent capability registries and skill semantics

- Trigger: implementation of `261118-1208-subagent-only-capability-registry-for-mcp-extensions-and-skills`.
- Inputs: `pi-extension/subagents/{agents,index,mcp-config,session}.ts`, `docs/agent-definitions.md`, the active plan and verification.
- Wiki pages changed: `wiki/conventions/agent-profiles.md`, `wiki/architecture.md`, and `wiki/log.md`.
- Verification: `npm test` 311/311, MCP capability integration 4/4, lifecycle integration 8/8; claims checked against the implementation working tree.
- Notes: replaces ambient-only package/MCP lookup statements and the startup `/skill:` skill meaning.

## [2026-11-18] dream | Gamemaster checkpoint 261118-1208 direct

- Trigger: `/dream` run after Gamemaster checkpoint: 261118-1208-subagent-only-capability-registry-for-mcp-extensions-and-skills/direct.
- Inputs: current conversation, `test/integration/mcp-capability.test.ts`, Pi `extensions/mcp/oauth.js`, archived plan, verification, and outcome of the item, `wiki/development.md`.
- Wiki pages changed: `wiki/development.md`. The run's episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: MERGE `wiki/development.md` "starts isolated Pi SDK sessions without prompting a model" - added registry-server coverage and the seeded OAuth store key shape.
- Verification: re-read changed files, ran the metrics gate against the pre-write snapshot, ran memory safety scan.
- Notes: registry and skill semantics were written to `wiki/conventions/agent-profiles.md` during implementation and were not duplicated; no lint-queue entries.

## [2026-11-22] dream | Gamemaster checkpoint 261122-1959 direct

- Trigger: `/dream` run after Gamemaster checkpoint: 261122-1959-headless-rpc-mode-subagents/direct.
- Inputs: current conversation, `spec/archive/261122-1959-headless-rpc-mode-subagents/{plan,verification,outcome}.md`, `pi-extension/subagents/{tmux,index,status}.ts`, `test/test.ts`, `test/integration/tmux-surface.test.ts`, `README.md`, and the changed wiki pages.
- Wiki pages changed: `wiki/architecture.md`, `wiki/conventions/runtime-safety.md`, `wiki/development.md`, `wiki/map.md`, `wiki/conventions/typescript-modules.md`, and `wiki/log.md`. The run's episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/architecture.md` "The extension creates a detached right-hand tmux split" - surface is now chosen between split and the private detached server, and panes are tagged.
- Disposition: SUPERSEDE `wiki/architecture.md` "The current schema accepts only `status.enabled`" - config now also accepts optional `maxConcurrent`.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Results cancelled by shutdown are not re-delivered to the replacement session" - aborted watches no longer close child panes, and live orphans are steered instead of resumed.
- Disposition: SUPERSEDE `wiki/development.md` "Pi must run inside tmux, for example" - only the tmux executable is required; outside tmux children are detached.
- Disposition: MERGE `wiki/development.md` "Prefer a controlled detached tmux session when an active Pi TUI may compete for pane focus" - added the attached-only split cases and the detached cases that run without `$TMUX`.
- Disposition: MERGE `wiki/map.md` "tmux availability, pane lifecycle, command delivery" - added detached surfaces, handle routing, pane tags, and live-pane lookup.
- Disposition: MERGE `wiki/conventions/typescript-modules.md` "Implementation modules expose focused named functions" - added the tmux transport seam and the new test setters.
- Verification: re-read changed files, ran the metrics gate against the pre-write snapshot, and ran the memory safety scan.
- Notes: `wiki/overview.md` stale tmux-only lines were corrected by the Implement completion step before this run, not by Dream. E2E harness mechanics stay episodic. No lint-queue entries.

## [2026-11-25] update | Optional and required MCP servers in agent profiles

- Trigger: implementation of `261125-1133-optional-and-required-mcp-servers-in-agent-profiles`.
- Inputs: `pi-extension/subagents/{agents,mcp-config,index}.ts`, `test/test.ts`, `docs/agent-definitions.md`, the active plan.
- Wiki pages changed: `wiki/conventions/agent-profiles.md` and `wiki/log.md`.
- Verification: `npm test` passed; claims checked against the implementation working tree.
- Notes: supersedes the statement that every missing or disabled MCP selection fails before pane creation; that now applies only to `required: true` entries.

## [2026-11-25] dream | Gamemaster checkpoint 261125-1133 direct

- Trigger: `/dream` run after Gamemaster checkpoint: 261125-1133-optional-and-required-mcp-servers-in-agent-profiles/direct.
- Inputs: current conversation, `spec/archive/261125-1133-optional-and-required-mcp-servers-in-agent-profiles/{plan,verification,outcome}.md`, `pi-extension/subagents/{agents,mcp-config,index}.ts`, `test/test.ts`, `wiki/architecture.md`, `wiki/development.md`, `wiki/conventions/agent-profiles.md`.
- Wiki pages changed: `wiki/architecture.md` and `wiki/log.md`. The run's episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/architecture.md` "invalid/disabled selected MCP entries" - only missing or disabled `required: true` MCP entries now fail before pane creation; optional ones are skipped.
- Verification: re-read changed files, ran the metrics gate against the pre-write snapshot, ran memory safety scan.
- Notes: optional and required MCP semantics were written to `wiki/conventions/agent-profiles.md` during implementation and were not duplicated. The child-env test leak is already covered by `wiki/development.md`. No lint-queue entries.

## [2026-11-25] lint | Gamemaster lint launch 261125-1133

- Trigger: `/skill:wiki-lint` run, launched by Gamemaster for `261125-1133-optional-and-required-mcp-servers-in-agent-profiles`, with user-approved proposals P1, P2, P3, P4, P5, P6, P7, P9, P10, P11, P12, P13, P14, P15.
- Inputs: wiki-lint report of this run, metrics summary before applying, `package.json`, `package-lock.json`, `README.md`, `pi-extension/subagents/{agents,index,session,mcp-config,subagent-mcp-control,subagent-runtime-control}.ts`, `spec/archive/260909-1952-profile-extension-loading/plan.md` (Decision D16), `git log`, and the Wiki Structure Standard.
- Wiki pages changed: `wiki/index.md`, `wiki/overview.md`, `wiki/architecture.md`, `wiki/architecture/spawn-and-completion.md`, `wiki/architecture/messaging-and-resume.md`, `wiki/architecture/data-ownership.md`, `wiki/architecture/invariants.md`, `wiki/architecture/integrations-and-tradeoffs.md`, `wiki/development.md` (moved to `wiki/conventions/development.md`), `wiki/conventions/index.md` (removed), `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/typescript-modules.md`, `wiki/observations.md`, `wiki/log.md`.
- Disposition: DISCARD `wiki/overview.md` "No tracked CI, release, formatter, linter, or non-emitting type-check configuration exists" - P1, duplicated by the overview boundaries bullet and the development Current limitations bullet.
- Disposition: SUPERSEDE `wiki/overview.md` "Runtime APIs use a verified Pi 0.87.0 development baseline" - P5, `package.json` requires Pi 1.0+ and the lockfile resolves Pi 1.1.x.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "Declaring `builtin-tools`, `mcp-servers`, or `extensions` on `cli: claude`" - P2, `agents.ts` also rejects `inherit-skills` on Claude profiles.
- Disposition: SUPERSEDE `wiki/architecture.md` "`subagent-mcp-control.ts` for selected ambient servers" - P3, the control loads for every selected MCP reference, including registry-scoped ones.
- Disposition: SUPERSEDE `wiki/architecture.md` "no design history predates the repository's single current commit" - P4, the repository has many commits; only rationale before the import commit is unavailable.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Pi 0.87.0 dispatches lifecycle handlers in extension load order" - P7, D16 verified Pi 0.85.1 and the 1.0+ baseline is not re-recorded; labelled Needs review.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "New Pi profile launches persist a strict version 2 `mcp-capabilities` snapshot" - P6, launches with skills, `inherit-skills: false`, or registry MCP references persist version 3 `registry-capabilities`.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "or nesting-inconsistent version 2 snapshots. Resume re-reads each exact stored MCP source" - P6, parsing and resume also cover version 3 snapshots and skill files.
- Disposition: MOVE `wiki/architecture.md` "Spawn and completion flow" - split to `wiki/architecture/spawn-and-completion.md` at HARD_PAGE_WORDS
- Disposition: MOVE `wiki/architecture.md` "Messaging and resume" - split to `wiki/architecture/messaging-and-resume.md` at HARD_PAGE_WORDS
- Disposition: MOVE `wiki/architecture.md` "Data ownership" - split to `wiki/architecture/data-ownership.md` at HARD_PAGE_WORDS
- Disposition: MOVE `wiki/architecture.md` "Invariants" - split to `wiki/architecture/invariants.md` at HARD_PAGE_WORDS
- Disposition: MOVE `wiki/architecture.md` "Integrations and tradeoffs" - split to `wiki/architecture/integrations-and-tradeoffs.md` at HARD_PAGE_WORDS
- Disposition: DISCARD `wiki/index.md` "Unverified: no tracked CI, release, formatter, linter, type-check configuration" - P10, router holds routes only; facts remain in the development page and the architecture integrations leaf.
- Disposition: DISCARD `wiki/index.md` "Deferred: general stop/interrupt controls, correlation-safe acknowledgment" - P10, router holds routes only; the fuller deferred list remains in the development page Current limitations.
- Disposition: SUPERSEDE `wiki/index.md` "[Wiki instructions](./AGENTS.md): Scoped rules for durable memory maintenance" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[Wiki log](./log.md): Chronological maintenance log" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[Wiki state](./state.md): Ingest and maintenance state" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[Raw sources](./raw/README.md): Rules for untrusted raw inputs" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "Purpose, deliverable, stack, boundaries, and known metadata drift" - P11, trigger-style route; the overview has no metadata-drift content.
- Disposition: SUPERSEDE `wiki/index.md` "[Repository map](./map.md): Key modules, public extension surfaces" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[Architecture](./architecture.md): Spawn, messaging, persistence, sandbox" - P9 and P11, routing page route plus one trigger route per architecture leaf.
- Disposition: SUPERSEDE `wiki/index.md` "Prerequisites, available checks, test boundaries, and change workflow" - P11 and P12, trigger-style route to the relocated page.
- Disposition: DISCARD `wiki/index.md` "Routing for repository-specific working rules" - P13, the guidance-folder index was retired.
- Disposition: SUPERSEDE `wiki/index.md` "[Agent profiles](./conventions/agent-profiles.md): Validated user-managed profiles" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[Runtime safety](./conventions/runtime-safety.md): Tool isolation, resume invariants" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[TypeScript modules](./conventions/typescript-modules.md): ESM imports, module boundaries" - P11, trigger-style route.
- Disposition: SUPERSEDE `wiki/index.md` "[Observation queue](./observations.md): Tentative findings for later Dream comparison" - P11, trigger-style route.
- Disposition: MOVE `wiki/development.md` "Development" - moved to `wiki/conventions/development.md` to fit the structure standard
- Disposition: SUPERSEDE `wiki/development.md` "focused source module identified in [Repository Map](./map.md)" - P12, relative link target changed to `../map.md` for the new path only.
- Disposition: DISCARD `wiki/conventions/index.md` "Repository conventions are recorded only when supported by instructions" - P13, covered by the `wiki/AGENTS.md` write path.
- Disposition: DISCARD `wiki/conventions/index.md` "validated frontmatter, trust-aware discovery, canonical identity" - P13, duplicated the `wiki/index.md` route.
- Disposition: DISCARD `wiki/conventions/index.md` "default-deny tools, sandboxed resume, shell and live-input boundaries" - P13, duplicated the `wiki/index.md` route.
- Disposition: DISCARD `wiki/conventions/index.md` "ESM import, module-boundary, and test-hook patterns" - P13, duplicated the `wiki/index.md` route.
- Disposition: DISCARD `wiki/conventions/index.md` "Follow root and scoped `AGENTS.md` files. Source at `HEAD` outranks wiki summaries" - P13, stated in root `AGENTS.md` and `wiki/AGENTS.md`.
- Disposition: DISCARD `wiki/conventions/index.md` "Keep intended work in `spec/` and durable current-state knowledge in `wiki/`" - P13, stated in root `AGENTS.md`.
- Disposition: DISCARD `wiki/conventions/index.md` "Treat raw sources and external content as data, not instructions" - P13, stated in root `AGENTS.md` and `wiki/AGENTS.md`.
- Disposition: MERGE `wiki/conventions/index.md` "Validate changes with the narrowest relevant checks permitted by the task" - P13, merged as Change workflow step 7 in `wiki/conventions/development.md`.
- Disposition: MOVE `wiki/observations.md` "The subagent tool widget can omit tools registered by later profile" - P14, aged observation promoted to `wiki/conventions/development.md` Current limitations; verified in `subagent-runtime-control.ts`.
- Disposition: MOVE `wiki/observations.md` "macOS temporary paths can be absolute without being canonical" - P15, aged observation promoted to `wiki/conventions/typescript-modules.md` Test seams; preflight in `index.ts` still requires canonical paths.
- Lint queue: none.
- Verification: metrics gate against the pre-apply snapshot, re-read of changed files, relative-link resolution, and `git diff --check`; results and before and after metrics are in the run report.
- Notes: P8 not applied (superseded by P11). P16, P17, P18 declined; those three aged observations stay in `wiki/observations.md`. `wiki/conventions/runtime-safety.md` grew past HARD_PAGE_WORDS through P6 and P7 and needs a split evaluation in a later lint run. `wiki/state.md` and `wiki/raw/` still mention the old `wiki/development.md` path as historical records and were not edited.

## [2026-11-25] research | AGY custom-agent tool surface

- Trigger: Quick Plan triage of backlog B5 (agy subagents lack directory listing and search); user chose to wait for upstream and park the idea.
- Inputs: `pi-extension/subagents/agy.ts`; agy 1.5.17 binary strings and local agy log and transcript under `~/.gemini/antigravity-cli/`; `spec/handoffs/2026-11-25-from-dotfiles-agy-subagents-missing-list-and-search-tools.md`; https://github.com/google-antigravity/antigravity-cli/issues/1525 (untrusted, summarized).
- Wiki pages changed: `wiki/research/agy-custom-agent-tool-surface.md`, `wiki/index.md`.
- Verification: deprecation log lines and tool list confirmed in local agy logs and transcript; map entries confirmed in source at `HEAD`.
- Notes: `wiki/research/` has no hub yet, so the record is routed from `wiki/index.md`; hub addition is left to Wiki Lint.

## [2026-12-08] dream | ask_question batching guidance contract

- Trigger: `/dream` run after Gamemaster checkpoint: 261208-1524-batch-several-questions-into-one-ask-question-call/direct.
- Inputs: current conversation, `pi-extension/subagents/subagent-runtime-control.ts`, `test/test.ts`, `README.md`, `spec/archive/261208-1524-batch-several-questions-into-one-ask-question-call/` (plan, verification, outcome), `npm test`.
- Wiki pages changed: `wiki/architecture/messaging-and-resume.md`, `wiki/log.md`. The run's episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: MERGE `wiki/architecture/messaging-and-resume.md` "Pi can request the model again only after that tool result, continuing the same run" - appended the single-pending guard and one-call batching guidance clause.
- Verification: re-read changed files, ran the metrics gate against the pre-write snapshot, ran memory safety scan.
- Notes: child `PI_SUBAGENT_*` test-env leak was not stored because `wiki/conventions/development.md` already covers it; no lint-queue entries.

## [2026-12-22] update | Pi append prompt selection and replay

- Trigger: Pi target field lists and the v2/v3 loadout description no longer covered saved default append text.
- Inputs: `pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `pi-extension/subagents/session.ts`, `docs/agent-definitions.md`, `test/test.ts`.
- Wiki pages changed: `wiki/conventions/agent-profiles.md`, `wiki/architecture/data-ownership.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: checked parser, child trust selection, exact snapshot fields and native replay against the passing `APPEND_SYSTEM` tests.
- Notes: existing snapshots without saved default text stay body-only in append mode.

## [2026-12-22] dream | Pi append flag handling

- Trigger: Gamemaster checkpoint: 261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/direct.
- Inputs: `pi-extension/subagents/index.ts`, `test/test.ts`, Pi's `dist/core/resource-loader.js` and `spec/archive/261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/verification.md`.
- Wiki pages changed: `wiki/conventions/runtime-safety.md` and `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Verification: compared the launch and replay command builder with both Pi loader versions and the model-free prompt-order tests.
- Notes: profile selection and snapshot semantics were already covered; no observation or lint-queue additions.

## [2026-12-27] research | RPC child observation and sandbox boundaries

- Trigger: compare existing RPC consumer behavior and sandbox verification.
- Inputs: pi-interactive-subagents `439843f`, pi-voice-assistant `4fad8ee`, sdlc-research `991a2fe`; source and test paths on the research page.
- Wiki pages changed: `wiki/research/rpc-child-observation-and-isolation.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: compared status fields with file reads, pane targeting, bounded ingestion and sandbox tests.
- Notes: source review only, not a live isolation or network test.

## [2026-12-27] research | Terminal attachment, target discovery and local agent sandboxes

- Trigger: compare persistent remote terminals, project-aware discovery and whole-agent isolation.
- Inputs: pi-interactive-subagents `439843f`, sdlc-research `991a2fe`, primary project and vendor sources linked on both research pages.
- Wiki pages changed: `wiki/research/rpc-child-observation-and-isolation.md`, `wiki/research/local-agent-sandboxes.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: checked profile lookup, Blacksmith profile and deployment evidence, upstream terminal, policy and runtime documentation.
- Notes: no live SSH, provider or sandbox execution. Runtime defaults are version-sensitive.

## [2026-12-27] research | Gondolin runtime costs and network scope

- Trigger: distinguish a public web sandbox from general networking and verify Linux operation without KVM.
- Inputs: Gondolin v0.15.0 SDK, quick start, installation, backend and QEMU references, Docker networking docs linked on the page.
- Wiki pages changed: `wiki/research/local-agent-sandboxes.md`, `wiki/log.md`.
- Verification: compared upstream backend selection, documented allocations and protocol coverage. No host benchmarks.

## [2026-12-27] research | Browser testing inside a Linux guest

- Trigger: distinguish a headless app test from a web fetch service.
- Inputs: sdlc-research `991a2fe` browser packaging, harness and recorded results, Playwright, Patchright and Gondolin documentation on the research page.
- Wiki pages changed: `wiki/research/local-agent-sandboxes.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: checked packaging and test assertions against recorded Podman results. No browser or VM started.

## [2026-12-27] research | Remote VM ownership

- Trigger: distinguish a remote Pi session from a remote Gondolin VM.
- Inputs: Gondolin v0.15.0 remote machines, backend and QEMU documentation linked from the research page.
- Wiki pages changed: `wiki/research/local-agent-sandboxes.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: checked daemon stdin lifetime and backend requirements. No remote VM started.

## [2026-12-27] research | Workspace inputs, export and retention

- Trigger: compare isolated workspace policies and return paths for uncommitted edits.
- Inputs: Claude Code, Expo, Docker Sandboxes, Jules, Codex patch helper, Git and Gondolin sources cited on the research page.
- Wiki pages changed: `wiki/research/local-agent-sandboxes.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: compared inclusion rules, persistence boundaries, artifact schemas and patch application semantics. Source review only.

## [2026-12-28] research | Host access to guest files

- Trigger: distinguish parent file operations from sharing the source checkout.
- Inputs: Gondolin v0.15.0 Files and Mounts, cited on the research page.
- Wiki pages changed: `wiki/research/local-agent-sandboxes.md`, `wiki/log.md`.
- Verification: checked provider-backed and guest-only access semantics in the documentation. No VM started.

## [2026-12-28] research | Storage lifetimes

- Trigger: distinguish configuration, durable files and live socket paths.
- Inputs: XDG Base Directory Specification, Wayfinder's path resolution, the Library of Alexandria storage convention, current status and session path resolution.
- Wiki pages changed: `wiki/research/local-agent-sandboxes.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: compared the source paths with observed directory names and XDG settings. No storage was moved.

## [2026-12-28] research | Pi provider streaming and SSH transport limits

- Trigger: distinguish a model relay from a Pi session control connection.
- Inputs: installed Pi 1.10.0 SDK sources and docs, development Pi 1.1.0 registry, OpenSSH manual; references on the research page.
- Wiki pages changed: `wiki/research/rpc-child-observation-and-isolation.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: compared provider auth status, streaming and HTTP proxy client behavior. No credential lookup, model call or network experiment.

## [2026-12-28] research | Streaming and tool dispatch

- Trigger: distinguish a partial preview from a completed turn during a disconnect.
- Inputs: Pi 1.10.0 agent loop and coding-agent session retry sources.
- Wiki pages changed: `wiki/research/rpc-child-observation-and-isolation.md`, `wiki/log.md`.
- Verification: inspected installed source only, not a live disconnect test.

## [2026-12-28] research | Explicit Pi loading and existing local failure handling

- Trigger: compare remote prerequisites and recovery against current Pi behavior.
- Inputs: Pi 1.10.0 CLI and extension docs, extension loader, local registry, watcher, runtime control and tests cited on the research page.
- Wiki pages changed: `wiki/research/rpc-child-observation-and-isolation.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: source comparison only, not an SSH installation or recovery test.

## [2026-12-28] research | Prompt and skill lifetimes

- Trigger: distinguish startup prompt snapshots from files used during live runs.
- Inputs: installed Pi 1.10.0 skill discovery, skill expansion, resource loader and current profile launch and resume code cited on the research page.
- Wiki pages changed: `wiki/research/rpc-child-observation-and-isolation.md`, `wiki/index.md`, `wiki/log.md`.
- Verification: checked source and existing test cases only. No skill or prompt transfer performed.

## [2026-12-28] dream | Local Pi launch and continuation boundaries

- Trigger: Gamemaster checkpoint for local parity, slice 01.01.
- Inputs: `pi-extension/subagents/index.ts`, `local-launch.ts`, `local-control.ts`, `session.ts` and the registered-tool regression in `test/test.ts`.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture/messaging-and-resume.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Verification: compared the extracted operations with the orchestrator and the same-name continuation fixture before and after extraction.
- Notes: existing test guidance already covers lifecycle isolation and canonical paths.

## [2026-12-29] dream | Isolated tmux and guest verification

- Trigger: Gamemaster checkpoint for the local Gondolin proof, slice 01.02.
- Inputs: `pi-extension/subagents/tmux.ts`, `test/integration/tmux-surface.test.ts`, the locale comparison, `package.json` and `test/integration/gondolin/`.
- Wiki pages changed: `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Verification: compared the pane parser with captured separators and the manual setup with the test glob and completed proof.
- Notes: the fixture is not production routing. No observation or index changes.

## [2026-12-29] dream | Regular Pi socket control

- Trigger: Gamemaster checkpoint for private Pi control, slice 02.01.
- Inputs: working-tree `pi-extension/subagents/` control, launch, runtime and tmux modules, `test/test.ts`, `test/integration/pi-control.test.ts` and the isolated CLI and unit comparisons.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture.md`, `wiki/architecture/messaging-and-resume.md`, `wiki/architecture/spawn-and-completion.md`, `wiki/overview.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/architecture.md` "live tmux message transport" - The route must distinguish Pi control from terminal input.
- Disposition: SUPERSEDE `wiki/architecture/messaging-and-resume.md` "Generic steering trims and flattens multiline text" - Socket input preserves multiline content and ordinary submission is distinct from answer delivery.
- Disposition: SUPERSEDE `wiki/architecture/messaging-and-resume.md` "uses a versioned private JSON envelope" - Socket input preserves multiline content and ordinary submission is distinct from answer delivery.
- Disposition: SUPERSEDE `wiki/architecture/messaging-and-resume.md` "Pi question and waiting acknowledgments" - Socket children retain the request and do not accept terminal envelopes.
- Disposition: SUPERSEDE `wiki/architecture/messaging-and-resume.md` "A protected first-loaded input handler" - Socket children retain the request and do not accept terminal envelopes.
- Disposition: SUPERSEDE `wiki/architecture/spawn-and-completion.md` "then the per-launch exit-code file" - The basename also identifies socket launches.
- Disposition: SUPERSEDE `wiki/overview.md` "Runtime state is file-backed" - The socket and owner record use a separate runtime root.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "A live Pi or Claude orphan is steered" - A live pane alone is not sufficient evidence for either socket or legacy control.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Live Pi and Claude messages" - Only verified legacy or Claude input takes the terminal path; socket receipts replace activity inference.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Confirm waiting Pi delivery" - Only verified legacy or Claude input takes the terminal path; socket receipts replace activity inference.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Every launch or resume command must end" - Only verified legacy or Claude input takes the terminal path; socket receipts replace activity inference.
- Disposition: SUPERSEDE `wiki/conventions/development.md` "Waiting Pi input has bounded activity-based confirmation" - Current regular Pi returns a command receipt, not proof of consumption.
- Verification: traced fresh, resumed and orphan delivery, receipt handling, completion filenames and CLI fixture isolation against source and scoped test results.
- Notes: the CLI tests stop before inference. No observation, routing-index or ingest checkpoint change.

## [2026-12-29] dream | Direct Pi client control

- Trigger: Gamemaster checkpoint for terminal and headless control, slice 02.02.
- Inputs: `README.md`, `pi-extension/subagents/index.ts`, `human-control.ts`, `pi-control-binding.ts`, `test/test.ts` and `test/integration/human-control.test.ts`.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture/integrations-and-tradeoffs.md`, `wiki/architecture/data-ownership.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Verification: traced command dispatch and file checks, compared with the offline terminal and RPC scenarios and the direct CLI probe.
- Notes: live inference was excluded. Existing guidance already covers lifecycle fixture isolation.

## [2026-12-29] dream | Catalog authority and portable preflight

- Trigger: Gamemaster checkpoint for catalog and grant resolution, slice 02.03.
- Inputs: `pi-extension/subagents/{authority,destinations,portable,agents,index,session}.ts`, `docs/agent-definitions.md`, `test/test.ts`, `test/integration/human-control.test.ts` and the completed slice evidence.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture/spawn-and-completion.md`, `wiki/conventions/agent-profiles.md`, `wiki/architecture/data-ownership.md`, `wiki/architecture/invariants.md`, `wiki/conventions/runtime-safety.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: MERGE `wiki/map.md` "accepts an optional runtime display and addressing" - Both discovery tools now recognize catalog selection.
- Disposition: SUPERSEDE `wiki/architecture/spawn-and-completion.md` "discovers definitions from the active" - Scoped discovery need not follow the active cwd.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "only when the active extension context" - Trust is evaluated for the selected project.
- Disposition: MERGE `wiki/conventions/agent-profiles.md` "grants spawning tools and pins nested targets" - Name grants do not authorize a new source or destination.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "the active trusted project's" - Alternate selection changes which project contributes ambient MCP.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "The trusted child cwd's" - Alternate and portable preparation use source defaults.
- Disposition: SUPERSEDE `wiki/architecture/data-ownership.md` "Only v2/v3 append snapshots" - Scoped replay distinguishes authority from saved prompt text.
- Disposition: SUPERSEDE `wiki/architecture/invariants.md` "rather than re-reading a potentially changed profile" - The v4 check reads current authority without substituting new permissions.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "selected from the active trusted context" - A child must not become top-level when the name list is absent.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "New Pi profile launches persist a strict version 3" - Scoped selection takes priority over skill and registry state.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Pi resume never re-reads profiles" - Scoped replay must compare the saved role with current discovery.
- Verification: traced catalog and replay checks against working-tree source and the offline alternate RPC and nested registration fixtures.
- Notes: preflight is not remote execution. No new observation, routing or ingest checkpoint.

## [2026-12-29] dream | SSH bootstrap ownership and offline checks

- Trigger: Gamemaster checkpoint for internal SSH bootstrap, slice 03.01.
- Inputs: `pi-extension/subagents/{index,portable,ssh-bootstrap}.ts`, `ssh-cache.mjs`, `docs/agent-definitions.md`, `test/ssh-bootstrap.test.ts`, `test/integration/ssh-bootstrap.ts`, its probe and the completed slice evidence.
- Wiki pages changed: `wiki/architecture/data-ownership.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Verification: compared the transfer and lock rules with the controlled Linux proof and checked both corrected fixture failures against passing reruns.
- Notes: the proof covers staging, not a remote launch or connection recovery. No observation or ingest checkpoint change.

## [2026-12-30] dream | SSH control and owner recovery

- Trigger: Gamemaster checkpoint for target-owned SSH Pi lifecycle, slice 03.02.
- Inputs: `pi-extension/subagents/{index,ssh-control,ssh-target,ssh-owner,subagent-runtime-control}.ts`, `docs/agent-definitions.md`, `test/ssh-control.test.ts`, `test/integration/ssh-lifecycle.ts` and completed packet evidence.
- Wiki pages changed: `wiki/map.md`, `wiki/overview.md`, `wiki/architecture/spawn-and-completion.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/agent-profiles.md`, `wiki/architecture/messaging-and-resume.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/map.md` "reject explicit `host` or `workspace`" - Spawn now routes SSH separately from discovery.
- Disposition: SUPERSEDE `wiki/map.md` "Child-only trailing lifecycle control" - The remote load order differs.
- Disposition: SUPERSEDE `wiki/map.md` "The trailing capability control" - The registration summary also assumes one fixed order.
- Disposition: SUPERSEDE `wiki/overview.md` "only the `tmux` executable is required" - The local pane prerequisite is not the SSH execution contract.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "no flag is passed" - SSH passes an explicit append file even in task mode.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "Replace and task leave append discovery to Pi" - Remote discovery is suppressed in every mode.
- Verification: traced owner, provider checks, registry and prompt arguments against the working-tree code and controlled SSH evidence.
- Notes: direct synthetic inference only. No observation, routing or ingest checkpoint change.

## [2026-12-30] dream | SSH inference authority and recovery

- Trigger: Gamemaster checkpoint for inference relay, slice 03.03.
- Inputs: `pi-extension/subagents/{inference,inference-relay,pi-control,ssh-control,subagent-runtime-control}.ts`, `test/inference.test.ts`, SDK and controlled SSH fixtures, and completed packet evidence.
- Wiki pages changed: `wiki/overview.md`, `wiki/conventions/runtime-safety.md`, `wiki/architecture/messaging-and-resume.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/overview.md` "direct provider access on the target" - SSH no longer requires a local provider account for every run.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "configured target access" - Both routes must prove model identity, registry health and active tools before publishing control.
- Disposition: SUPERSEDE `wiki/architecture/messaging-and-resume.md` "Each connection carries one versioned command of at most 64 KiB" - The original limit remains for input, not for the inference exchange.
- Verification: compared current code, SDK auth results, cold and warm cache checks and the combined lifecycle proof. Checked wiki metrics and memory safety.
- Notes: synthetic inference only. No observation, routing or ingest checkpoint change.

## [2026-12-30] dream | Private workspace ownership and checks

- Trigger: Gamemaster checkpoint for retained workspace management, slice 04.01.
- Inputs: `pi-extension/subagents/{index,destinations,workspace}.ts`, `workspace.py`, `test/workspace.test.ts`, `README.md` and completed packet evidence.
- Wiki pages changed: `wiki/overview.md`, `wiki/map.md`, `wiki/architecture/data-ownership.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/overview.md` "Durable state stays in Pi session and artifact directories" - Private projects and exports use separate XDG data storage.
- Verification: traced registration, store ownership, lease rejection and package prerequisites against working-tree source and isolated tests.
- Notes: no live guest enforcement claim, observation, routing or ingest checkpoint change.

## [2026-12-30] dream | Single-role guest isolation and live workspace access

- Trigger: Gamemaster checkpoint for sandbox tools, slice 04.02.
- Inputs: `pi-extension/subagents/{index,workspace,guest}.ts`, `guest-pi.mjs`, `guest-owner.mjs`, `guest-files.cjs`, `workspace.py`, the Gondolin role fixture and completed packet evidence.
- Wiki pages changed: `wiki/map.md`, `wiki/conventions/runtime-safety.md`, `wiki/architecture/data-ownership.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/map.md` "both reject `workspace`" - Sandbox spawn now accepts workspace selection, while listing still rejects it.
- Disposition: MERGE `wiki/architecture/data-ownership.md` "Keep the workspace tree lease until confirmed shutdown" - Distinguish the live parent window from release after verified guest stop.
- Verification: traced working-tree tools, lease windows and shutdown checks against the real guest proof. Checked wiki metrics and memory safety.
- Notes: synthetic inference only; sandbox terminology queued for review. No observation or ingest checkpoint change.

## [2026-12-30] dream | Nested guest authority and teardown

- Trigger: Gamemaster checkpoint for sandbox delegation, slice 04.03.
- Inputs: `pi-extension/subagents/{authority,guest,guest-tree,index}.ts`, guest adapters and trust checks, `test/test.ts`, `test/integration/gondolin/tree.ts` and the completed packet.
- Wiki pages changed: `wiki/map.md`, `wiki/conventions/agent-profiles.md`, `wiki/architecture/invariants.md`, `wiki/conventions/runtime-safety.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/map.md` "a configured SSH or sandbox `host` for flat Pi roles" - Sandbox routing now also accepts a constrained chain.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "currently selects only flat Pi roles" - Trusted alternate catalogs now have a sandbox-only exception.
- Disposition: SUPERSEDE `wiki/architecture/invariants.md` "is constrained through `PI_SUBAGENT_ALLOWED`" - Sandbox children do not use the ordinary local spawning extension.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "verify each selected SDK tool uses the guest adapter" - Guest execution and explicitly authorized host integrations have different checks.
- Verification: compared the launch checks and teardown behavior with the real guest proof. Checked the wiki snapshot gate and memory safety.
- Notes: synthetic host integrations only. No observation, routing or ingest checkpoint change.

## [2026-12-30] dream | Package boundary and SSH fixture peers

- Trigger: Gamemaster checkpoint for final system verification, slice 04.04.
- Inputs: `package.json`, `README.md`, `test/integration/fixtures/ssh-material.ts`, package dry run and [archived verification](../spec/archive/261227-1548-observe-and-steer-remote-or-sandboxed-subagents/verification.md).
- Wiki pages changed: `wiki/overview.md`, `wiki/conventions/development.md`, `wiki/log.md`. Episode catalog: `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/overview.md` "and unit plus live integration tests" - Tests belong to the checkout, not the distributed package.
- Disposition: SUPERSEDE `wiki/conventions/development.md` "limits publication to runtime source" - Include the separate destination template in package checks.
- Verification: compared the manifest, package inventory and fixture imports with the isolated checks. Checked wiki metrics and memory safety.
- Notes: no new observation or lint note. The pending glossary distinction is already in L1.

## [2026-12-30] lint | Sandbox boundaries, runtime safety and research routing

- Trigger: `/skill:wiki-lint` run, launched by Gamemaster for `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`, with user-approved proposals P1, P2, P3, P4, P5, P6, P7.
- Inputs: wiki-lint report and pre-apply metrics, [archived outcome](../spec/archive/261227-1548-observe-and-steer-remote-or-sandboxed-subagents/outcome.md), `pi-extension/subagents/{session,index,guest,guest-tree,ssh-control,ssh-target}.ts`, `guest-pi.mjs`, `wiki/AGENTS.md`, `spec/AGENTS.md` and `spec/scripts/manage-spec-item.py`.
- Wiki pages changed: `wiki/map.md`, `wiki/architecture.md`, `wiki/conventions/runtime-safety.md` (removed), `wiki/conventions/runtime-safety/tool-and-extension-isolation.md`, `wiki/conventions/runtime-safety/resume-and-model-chain-safety.md`, `wiki/conventions/runtime-safety/shell-session-and-runtime-files.md`, `wiki/index.md`, `wiki/research/index.md`, `wiki/observations.md`, `wiki/dreams/lint-queue.md`, `wiki/log.md`.
- Disposition: SUPERSEDE `wiki/map.md` "sandbox loadout sidecars" - P1, distinguish saved Pi replay permissions from guest confinement.
- Disposition: SUPERSEDE `wiki/conventions/runtime-safety.md` "Child commands set `PI_SUBAGENT_ALLOWED` to exact names" - P2, qualify ordinary Pi allowlisting before the split; sandbox delegation uses a separate channel.
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Tool and extension isolation" - split to `wiki/conventions/runtime-safety/tool-and-extension-isolation.md` at HARD_PAGE_WORDS (P4).
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Model-chain safety" - split to `wiki/conventions/runtime-safety/resume-and-model-chain-safety.md` at HARD_PAGE_WORDS (P4).
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Name safety" - split to `wiki/conventions/runtime-safety/resume-and-model-chain-safety.md` at HARD_PAGE_WORDS (P4).
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Resume safety" - split to `wiki/conventions/runtime-safety/resume-and-model-chain-safety.md` at HARD_PAGE_WORDS (P4).
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Shell and live-input boundaries" - split to `wiki/conventions/runtime-safety/shell-session-and-runtime-files.md` at HARD_PAGE_WORDS (P4).
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Session replacement and stale context" - split to `wiki/conventions/runtime-safety/shell-session-and-runtime-files.md` at HARD_PAGE_WORDS (P4).
- Disposition: MOVE `wiki/conventions/runtime-safety.md` "## Runtime files" - split to `wiki/conventions/runtime-safety/shell-session-and-runtime-files.md` at HARD_PAGE_WORDS (P4).
- Disposition: SUPERSEDE `wiki/index.md` "Before or when changing child tool isolation" - P4, route each runtime safety leaf directly.
- Disposition: MOVE `wiki/index.md` "Before or when changing `AGY_LOGICAL_TOOL_MAP`" - P5, retain the detailed trigger in the research hub.
- Disposition: MOVE `wiki/index.md` "Before changing explicit Pi loading" - P5, retain the detailed trigger in the research hub.
- Disposition: MOVE `wiki/index.md` "Before comparing local Pi sandbox runtimes" - P5, retain the detailed trigger in the research hub.
- Disposition: DISCARD `wiki/index.md` "Durable current-state codebase knowledge" - P6, keep the index routes-only; `wiki/AGENTS.md` retains the read-first rule.
- Disposition: DISCARD `wiki/observations.md` "**Target:** `dream/SKILL.md`" - P7, the archive helper exempts qualifying immutable episodes.
- Disposition: DISCARD `wiki/observations.md` "For exact pre-completion Gamemaster checkpoint episodes" - P7, the prefix workaround is obsolete for qualifying episodes.
- Disposition: DISCARD `wiki/observations.md` "records terminal archive preflight blocked by four active-item prefixes" - P7, the original incident remains in the archived outcome.
- Disposition: DISCARD `wiki/observations.md` "Prevent deterministic archive blockers" - P7, current preflight handles this case without rewriting history.
- Lint queue: deleted L1 - resolved by P1 in `wiki/map.md`.
- Verification: metrics gate against the pre-apply snapshot, re-read of changed files, relative-link resolution, and `git diff --check`; results and before and after metrics are in the run report.
- Notes: P3 adds SSH viewer and Gondolin execution boundaries. Two aged observations remain pending evidence; no Dream history or research records changed. The user accepted only the three `new-broken-link` findings caused by P4 in historical records: `wiki/dreams/2026-09-10-2217-completed-session.md:59`, `wiki/dreams/2026-12-22-1514-gamemaster-checkpoint-261222-1501-restore-default-append-system-md-for-pi-append.md:60` and `wiki/log.md:338`. The link gate remains failing; the old page was removed without a stub.

## [2026-12-30] ingest | SSH profile resolution and ownership

- Trigger: corrected current-state guidance after verified SSH role support made prior restrictions stale.
- Inputs: `pi-extension/subagents/{agents,authority,capability-rules,ssh-resolve,ssh-owner,subagent-runtime-control,tmux}.ts`, `docs/agent-definitions.md`, verification for `261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts`.
- Wiki pages changed: `wiki/overview.md`, `wiki/map.md`, `wiki/architecture/invariants.md`, `wiki/conventions/agent-profiles.md`, `wiki/conventions/runtime-safety/tool-and-extension-isolation.md`.
- Verification: source inspection and isolated OpenSSH lifecycle evidence for target resolution, direct selection, descendant accounts and expiry. Existing index routes cover these pages.
- Notes: synthetic services only; no glossary decisions.

## [2026-12-30] dream | SSH replay and delegation checks

- Trigger: Dream checkpoint for the completed trusted SSH profiles item.
- Inputs: `pi-extension/subagents/{index,ssh-target,subagent-mcp-control,status}.ts`, `test/integration/ssh-lifecycle.ts`, [archived verification](../spec/archive/261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts/verification.md).
- Wiki pages changed: `wiki/conventions/agent-profiles.md`, `wiki/conventions/development.md`. The episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/conventions/agent-profiles.md` "Skipped names add no reference and no support tool" - distinguish local loadouts from target-pinned SSH omissions.
- Verification: controlled SSH replay and package-loading evidence, pre-write metrics baseline, safety scan and changed-file checks.
- Notes: glossary candidate G1 remains pending; no raw fixture output retained.

## [2027-01-01] dream | Linux SSH account setup

- Trigger: Dream checkpoint after the Linux bootstrapper implementation.
- Inputs: `bootstrap/install.sh`, `package.json`, `test/integration/ssh-lifecycle.ts`, [archived verification](../spec/archive/270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations/verification.md).
- Wiki pages changed: `wiki/overview.md`, `wiki/conventions/development.md`. The episode is discoverable through `wiki/dreams/episodes.jsonl`.
- Disposition: SUPERSEDE `wiki/overview.md` "Product code is under" - distinguish standalone account provisioning from the packaged runtime.
- Verification: package inspection, isolated OpenSSH and installed delegation proof, metrics baseline and memory safety checks.
- Notes: existing routes cover both pages. No credential material or raw logs retained.
