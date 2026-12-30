# Verification: Run existing Pi profiles and nested agents on trusted SSH hosts

Work item: `261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts`
Date: 2026-12-30

## Environment

Direct T01-T03, medium assurance (trusted provisioned accounts, real grant, relay and ownership risks). Started on master `02d2dec0667c58dd48cfe3d860927a3e6dcac4b8`, empty index. Only the approved plan, manifest and routing row preceded this work. Protocol 2.5.0, planned/direct resolution verified. No changes to B7, manifests for dependencies, or the Git index.

Darwin arm64 Node 26.15.1, installed locked Pi 1.1.0. V1 used fresh temporary HOME, PI_CODING_AGENT_DIR, XDG and tmux roots, Bash, en_US.UTF-8, no inherited PI_SUBAGENT_* or provider credentials. PI_OFFLINE=1 only for offline fixtures. Attached cases ran through a private tmux client in a PTY, detached without TMUX.

V2/V3: verified local Docker Desktop 29.10.2 user-owned Unix socket, one disposable Linux arm64 container `8e08b05c589e` from cached Node 24.23.0 bookworm-slim `f3690d9da7fc`, private bridge `5474699b6460` for provisioning only. No mounts, published ports, added capabilities, privilege or shared PID namespace. Download-only Debian packages (36 archives, extracted without install scripts); only locked package manifests in fresh /opt/pi for `npm ci --no-fund --no-audit --ignore-scripts --fetch-retries=1` (121 packages). Network disconnected before test setup and SSH. No retained installs.

OpenSSH 9.2 over stdio-only docker exec sshd -i, tmux 3.3a, flock 2.38.1, Pi 1.1.0. Checked ssh -G for both aliases, fixture-only node account and keys, direct container host public key pin SHA256:KyvKh4Typ4WfyVwbPXmYCtaJhtHa/BHFVeXh5kQ+0v8, strict checking, batch, no agent, password, forwarding or connection sharing. Prepared only synthetic target data and working-tree package files including config.json.example. No real servers, live model/service tests, real credentials or paid test calls. The required independent review was separate from the fixtures.

## Commands and checks

| Check | Result | Evidence |
| --- | --- | --- |
| `npm test` | Pass | 361/361 before T01 and 361/361 after extraction with denials intact. 362/362 after T02 and T03. |
| `node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts test/inference.test.ts` | Pass | 15/15 each boundary. |
| `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts` | Pass | 4/4 each boundary, including local MCP exposure, resources and registry. |
| `node --test test/integration/pi-control.test.ts test/integration/human-control.test.ts` | Pass | 6/6 each boundary. |
| `node --test test/integration/tmux-surface.test.ts` | Pass | 5/5 detached and 17/17 attached each boundary. Local parent exit and replay regressions covered by unit/control tests. |
| `npm pack --dry-run --json` | Pass | 50 then 51 then 52 files. Final includes new rules/resolver, SSH controls, guest adapters and workspace.py; no tests, spec, wiki, private config or instructions. |
| `git diff --check`; `uv run spec/scripts/manage-spec-item.py --root . validate --operational` | Pass | No whitespace errors, 26 items, no warnings. Checked Markdown local targets, fence balance and added plain text. |
| `PI_OFFLINE=1 node test/integration/inference-auth.ts` | Pass | Pi SDK absent, configured, invalid and ambiguous cases; adapter completed. |
| `APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts` | Pass twice | Fresh homes. Plain bootstrap without spawning package, denied pwsh, transfers [0,26], delta 1, pinned lazy read, verified reclamation and clean cache. |
| `APPROVED_A7_SSH=a7-fixture APPROVED_A8_SSH=a7-fixture A7_CONFIG=<private-config> node test/integration/ssh-lifecycle.ts` | Pass | Synthetic A7/A8 providers, 31 wrapper calls. Real viewer, independent control, no duplicate generation, restart, one writer, expiry, retry, cancellation, target-first routing and absence-only relay. Target call labels matched expected sequence. |
| Same command plus `APPROVED_ROLES=synthetic` | Pass | T02 direct cases passed before delegation; final reruns added offline MCP and target drift. Search, rendered Markdown, actual Codemode 6*7 and Context7-shaped direct call. No hidden/deferred/ambient tools exposed. |
| Same command plus `APPROVED_TREE=synthetic` | Pass | Real server-local subagent extension and linked profiles. Controlled AGY CLI, Twin, direct and nested Worker, named question/answer and reviewer results, denied child, denied host, missing sibling, relay isolation, viewer loss, reconnect and expiry. |
| Disposable variants of the lifecycle driver | Pass | Launched with clean HEAD package, resumed via current package with target-configured optional MCP still omitted. Separately terminated only the verified synthetic intermediate Pi, asserted its leaf outlived it, then proved remaining owned PIDs gone after expiry. |

## Requirement coverage

