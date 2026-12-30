# Development

## Prerequisites and setup

- Runtime use requires Pi 1.0 or newer and the tmux executable; the locked development graph currently resolves Pi 1.1.x. Inside tmux (for example `tmux new -A -s pi 'pi'`) children split the parent's window; without `$TMUX` they run on the private detached server `tmux -L pi-subagents` (`README.md`, `package.json`, `package-lock.json`, `pi-extension/subagents/tmux.ts`).
- `cli: agy` additionally requires an authenticated compatible Antigravity CLI on `PATH`; the verified local baseline is 1.2.11 (`README.md`, `pi-extension/subagents/agy.ts`).
- The project is an ESM package and Pi loads `pi-extension/subagents/index.ts` through the `pi.extensions` manifest field and the `subagent-profiles` skill under `skills/` through `pi.skills` (`package.json`).
- Install locked development dependencies with `npm ci`. Dependency changes require lockfile regeneration and review (`README.md`, `package.json`, `package-lock.json`).

## Verification tiers

| Command | Scope | Side effects and gate |
| --- | --- | --- |
| `npm test` | Unit and source-level regression suite in `test/test.ts`. | Safe local check using temporary directories. |
| `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts` | Real Pi SDK lifecycle with selected/unselected local MCP process markers, exposure/resources, Pi-native failures, and teardown. | Safe non-model check using disposable config, credential, marker, HTTP, and stdio fixtures; never use real user MCP files. |
| `npm pack --dry-run --json` | Published package contents. | Safe package inspection; no tarball is created. |
| `git diff --check` | Whitespace and patch integrity. | Safe local check. |
| Temporary `agy --add-dir <agent-root> --add-dir <second-workspace> --agent <generated-name> -p /agents --output-format text` probe | Repeatable added-workspace parsing and generated custom-agent selection/discovery only. | Safe non-model check; use ephemeral roots outside the repository and remove them afterward. It does not prove model tool execution or cross-workspace reads. |
| `node --test test/integration/tmux-surface.test.ts` | Real tmux pane creation, delivery, focus, capture, and cleanup. | Requires tmux but does not invoke a model. Prefer a controlled detached tmux session when an active Pi TUI may compete for pane focus. Split-pane cases run only with an attached client; the detached private-server cases also run under `env -u TMUX -u TMUX_PANE`. |
| `node --test test/integration/pi-control.test.ts` | Real Unix sockets, receipt loss, answer races, binding drift and live Pi draft preservation on spawn and resume. | Requires tmux and the working-tree Pi CLI. Uses disposable sessions and intercepts input before inference; no model call. |
| `node --test test/integration/human-control.test.ts` | Direct observation, steering, question receipts and v1 compatibility in the working-tree Pi TUI and RPC clients. | Requires tmux, Python 3 PTY and local Pi CLI. Offline synthetic progress; the fixture records question and result wake-ups but suppresses their model turns. |
| `node --test --test-concurrency=1 test/integration/subagent-lifecycle.test.ts` | Real Pi/AGY child lifecycle, profile tools, result delivery, and resume behavior when applicable. | Model-consuming, time- and cost-bearing; requires explicit approval. Do not infer prompt-free AGY tool execution or exact resume from unit/discovery checks alone. |
| `node prepare.mjs` then `node proof.mjs` per [Gondolin setup](../../test/integration/gondolin/README.md) | Manual Apple Silicon guest isolation, shared files, Chromium and fresh-VM reopen. Outside the integration test glob. | Obtain approval for native SDK installation, image and guest downloads, public HTTPS and cleanup. Use only a disposable directory and synthetic workspace. |
| `node --test test/ssh-bootstrap.test.ts` vs. `APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts` | The first simulates transport with Python 3; only the second tests real SSH and offline Pi control loading. | The second writes and reclaims cache versions. Require explicit approval and a disposable Linux account with fresh HOME, default cache, no bridge, PowerShell or inference credentials (`README.md`). |
| `node --test test/ssh-control.test.ts` vs. `test/integration/ssh-lifecycle.ts` | Simulated deadlines and lost receipts do not prove terminal attachment, target expiry or continuation. | The manual proof interrupts real SSH and stops a test child. Require explicit approval, a disposable isolated Linux account, pinned login and the synthetic loopback provider. Check target call counts for replay (`README.md`). |
| `node --test test/inference.test.ts` and `PI_OFFLINE=1 node test/integration/inference-auth.ts` | Check receipts and real SDK authentication separately in a clean environment. Use `A8_PI_ENTRY` for another SDK entry point. | For the approved isolated SSH lifecycle proof above, also set `APPROVED_A8_PROVIDER=synthetic` at target fixture startup and `APPROVED_A8_SSH=a7-fixture` on the local test. Check both accounts' call counts (`README.md`). |
| `node --test test/workspace.test.ts` | Snapshot, file conflicts, leases, adoption, export and removal, not live guest isolation. | Run separately from `npm test` with disposable HOME/XDG and Git fixtures. The helper uses `/usr/bin/python3` 3.9+ with Unix descriptor operations and `flock`; snapshots and patches need `/usr/bin/git` 2.30+ (`README.md`). |

