# Plan: Run existing Pi profiles and nested agents on trusted SSH hosts

Work item: `261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts`
Status: Planned
Created: 2026-12-30
Updated: 2026-12-30
Assurance: medium - user-selected for trusted, independently provisioned accounts. Incorrect grants, inherited provider access and stopping the wrong processes are the main regression risks. Verify these boundaries with controlled SSH and existing local tests.

## Goal

Launch the same `twin`, `worker`, `researcher`, `scout` and `flash-reviewer` profiles on a prepared SSH server without remote-specific profile variants. For example, `subagent({agent: "twin", host: "wolfram", cwd: "/srv/project", task: "Research the change, delegate implementation and request review."})` should work with the declared tools, not just start a Pi process. Host names and paths are examples, not deployment instructions.

## Context

Follow-up to [B7](../../archive/261227-1548-observe-and-steer-remote-or-sandboxed-subagents/outcome.md), not a revision of its archive. At `02d2dec` the failure occurs before model authentication:

- `pi-extension/subagents/agents.ts:1999-2084` resolves package and MCP availability on the launching machine. `portable.ts:89-104` rejects chains, SSH extensions, required MCP and Codemode; `index.ts:1560` rejects any spawn grant.
- `ssh-target.ts:74-76` loads only the bootstrap controls, `ssh-owner.ts:69-72` supplies an empty delegation list, and `subagent-runtime-control.ts:252-266` expects only selected built-ins plus `ask_question`. Installing packages alone cannot fix this. Removing the guards alone would grant unintended tools.
- [Pi 1.1.0 CLI](https://github.com/earendil-works/pi/blob/v1.1.0/packages/coding-agent/docs/cli.md#resource-options) permits explicit `-e` resources with discovery disabled. Its tool flags alone do not isolate MCP. [VS Code Remote SSH](https://code.visualstudio.com/docs/remote/ssh#_managing-extensions) likewise runs workspace extensions where their dependencies live. Reuse Pi's explicit loading and this repo's filtered MCP support, not a new tool proxy.

## Requirements and decision log

| ID | Confirmed behavior | Reason |
| --- | --- | --- |
| C1 | First extract common selection and activation rules without changing behavior. Keep per-machine resolution separate. | Avoid divergent launch, resume and readiness checks. |
| C2 | Lunar authorizes the initial profile. The trusted remote account resolves and runs the declared extensions, Codemode and MCP servers. The profile suffices; no second operator allowlist or hash approval. | Reuse installed packages and server-side configuration without copying credentials. |
| C3 | Direct SSH launches select and report the sole non-fork Pi target of a chain, preserving its settings. Reject zero or multiple compatible targets and chain model overrides. Nested launches follow normal server-local chain order and fallback rules. | Direct control needs Pi; a remote Twin can run AGY locally. |
| C4 | Remote-native delegation (Option A). Use the server's installed compatible subagent extension and remote profiles, including a dotfiles-linked agents directory. Keep descendants on that host, using its accounts only. Observe and direct them through their remote parent. | No distributed child scheduler or per-child dependency on Lunar. |
| C5 | A missing requirement blocks only the role being launched. Identify the role, destination and missing capability. Omit unavailable optional MCP servers with a warning. | A missing GUI dependency must not disable Twin or unrelated roles. |
| C6 | On SSH grace expiry stop the managed root and its entire owned delegation tree, not unrelated work. Closing the terminal viewer is not disconnect or expiry. | Prevent unattended descendants continuing to incur charges. |
| C7 | Verify representative real-world role shapes, actual tool calls, nested behavior, failure cases and recovery at medium assurance. | A built-ins-only smoke test missed this regression. |

## Design and scope boundaries

- Separate a valid authorized declaration from its machine-specific resolution. For SSH, select from the trusted source catalog (including `profileFrom`) before requiring installed packages or MCP configuration on Lunar. Keep profile syntax, trusted overrides, hidden/direct checks, skill and prompt handling, and name/host grants. Never substitute a remote definition for the initial role. Resolve only the chosen chain target. Ordinary listing stays local.
- Send only logical selectors (package source, selected relative entries, MCP names/requiredness, built-ins and permitted child names). Match enabled installations and registry entries on the server. Do not send local executable paths, resolved MCP bodies or provider data. Do not let an arbitrary destination cwd supply code or redefine authority. Keep ambient discovery off, explicitly load selected resources, preserve MCP direct/deferred/hidden exposure, and activate Codemode and tool search as required. Verify readiness before task delivery, including protected controls, late registrations and extensions that supply hooks/providers rather than tools. Extensions are trusted code on that account, not per-tool sandboxes.
- Keep B7 bootstrap, skill caching and target-first top-level authentication with absence-only relay. Ordinary nondelegating roles still need no separately installed spawning extension. For delegation, explicitly load compatible remote spawning support once, bounded by the initial role's `subagent_agents`. Resolve permitted children on demand from the remote catalog, with their own grants, names, caps, questions, results and resume state. Do not require the entire descendant tree to be installed at initial launch. No implicit switch to Lunar, another host or another catalog. Keep SSH-only control and relay state out of nested launches. Missing remote auth is not grounds to borrow Lunar credentials or change chain policy.
- Revalidate effective authority and target selections on continuation. Preserve existing safe SSH sessions; do not silently widen saved grants. Use the existing target owner and one grace deadline. Track owned descendants across panes, detached launches and chain attempts, including grandchildren and children outliving an intermediate agent. Close admission on expiry before stopping the tree. Never identify ownership by display name alone. Preserve explicit continuation without replaying earlier tasks or automatically respawning the tree.

Out of scope: automatic installation, extension transfer, general tool relay, forwarding credentials, direct AGY over SSH, flattened descendant controls on Lunar, changing ordinary local or Gondolin policy, new services, unrelated cleanup, migrations and provisioning Wolfram. The operator supplies compatible Pi, tools, extensions, MCP/service configuration and accounts. AGY requires its own usable server login. A GUI role still needs an appropriate remote service.

## Work breakdown

- [x] T01: Pin and extract shared capability rules first. Compare local launch/resume, SSH bootstrap and actual target arguments, activation and readiness (`index.ts:1833-1990`, `ssh-bootstrap.ts:130`, `ssh-target.ts:74`, `subagent-capability-activation.ts`, `subagent-runtime-control.ts`). Preserve intentional ordering differences. Run V1 before and after; retain current denials until parity passes.
- [x] T02 (after T01): Implement C2, C3 and C5 for direct launches and continuation. Reuse `agents.ts`, `authority.ts`, `portable.ts`, `mcp-config.ts`, `subagent-mcp-control.ts` and the existing compatible Pi selection logic in `guest.ts`. Update the SSH launch data and target checks together. Verify V1 and direct cases in V2. Keep unfinished delegation unavailable.
- [x] T03 (after T02): Enable C4 and C6 together using the remote local launcher, `ssh-owner.ts`, `ssh-target.ts`, `ssh-control.ts` and existing session/child lifecycle hooks. Demonstrate V2-V3 before declaring support. Update `README.md` and `docs/agent-definitions.md` with prerequisites, dotfiles layout, direct vs nested behavior, controls, costs and troubleshooting. Rerun affected V1 checks and inspect package contents.

## Acceptance and verification

- **V1 - parity and regressions.** Use clean temporary HOME, Pi agent and XDG roots, UTF-8, Bash and no inherited `PI_SUBAGENT_*`; keep `PI_OFFLINE=1` scoped to offline fixtures. Run `npm test`, `node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts test/inference.test.ts`, `node --test --test-concurrency=1 test/integration/mcp-capability.test.ts`, `node --test test/integration/pi-control.test.ts test/integration/human-control.test.ts`, and `node --test test/integration/tmux-surface.test.ts` attached and detached. Preserve local and sandbox selection, old replay, existing SSH controls and relay boundaries. Run `npm pack --dry-run --json`, `git diff --check` and operational spec validation.
- **V2 - usable profiles, not just launch.** Extend `test/integration/ssh-bootstrap.ts` and `test/integration/ssh-lifecycle.ts` or adjacent fixtures. Use real pinned OpenSSH and Pi on disposable Linux, synthetic accounts, a remote-only installed web extension with the profile's package/entry shape, a provider extension, controlled search/rendered-fetch endpoints and a Context7-shaped MCP server. Match Twin (Codemode, extensions, MCP, child grants), Worker (web, MCP, child grants), Researcher and both reviewer chain shapes. Execute actual Codemode calls, web search, rendered Markdown fetch and MCP calls on target; check remote-only markers, no ambient tools or credential transfer and no host tool relay. Verify absent required vs optional dependencies, role-specific failure, direct sole Pi selection including alternate catalog, ambiguous chains, changed grants and explicit resume. Retain the B7 plain-role bootstrap case. Record actual fixture commands and versions; distinguish stand-ins from live service evidence.
- **V3 - nested lifecycle.** From a remote Twin launch a Worker and reviewer from a symlinked server catalog. Verify named child control, question/answer and a single result via the Twin. Exercise local AGY-first selection with a controlled CLI fixture, exhaustion-only Pi fallback and missing-login failure. Confirm a denied child or missing sibling dependency does not block the Twin. With top-level relay active, deny an unauthenticated descendant without a parent provider call. Test viewer close, link loss and reconnect before expiry without duplicate work. Expire a short test grace with children and a grandchild active; verify owned processes stop, unrelated sessions survive and ordinary local parent-exit behavior is unchanged.

## Progress and execution handoff

- [x] Contract confirmed; planning only.
- [x] Implementation and verification complete. See [verification](./verification.md).

Read this plan, `item.yaml` and applicable repository instructions in full. Follow the confirmed order and medium assurance. Use the smallest change meeting C1-C7; record checks, failures, skips and remaining uncertainty. Tests must use disposable resources and synthetic data; this plan grants no access to real servers, accounts or live services. Follow shared execution defaults. Stop for a decision if compatibility requires changing the trust, account or lifecycle boundaries.