| Requirement | Evidence | Status |
| --- | --- | --- |
| C1 | `pi-extension/subagents/{capability-rules,subagent-capability-activation,agents,index,ssh-bootstrap,ssh-target,subagent-runtime-control}.ts`: shared policy, probe/local versus actual SSH ordering. V1 before and after before relaxing permissions. | Pass |
| C2 | `agents.ts`, `authority.ts`, `portable.ts`, `ssh-resolve.ts`, `ssh-loader.mjs`, `ssh-target.ts` and controls: source declarations, target-only SDK resolution and filtered MCP. Provider with no tools, late web registration, missing factory and actual tool execution in real target Pi. | Pass |
| C3 | `guest.ts`, `index.ts`, `test/test.ts`: lone compatible Pi with settings, alternate catalog, zero/multiple/override rejection and explicit resume. Nested AGY success, exhaustion then Pi, authentication failure without fallback. | Pass |
| C4 | `index.ts`, `authority.ts`, `local-launch.ts`, `ssh-owner.ts`, runtime control: target-only profiles and auth, no cwd substitution, named messages, single result through parent. Relay test logged only nest, child acknowledgment and failure, no provider turn for child. | Pass |
| C5 | `ssh-bootstrap.ts`, `ssh-control.ts`, `subagent-mcp-control.ts`, startup and replay checks. Missing GUI and required MCP denied, optional missing/offline warned, required offline and broken factory denied before inference, source and target drift refused. | Pass |
| C6 | `ssh-owner.ts`, `tmux.ts`: one deadline, enroll foreground jobs by run/group/start ticks/pane before admission check. Viewer close and reconnect retained four active PIDs. Seven-second grace stopped root, split child, detached worker and grandchild. Unrelated tmux PID 1405 survived. Explicit continuation got only new turn. | Pass |
| C7 | `test/ssh-bootstrap.test.ts`, `test/integration/{ssh-bootstrap,ssh-lifecycle}.ts`, fixtures `ssh-{roles,tree}.mjs` and `ssh-{client,relay}.ts`; setup and limitations in README, `docs/agent-definitions.md` and shipped profile skill. | Pass |

## Review findings

Independent `flash-reviewer` Contract-quality: PASS, no findings, zero re-review retries. One direct medium gate, no slices. Read-only inspection of canonical contract, tracked implementation, untracked modules and both new fixture files. Reviewer reused supplied execution evidence and did not independently run Git or tests. Implement verified the Git boundary, inspected source and executed the checks above.

## Failures and skipped checks

- One additional T02 V1 run: 361 unit tests, 360 passed. A changed assertion was still in the sandbox case. Restored that denial, added a separate SSH case, reran all V1. Five V1 runs total including the unsuccessful attempt.
- Disposable setup: Docker template assumed optional volume metadata, corrected via JSON. First Debian extraction overlaid the fixture's /lib link, breaking the loader. Restored the link in that container and extracted to staging before copying directories. No host dependency or runtime changes.
- Four roles attempts including one failed synthetic npm resolution (missing package version). Five tree attempts including missing packaged default config, observation of a custom message outside the public transcript, and a real unauthenticated child waiting at login. Corrected fixture inputs/probe and added fail-closed target child authentication before input. Rechecked affected paths. One legacy-check wrapper invocation misplaced an env option and exited before running; corrected invocation passed. A few local inspection/edit helper invocations had syntax, path or match errors; inspected and corrected, no partial success claimed.
- Cumulative effects before cleanup: 39 managed synthetic session directories, all with exit records, 27 selected synthetic MCP starts, zero ambient starts or marked processes left alive. No parent sentinel in target session/cache scan. Verified exact IDs, labels, endpoint, no mounts/ports/networks, empty fixture network and owned private directory inode before removing container, bridge, temporary keys, scripts, prior package copy and check outputs. Verified absence after cleanup.

- Closing checks: `measure-wiki-quality.py --root . --stale-status --item <id>` reported zero hits. Manually corrected current SSH assumptions in existing routed pages. New links resolve, fences balance, only the previously documented historical `wiki/log.md:338` link to the removed runtime-safety page remains broken; no historical rewrite. Helper archive capability and nonmutating `archive --item <id> --check` passed.

## Unverified areas

No live providers, accounts, GUI, external web/Context7, production SSH or VM boots. Stand-ins prove routing and dispatch, not provider compatibility. Linux job control and readable /proc are required; this is not containment of arbitrary trusted code that detaches outside its managed job. Direct MCP startup checks for server tool registration within ten seconds, not resource-only service compatibility. No separate lint, build or type-check script is defined.

## Glossary candidates

G1 (pending): **Direct SSH launch**: The Pi session controlled across SSH, whether it uses target inference or parent relay. Its children are server-local launches, not additional direct SSH launches. Reason: avoids conflating the control boundary with the `direct` inference route or applying relay to descendants. Source: `docs/agent-definitions.md` (SSH bootstrap and control), `pi-extension/subagents/{ssh-owner,subagent-runtime-control}.ts`.

Backlog candidates (not added): none.