No lint, formatter-check, non-emitting type-check, or CI command is defined.

When running the top-level unit suite from inside a spawned subagent, unset `PI_SUBAGENT_ALLOWED` unless the test specifically targets nested allowlisting. A present value intentionally filters discovery and makes top-level profile and command expectations fail (`pi-extension/subagents/agents.ts`, `pi-extension/subagents/index.ts`, `spec/archive/260914-1641-fix-frozen-subagent-reply-delivery/verification.md`). Other inherited child variables such as `PI_SUBAGENT_BUILTIN_TOOLS` also leak into tests: with only `PI_SUBAGENT_ALLOWED` unset, `applies the profile activation during session_start` fails identically at clean `HEAD`. For a full clean run from a child, unset every `PI_SUBAGENT_*` variable, and confirm any remaining failure against `HEAD` before treating it as a regression (`spec/archive/261025-0909-enable-read-anywhere-agy-subagents-via-operator-permission-policy/verification.md`).

Keep `PI_OFFLINE=1` scoped to offline Pi fixtures, not the top-level `npm test` run. Pi 1.1.0 skips the missing-package callback in offline mode, breaking the unit assertion that discovery chose `skip` (`test/test.ts`, Pi `dist/core/package-manager.js`).

A live subagent spawned from the current Pi session exercises the package copy that session loaded, for both the parent widget and the child runtime control. Child `-e` paths derive from the parent extension directory. When Pi loads the installed package rather than this working tree, such a check verifies only installed code. To exercise uncommitted changes, run the working-tree reader and status modules on the live artifacts, or use a `pi -ne -e <path>` session as the integration harness does (`pi-extension/subagents/index.ts`, `spec/archive/261024-1918-fix-false-stalled-status-from-invalid-activity-snapshots/verification.md`).

## Test organization

- `test/test.ts` directly imports production modules and exercises session persistence, validated profile discovery, trust, precedence, canonical identity, fail-closed tools, model-chain parsing/extension resolution/preparation/classification/sequencing/registry ownership, activity/status transitions, tool registration, runtime names, steering acknowledgment and timeout, settled auto-exit event sequences (including retry recovery, final error, abort, and outstanding-work guards), missing-pane recovery, rendering, and tmux helpers.
- `test/integration/mcp-capability.test.ts` starts isolated Pi SDK sessions without prompting a model. Its local stdio/HTTP fixtures prove selected-versus-ambient MCP process isolation, direct/indirect/hidden exposure, resources, prompt metadata, native failure diagnostics, credential-safe capability state, and process cleanup, plus registry-sourced servers and shared OAuth-store lookup. Seeded `<agentDir>/mcp-auth.json` keys must be `mcp__<server name with - as _>|<normalized URL>`, independent of which `mcp.json` defined the server; a plain server-name key is ignored and the request goes out unauthenticated (`test/integration/mcp-capability.test.ts`, Pi `extensions/mcp/oauth.js` `storeKeys`).
- `test/integration/tmux-surface.test.ts` performs real pane operations without model calls. Its bracketed-paste fixture records framing, byte length, hash, and submission count for a 4,283-byte UTF-8 payload, accepts a short follow-up, and verifies buffer cleanup; the suite also removes a disposable pane to exercise interruption detection (`test/integration/fixtures/bracketed-paste-recorder.mjs`).
- **Keep a UTF-8 locale in isolated tmux tests.** With `env -i` on macOS, set `LC_ALL=en_US.UTF-8`. Without it, tmux 3.8a emitted underscores instead of tabs in `list-panes`, so `findLiveTaggedPane` reported a live detached pane as absent (`pi-extension/subagents/tmux.ts`, `test/integration/tmux-surface.test.ts`).
- **Keep fixture sessions out of the agent root.** Pi 1.1.0 startup moves session JSONL files directly under `PI_CODING_AGENT_DIR` into session subdirectories. Use a separate agent directory so `--session` still names the seeded file (`test/integration/pi-control.test.ts`, Pi `dist/migrations.js`, `migrateSessionsFromAgentRoot`).
- **Separate Pi RPC probe output by stream.** In Pi 1.1.0, extension writes to `process.stdout` appear on stderr. Read the probe's active-tool event there and parse `get_commands` replies from stdout (`test/integration/fixtures/ssh-check.mjs`).
- **Check cache state before interpreting SSH bootstrap counts.** The cold assertion assumes a fresh cache. A changed runtime can reuse verified files from older versions. Use `A6_WARM_RETRY=1` only when both requested bundles are already staged; zero transfers prove warm reuse, not a cold launch (`test/integration/ssh-bootstrap.ts`, `pi-extension/subagents/ssh-cache.mjs`).
- **Set `SHELL=/bin/bash` for macOS tmux tests with a fresh HOME.** The zsh first-run prompt consumed the first character of the detached recorder command, causing a timeout before `READY` (`test/integration/tmux-surface.test.ts`).
- `test/integration/subagent-lifecycle.test.ts` performs real Pi and model interactions and writes markers under `/tmp`.
- **A full integration run can fail one unrelated live-model, screen-pattern, or pane-focus test intermittently** - Rerun only that test with `--test-name-pattern` before treating it as a regression, and record both results. (verification of items 261112-1059 and 261112-1435 under `spec/archive/`)
- Integration fixtures define `session-mode`, body and `system-prompt` behavior, and `ask_question`; `test-defaults` deliberately omits `auto-exit`, `system-prompt`, and `session-mode` to cover the Pi defaults. They do not use removed public spawn overrides.
- Integration sessions force-load the working-tree extension with `pi -ne -e <path>` to avoid testing an installed package snapshot (`test/integration/harness.ts`).

## Package shape

`package.json` limits publication to runtime source, `skills/`, `docs/agent-definitions.md`, `README.md`, `LICENSE`, and `config.json.example`. Package dry-run output must exclude `spec/`, `wiki/`, tests, repository instructions, and repository-only `agent-examples/`.

## Change workflow

1. Read `README.md`, `docs/agent-definitions.md`, `package.json`, and the focused source module identified in [Repository Map](../map.md).
2. Preserve canonical discovery and runtime safety invariants unless the change intentionally updates their documented contract.
3. Add focused regression coverage to `test/test.ts`; update integration fixtures when an external lifecycle contract changes.
4. Run unit and package checks. Run the non-model MCP lifecycle check for capability/filtering changes and tmux-only checks when tmux is available.
5. Run model-consuming lifecycle tests only with explicit approval for external calls, time, and cost.
6. Compare package dry-run contents with the allowlist before publishing.
7. Validate changes with the narrowest relevant checks permitted by the task; integration checks require explicit awareness of tmux, LLM, filesystem, time, and cost effects (`package.json`, `test/integration/`).

## Current limitations

- There is no tracked CI, release automation, formatter, linter, or non-emitting type-check configuration.
- General stop/interrupt controls, confirmation of actual consumption for ordinary Pi or Claude input, cross-provider conversation transfer, chain crash recovery, shell-readiness redesign, broader configuration, further orchestration modularization, and unrelated dead-code cleanup remain deferred. Regular Pi confirms submission through its socket even when waiting, not generation success. Ambiguous timeout recovery remains explicit and operator-controlled (`pi-extension/subagents/subagent-runtime-control.ts`, `pi-extension/subagents/pi-control.ts`).
- The child tool widget can omit tools registered by later profile `session_start` or dynamic handlers: `subagent-runtime-control.ts` snapshots `pi.getAllTools()` once at its `session_start`, while activation by the trailing control is unaffected; refresh the widget after activation if exact dynamic display becomes required (`pi-extension/subagents/subagent-runtime-control.ts`, [02.01 focused review](../../spec/archive/260909-1952-profile-extension-loading/implementation/02-01-child-capability-launch.md)).
