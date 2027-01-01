# pi-interactive-subagents

Async subagents for [Pi](https://github.com/earendil-works/pi), running in tmux panes. Spawn a configured agent, continue working in the parent session, and receive its result as a steer message when it finishes.

This fork requires tmux. Inside a tmux session children open split panes beside the parent. Without a tmux client, such as `pi --mode rpc` driven by another program, children run headless on a private detached tmux server with the same tool contract. See [Headless and background mode](#headless-and-background-mode).

## How it works

`subagent` returns immediately after launching a configured Pi, Claude Code, or Antigravity CLI (`agy`) harness in a tmux pane. A widget tracks running children, and completion wakes the parent with the result. Auto-exit Pi children finalize only after Pi settles automatic retries, recovery, and queued continuation. Independent tool calls can launch multiple children concurrently.

```text
+ Subagents --------------------------- 2 running +
| 00:23  inspector    active, bash 7m              |
| 00:45  inspector-2  waiting 2m                   |
+--------------------------------------------------+
```

If shell startup is slow, increase the launch delay:

```bash
export PI_SUBAGENT_SHELL_READY_DELAY_MS=2500
```

The default is 500 milliseconds.

## Requirements

- Pi 1.0.0 or newer
- tmux on `PATH` (3.0 or newer for live-child detection after a parent restart)
- Antigravity CLI `agy` on `PATH` for profiles using `cli: agy` (verified with 1.2.11)

## Installation

Preparing a Linux SSH destination? Use the separate [account bootstrapper](https://github.com/GyroZepelix/pi-interactive-subagents/blob/master/bootstrap/README.md) to install and verify the target tools and this fork.

Pi packages execute code with your user permissions. Review the source, then install this fork from GitHub over SSH:

```bash
pi install git:git@github.com:GyroZepelix/pi-interactive-subagents.git
```

Start Pi inside tmux for split panes:

```bash
tmux new -A -s pi 'pi'
```

Pi started outside tmux still spawns subagents, on the detached server described below.

## Choosing a destination

Start with a [Pi profile](#agent-setup). Ordinary calls need no new settings.
For an additional target, use the [destination example](destinations.json.example)
as a template for a **separate**, user-owned `destinations.json` (0600)
under `$XDG_CONFIG_HOME/dgjalic/pi-interactive-subagents/` (default
`~/.config/dgjalic/pi-interactive-subagents/`). Keep only intended aliases,
replace placeholders and protect the directory (0700). Do not put these
grants in a project, profile or the package's status config.

| Selection | Where work happens | What to check first |
| --- | --- | --- |
| Omit `host` outside confinement | Ordinary local harness | Local permissions. A tool allowlist isn't OS isolation. |
| [SSH](docs/agent-definitions.md#ssh-bootstrap-and-control) | Interactive Pi in target tmux, local viewer | Trusted login and host key, existing Pi and tools. Task, instructions and selected skills cross the boundary. Target credentials win; **absent** access alone can bill the parent's provider. |
| [Gondolin](docs/agent-definitions.md#local-gondolin-sandbox) | Host Pi and inference, guest file and shell operations | Verified local Apple Silicon bundle and [workspace](#private-workspaces). Public web can disclose inputs. Any approved host integration runs **outside** guest restrictions. |

For a first check use a non-sensitive task, an explicit model and a minimal
role. Check the [control list](#direct-terminal-and-rpc-control) for the run
and, for SSH, its inference route. Do not retry an uncertain submission.
The extension provisions neither login credentials nor VM dependencies.
It does not run Gondolin over SSH.

For example, `subagent({agent: "twin", host: "lab", cwd: "/srv/project", task: "Ask worker to implement and scout to review."})`
uses your initial profile, but resolves its package entries, Codemode and MCP
on the target, not in the launching installation or destination project.
Enable matching packages, services and accounts there. Only delegating roles
need the compatible subagent package and remote profiles (a dotfiles symlink
at `~/.pi/agent/agents` works). Direct SSH selects a chain's sole non-fork Pi
target without override or fallback. Children follow the server's native
chain policy, including AGY with its own login, and never borrow parent
inference. Control them through the remote parent. For missing capabilities,
check the named role and service on that account; see the [layout and
troubleshooting guide](docs/agent-definitions.md#ssh-bootstrap-and-control).

## Headless and background mode

When `$TMUX` is unset and the tmux binary is available, every spawn and resume runs in its own detached session on the private per-user server `tmux -L pi-subagents`. No configuration is needed, and launch scripts, completion files, message delivery, `ask_question`, and resume work exactly as in split panes. A profile with `background: true` sends new spawns to the same detached server even inside tmux, so the parent window is not split. A later resume of that child inside tmux opens a split pane, because `background` applies only to spawning.

Watch or debug detached children with:

```bash
tmux -L pi-subagents attach
tmux -L pi-subagents list-panes -a -F '#{session_name} #{pane_id} #{pane_current_command}'
```

The server starts with the environment of the parent that first used it and exits when its last child session closes. Package-owned settings, such as `PI_CODING_AGENT_DIR` and the capability variables, are always passed explicitly in each launch script, and credentials are never placed in arguments or logs. Other ambient environment, such as `PATH` or provider keys, comes from the server, as it does from the tmux server for split panes.

### Parent exit and restart

**Ordinary local children:** the extension does not kill them when the parent exits or reloads. A child keeps running, but its result is not delivered to a later parent automatically; it remains in the child's session file. Its pane also stays open after the child finishes (at a shell prompt), inside tmux as well as on the detached server; close it with `tmux kill-pane` (add `-L pi-subagents` for detached panes) once you no longer need it. Every child pane is tagged with its session path (tmux pane option `@pi_subagent_session`) and its completion file. When a restarted parent sends `subagent_message` to a name whose tagged pane is still running, the message is submitted to the live child instead of resuming a second process on the same session file, and the reply says that the result will not arrive automatically. A still-running AGY child rejects the message. If tmux cannot answer the lookup, the resume is refused with a retry message. Hosts that need results should keep the parent alive while children run (see the `subagents` status below).

**SSH:** closing a viewer is not a stop. A disconnected target can continue
under its own account until the grace deadline (default 30 minutes); relay
needs a live parent. Expiry stops the owned tree, including background jobs
on its run-specific tmux server, but retains the root session. Restart
does not scan for or adopt workers. Continue explicitly by name from the
same parent session; ambiguous liveness blocks a second writer.

**Sandbox:** parent shutdown revokes guest access. The VM can stop when
the whole tree is idle. Private files survive until explicit removal.
Continue by name in the original session, or adopt an inactive workspace
in another authorized main session and launch a new role with its ID.
Adoption restores neither the old conversation nor SSH control.

### RPC status contract

Only when Pi runs with `--mode rpc` (`ctx.mode === "rpc"`), the extension also emits records that an RPC host can read:

- `setWidget("subagent-status", lines)` with plain string lines, for example `Subagents: 1 running` and `- scout (scout): active`.
- `setStatus("subagents", json)` with versioned compact JSON: `{"v":1,"running":[{"name":"scout","agent":"scout","state":"active","sessionFile":"/path/child.jsonl"}]}`. `state` is `starting`, `active`, `waiting`, `stalled`, or `running`; `agent` and `sessionFile` are present when known. Claude and AGY children have no Pi session file.
- One `notify` per completed child: `info` on success, `error` on failure or interruption.

Widget and status records are sent only when their content changes and contain no per-second timers. Both are cleared when no child runs. Completion still arrives as a `subagent_result` steer message whose `details` carry `name`, `agent`, `harness`, `exitCode`, `elapsed`, and, when available, `sessionFile`, `sessionId`, `errorMessage`, `interrupted`, `resumeSupported`, and `stats`. TUI mode keeps the existing widget and emits none of these records.

### Direct terminal and RPC control

In the **parent** Pi terminal, enter `/subagent-control` to list regular Pi children launched or resumed by this parent. Each entry has the exact `name`, unique `run` UUID and current `state`. Once observed, `activity` includes the latest event, phase, sequence and update time. A pending `question` includes its ID, text (up to 4096 characters), `truncated` and `answerLocked`. Check the child pane or original question before answering a truncated question. The snapshot can lag a child by a watcher tick. A starting child may not yet accept commands.

Use the same command with one JSON argument for each action. Substitute values from the list; do not address a child by name alone. The terminal prints the response without sending a parent prompt.

```text
/subagent-control {"v":1,"id":"view1","op":"read","name":"scout","run":"<run>"}
/subagent-control {"v":1,"id":"view2","op":"read","name":"scout","run":"<run>","cursor":512}
/subagent-control {"v":1,"id":"go1","op":"steer","name":"scout","run":"<run>","text":"Check the second case."}
/subagent-control {"v":1,"id":"reply1","op":"answer","name":"scout","run":"<run>","questionId":"<question.id>","text":"Yes."}
```

RPC hosts: verify `subagent-control` is registered using `get_commands` before sending anything. Use Pi's **prompt** method for an extension command, not RPC `steer` or `follow_up`. Separate the name and JSON with a literal space. For example, send one line:

```json
{"type":"prompt","id":"outer1","message":"/subagent-control {\"v\":1,\"id\":\"inspect1\",\"op\":\"list\"}"}
```

The outer response acknowledges command handling, **not child delivery**. Listen before sending: the result arrives as an `extension_ui_request` with `method: "setStatus"`, `statusKey: "subagent-control"`, and JSON in `statusText`, followed by a clear (no `statusText`). Match the **inner** `{v:1,id,status,...}` by your request ID, not event order or Pi's outer ID. Use a fresh ID of 1-64 ASCII letters, digits, dots, underscores or hyphens per request. A duplicate write ID cannot dispatch twice in a run. Keep JSON under 64 KiB; the child socket frame including metadata must also fit 64 KiB.

- `ok`: list returns `running`; read returns the run snapshot plus `messages` (user, assistant and tool-result text), `cursor`, `more` and `truncated`. Omit the cursor to start at the beginning. Pass back the returned byte cursor for that run, including to check for later progress when `more` is false. Each page scans up to 64 KiB after header verification and returns at most 32 messages and 8192 text code units. Partial lines wait for the next read. Oversized lines can be skipped and long text clipped (`truncated`). Malformed records, hidden reasoning, tool arguments and non-text blocks are omitted. Treat text as untrusted, potentially sensitive data; do not execute or inject it into a model.
- `submitted` means Pi accepted a steer, not that it generated a response. `delivered` confirms acceptance of the exact pending answer. A steer cannot answer a question. Only one answer wins; `answerLocked` marks an attempt awaiting resolution.
- `invalid` means a malformed request (ID may be null), `unavailable` an inaccessible or expired run, and `rejected` a refused command. For `unconfirmed` or a missing receipt, **do not automatically retry**: the command may have executed. Inspect the run first.

This interface uses the real Pi child and private run socket. It does not resume children, use terminal paste, accept paths, control older or orphaned runs, or target Claude, AGY or active chains. Inspection and receipts are UI-only. Questions and final results still follow normal parent orchestration; the existing v1 widget, status and result contracts are unchanged.

## Agent setup

This package ships no default agent definitions. Create profiles under either:

- `~/.pi/agent/agents/*.md`, or `$PI_CODING_AGENT_DIR/agents/*.md`
- the nearest trusted project `.pi/agents/*.md`

Project definitions override global definitions with the same effective name. Project profiles are ignored when the active Pi context is not trusted.

```markdown
---
name: inspector
description: Examines a codebase without changing it
model: openrouter/example-model
builtin-tools: [read, grep, find, ls, codemode]
mcp-servers: [project-docs]
extensions:
  - package: npm:@example/pi-web-tools
    paths: [index.ts]
---

Inspect the requested area and report concise findings with file references.
```

Pi profiles that omit `auto-exit`, `system-prompt`, or `session-mode` now default to `auto-exit: true`, `system-prompt: append`, and `session-mode: lineage-only`: the child finishes and reports back on its own, its body is appended to Pi's system prompt, and its session nests under the parent in `/resume`. Earlier releases defaulted to a child that waited in its pane, a body inserted into the task, and a standalone session, so profiles that relied on omitted fields behave differently. Opt out per profile with `auto-exit: false`, `system-prompt: task` (body in the first message ahead of the task, the old behavior) or `replace`, or `session-mode: standalone` (or `fork`). AGY and Claude profiles and resumes of existing children are unchanged. See [Pi defaults for omitted fields](docs/agent-definitions.md#pi-defaults-for-omitted-fields).

In append mode, an ordinary local Pi child gets at most one default before the profile body: the trusted `<child-cwd>/.pi/APPEND_SYSTEM.md` if present, otherwise `<child-agent-dir>/APPEND_SYSTEM.md` if present. Set `disable-default-append-system: true` (YAML boolean, default `false`) on a flat Pi profile or an individual `cli: pi` chain target to append just the body. Resume reuses the saved text even after edits or trust changes; spawn fresh to pick up changes. See [Body routing](docs/agent-definitions.md#body-routing).

The package also ships a `subagent-profiles` skill that guides agents when they create or edit profile files.

### Subagent-only capability registries

MCP servers, Pi packages, and skills that only subagents should use go in a registry beside the profiles: `~/.pi/agent/agents/.pi/` (global, always trusted) or `<project>/.pi/agents/.pi/` (read only in a trusted project). The parent Pi session never reads it. A registry uses Pi's project layout, so stock commands run from the agents directory manage it:

```bash
cd ~/.pi/agent/agents
pi install -l npm:@example/pi-web-tools
pi mcp add -l project-docs -- npx -y @example/docs-mcp
mkdir -p .pi/skills/review   # add .pi/skills/review/SKILL.md
```

Start `pi` once in that directory and trust it so these commands, `pi config --local`, and `pi mcp login` use its `.pi/` files. Profiles name registry entries in the usual `extensions`, `mcp-servers`, and `skills` fields. A project profile consults its project registry, then the global registry; a global profile consults the global registry. The first registry that has the entry wins over ambient settings. Entries in no registry resolve exactly as before. See [Subagent capability registries](docs/agent-definitions.md#subagent-capability-registries).

`skills` now makes each listed skill discoverable to a Pi child with `--skill <path>` instead of invoking it with a `/skill:` startup prompt (a breaking change). Add `inherit-skills: false` to give the child only the listed skills. See [Skills](docs/agent-definitions.md#skills).

See [Agent definitions](docs/agent-definitions.md) for the complete contract, including every field, validation, precedence, trust behavior, tool isolation, nested spawning, resume snapshots, and external-harness limitations.

### Codemode and MCP server grants

Flat Pi profiles may list `codemode` in `builtin-tools` and exact configured server names in `mcp-servers`. Both fields accept comma-delimited strings or YAML arrays; `mcp-servers` arrays may also contain `{ name, required }` mappings. Missing or empty values grant nothing; wildcards and per-tool grants are not supported.

```yaml
builtin-tools: [read, grep, codemode]
mcp-servers:
  - project-docs                # optional (the default)
  - name: issue-tracker
    required: true              # the profile fails without it
```

**MCP servers are optional by default.** An optional server that no permitted source defines, or whose first defining source has `enabled: false`, is left out of the grant and the child still launches without it. `subagents_list` marks the profile with `(optional MCP unavailable: <names>)`. A server marked `required: true` keeps the fail-closed behavior: when it is missing or disabled, the profile is excluded with a diagnostic and a spawn fails before pane creation. Breaking change: earlier versions treated every listed server as required, so add `required: true` where a profile depends on a server. See [Optional and required MCP servers](docs/agent-definitions.md#optional-and-required-mcp-servers).

An MCP name grants the complete configured server while preserving Pi's `direct`, `codemode`, `deferred`, and `hidden` server/per-tool exposure and resource tools. The extension automatically loads `codemode` and `tool_search` support required by the selected exposures. Codemode can execute model-authored JavaScript and call its reachable tools, so grant it only when that authority is intended.

Server names resolve from the profile's [registries](#subagent-only-capability-registries) first, then from the global Pi `mcp.json` and, only in a trusted active project, that project's `.pi/mcp.json`. A project entry replaces a same-named global entry, including when the replacement is invalid or disabled; a runtime child `cwd` override does not change this source decision. Malformed source files, invalid selected entries, and selected namespace collisions exclude the profile before pane creation for every listed server; a missing or disabled server excludes it only when marked `required: true`. Once identity passes, connection and sign-in failures use Pi's normal MCP diagnostics and do not create a package-specific terminal startup failure.

Restricted children keep `--no-extensions --no-builtin-tools` and never load ambient `builtin:mcp`. A protected controller re-reads only selected entries, verifies their source and semantic SHA-256 digest, and gives them to Pi's MCP runtime with ambient loading empty. Snapshots retain only ordered server name, canonical source path, scope, and digest--not config bodies, resolved environment values, headers, OAuth tokens, or provider credentials. Resume refuses changed, missing, disabled, invalid, or source-mismatched entries before pane creation and asks for a fresh spawn.

`mcp-servers` filters ambient file configuration, not explicitly selected `extensions`. A declared profile extension remains trusted arbitrary code and may register additional MCP servers or perform process/network I/O. The field is rejected on Claude, AGY, and `model-chain` profiles, even when empty.

### Antigravity profiles

`cli: agy` runs one direct primary AGY process in headless JSON mode. Its initial capability surface is deliberately limited to `read`, `grep`, `find`, and `ls`, translated respectively to `view_file`, `grep_search`, `find_by_name`, and `list_dir`. Omitted or empty `builtin-tools` grants no AGY native tools.

```markdown
---
name: agy-scout
description: Read-only Antigravity scout
cli: agy
model: gemini-3.8-flash
thinking: medium
builtin-tools: [read, grep, find, ls]
---

Inspect the requested code and report evidence without changing files.
```

The extension keeps the resolved child cwd as AGY's process workspace and generates a collision-resistant primary-agent definition under the parent Pi session's artifact directory. It passes that generated-agent root through `--add-dir` and, when the parent Pi cwd differs from the child cwd, passes the resolved parent cwd once as a second added workspace. No task text or referenced path can add another root. It does not write either repository, `~/.gemini`, AGY settings, authentication, plugins, or external profile dotfiles, and it never passes `--dangerously-skip-permissions`. Under AGY's default no-override policy, granted reads in these workspaces are prompt-free, but headless AGY soft-denies reads outside them (for example `/private/tmp` evidence, sibling repositories, or resolved skill symlinks). Explicit user permission rules can still deny workspace reads. Reported denials fail with bounded action, workspace-root, remedy, and stderr diagnostics.

#### AGY permission policy

To let read-only AGY subagents read files outside their workspaces, the operator configures AGY's documented fine-grained permission rules in `~/.gemini/antigravity-cli/settings.json`. AGY evaluates `Deny > Ask > Allow`, and these rules override workspace defaults. Merge the `permissions` block into the existing file and keep other keys such as `trustedWorkspaces`:

```json
{
  "permissions": {
    "allow": ["read_file(*)"],
    "deny": [
      "write_file(*)",
      "read_file(/Users/<you>/.ssh)",
      "read_file(/Users/<you>/.gemini/antigravity-cli/antigravity-oauth-token)",
      "read_file(/Users/<you>/.pi/agent/auth.json)",
      "read_file(/Users/<you>/.codex/auth.json)",
      "read_file(/Users/<you>/.docker/config.json)",
      "read_file(/Users/<you>/Library/Keychains)"
    ]
  }
}
```

- `read_file(*)` allows reads anywhere. `write_file(*)` denies every file write, including inside workspaces, so a read-only child can never write. Commands, MCP, and web stay at AGY's headless soft-denied Ask default.
- The deny list names secret files and directories by absolute real path. Extend it with any other credential locations on the machine. A read deny also denies writes to that path.
- The policy is global. It also applies to interactive AGY use on the machine, which loses file editing while `write_file(*)` is denied.
- Path globs are unsupported, so secrets inside readable repositories (for example `.env` files) remain readable. Keep them out of reach or deny them by exact path.
- On AGY 1.4.7, matches of these explicit deny rules (writes and secret reads) are returned to the model as tool errors and are not listed in `denied_actions`, so they do not fail the run by themselves. Only headless soft-denials (for example, reads outside the workspaces without the allow rule) appear in `denied_actions` and fail the run.

The extension never writes this file. Before each AGY launch or resume it only reads it and checks that `permissions.allow` contains `read_file(*)` and `permissions.deny` contains `write_file(*)`. When the file is missing, unreadable, invalid, or incomplete, the launch or resume acknowledgment gains one `Warning: AGY permission policy not satisfied ...` line naming the missing rule; the launch still proceeds. Pi and Claude launches are unaffected. Without the policy, stage evidence inside an AGY workspace root instead.

### Model fallback chains

A read-oriented profile may declare an ordered `model-chain` instead of one top-level harness/model. The extension validates every target and package extension before creating the first pane, then runs one fresh autonomous attempt at a time. Only a terminal provider exhaustion signal advances the chain; success or any authentication, configuration, permission, tool, malformed-output, cancellation, interruption, pane-loss, or unknown failure stops it.

Use this exact shape for `scout`, retaining its existing Markdown body:

```yaml
name: scout
description: Fast read-only codebase reconnaissance with exact paths and evidence
builtin-tools: [read, grep, find, ls]
model-chain:
  - cli: agy
    model: gemini-3.8-flash
    thinking: medium
  - cli: pi
    model: cursor/gemini-3.8-flash
    thinking: medium
    extensions:
      - package: git:github.com/GyroZepelix/pi-cursor-provider
        paths: [index.ts]
    session-mode: standalone
    system-prompt: append
  - cli: pi
    model: openai-codex/gpt-5.6-luna
    thinking: medium
    session-mode: standalone
    system-prompt: append
```

`flash-reviewer` uses the same three targets with `thinking: high`, its own description, and its existing Markdown body. These are migration examples only—the package does not edit user profiles, settings, credentials, or provider packages.

Chain targets support only `cli: agy` and `cli: pi`. Shared built-ins are limited to `read`, `grep`, `find`, and `ls`; skills and nested spawning are forbidden. AGY targets own `model` and optional `thinking`. Pi targets may also own `extensions`, `session-mode`, `system-prompt`, and `disable-default-append-system`. A target extension remains a complete trusted executable grant, not a provider-only sandbox.

## Tools

| Tool | Description |
| --- | --- |
| `subagent` | Launch a configured agent asynchronously in a tmux pane |
| `subagent_message` | Steer a running child or resume a finished child by runtime name |
| `subagents_list` | List valid visible global and trusted project profiles, plus diagnostics |
| `subagent_workspace` | Main sessions only: manage private files, ownership and on-demand exports by ID |
| `ask_question` | Child-only tool for asking the parent its open questions in one call and waiting for its reply |

There is also a `/subagent <agent> <task>` command.

### Private workspaces

`subagent_workspace` is independent of launch. It needs a Unix host with
`/usr/bin/python3` 3.9+ (standard library, descriptor-relative operations and
`flock`), plus `/usr/bin/git` 2.30+ for snapshots and patches. These are
checked on demand; no auto-install, PATH fallback or change to local/SSH
prerequisites. Use a canonical project directory and separate local storage:
`$XDG_DATA_HOME/dgjalic/pi-interactive-subagents/` (default under
`~/.local/share`). Keep this directory private (0700), outside the project,
Pi and package. Only `workspaces/<id>/workspace/` holds working files.

```typescript
subagent_workspace({ action: "create" }); // or mode: "empty"
subagent_workspace({ action: "list" });
subagent_workspace({ action: "adopt", id, generation }); // generation from list
subagent_workspace({ action: "write", id, path: "input.txt", version: "new", content: "example" });
subagent_workspace({ action: "inspect", id });
subagent_workspace({ action: "export", id, patch: true, artifacts: ["input.txt"] });
```

A trusted Git root defaults to a snapshot of current tracked files plus
ignored or untracked extras selected by root `.worktreeinclude` (Git ignore
patterns). No live checkout access. Links, Git internals and common sensitive
paths such as `.env`, `.ssh`, `.pi`, key files and credentials are excluded.
These checks cannot recognize arbitrary secrets: review your inputs or use
empty mode. Non-Git and untrusted roots default to empty; untrusted scratch
stays bound to its session. A replacement main session in the same trusted
project can adopt inactive work. Across projects, `adopt` by exact ID needs
interactive TUI confirmation. Adoption transfers file control, not chat.

Use `ls`, `mkdir`, `rmdir` (empty), `read`, `write`, `move` (`to`) and
`unlink` on relative paths. For existing files supply the latest `read`
version before changing them. Use `base64: true` for binary content.
On conflict re-read. Exports are independent copies under `exports/<id>/`:
request a binary-capable Git patch against the initial files and/or selected
artifacts. Check `hostDrift` before integration; unavailable comparisons are
not proof of safety. Nothing is applied automatically. Treat files as
untrusted. Work persists indefinitely. **`remove` with an ID permanently
deletes the controlled inactive workspace without confirmation, even if not
exported.** It does not delete exports. Active or uncertain records fail closed.

### Spawn

```typescript
subagent({ agent: "inspector", task: "Map the authentication flow" });
subagent({ agent: "implementer", name: "dark-mode", task: "Implement the toggle" });
```

| Parameter | Required | Behavior |
| --- | --- | --- |
| `agent` | Yes | Effective name of a valid permitted profile |
| `task` | Yes | Task sent to the child |
| `name` | No | Runtime display and addressing name. Omitted names are suffixed when needed; colliding explicit names are rejected |
| `model` | No | Non-empty model override for a flat profile; rejected when the profile declares `model-chain` |
| `cwd` | No | Local override relative to active context, SSH path absolute or relative to login home, sandbox path relative to `/workspace` |
| `profileFrom` | No | Canonical trusted source project root, also accepted by `subagents_list`. Independent of `cwd`. |
| `host` | No | Configured SSH or local sandbox alias, not a path, address or profile field |
| `workspace` | No | Sandbox root only: `snapshot`, `empty` or a controlled workspace ID |

See [alternate catalogs](docs/agent-definitions.md#alternate-catalogs-and-destination-preflight) for source prompt selection and nested grants. For a Pi role or a chain with one compatible Pi target, `host` selects a [configured SSH destination](docs/agent-definitions.md#ssh-bootstrap-and-control) with target-first inference. Only absent credentials allow the same model to use the parent account. A [configured Gondolin destination](docs/agent-definitions.md#local-gondolin-sandbox) instead keeps Pi and inference on this host. Nested roles share one guest and workspace with separate tool grants. A chain uses only its sole non-fork Pi target. File, search and shell operations run in the guest; [explicitly trusted integrations](docs/agent-definitions.md#trusted-sandbox-integrations) run on the host. There is no local fallback.

```typescript
subagent({ agent: "worker", task: "Build a sample", host: "guest", workspace: "empty" });
// Reuse a controlled private copy without importing a conversation:
subagent({ agent: "reader", task: "Inspect the result", host: "guest", workspace: id });
```

Sandbox launch is main-session only. Omit `workspace` for the same default as `subagent_workspace` create, or specify `snapshot`, `empty` or an existing controlled ID. A relative `cwd` is under `/workspace`. Completion reports the result, change summary and ID; use workspace operations to retrieve files. Public web access can disclose guest-readable data. No automatic installation, export or deletion.

Spawn errors identify invalid profile files and explain where to create global or project profiles when none are available.

### Message and resume

```typescript
subagent_message({ name: "inspector", message: "Also check authorization middleware" });
```

Names are unique within one parent session and remain registered after a child finishes.

- Regular Pi children accept independent steering through a private run socket without touching the editor draft. Claude retains temporary tmux buffer delivery with bracketed paste.
- A running AGY child rejects active messages without writing to its pane. Wait for the one-shot run to finish.
- When a Pi child has a pending `ask_question`, only the matching child acknowledgment reports delivery. A timeout remains unconfirmed and never resends. Other socket messages report submission, even when Pi is waiting.
- A finished Pi child resumes asynchronously and later reports another result.
- An ordinary local child left running by an earlier parent process is identified through its tagged pane instead of being resumed. Socket runs still require the matching live socket; only verified legacy launches use pane input. See [Parent exit and restart](#parent-exit-and-restart).
- A successfully completed AGY child resumes asynchronously by its exact persisted conversation ID and immutable launch-time capability snapshot, including the exact additional workspace list. Existing version 1 snapshots replay their original boundary without acquiring the current parent cwd. Missing, malformed, mismatched, unavailable, or concurrently claimed state fails before pane creation.
- Ordinary local Pi resume replays a strictly validated launch-time capability snapshot. Unscoped replay does not reread the profile or package settings. Scoped grants are revalidated. Sandbox continuation rechecks the role, model, destination, skills and workspace ownership before opening a fresh guest.
- New version 2 snapshots retain selected built-ins, ordered canonical profile extension paths, MCP support state, and non-secret server references. Resume uses current extension contents and revalidates each exact MCP source/digest before pane creation; missing, disabled, malformed, changed, source-mismatched, non-canonical, duplicated, or reserved state is refused with fresh-spawn guidance.
- Existing valid strict `toolAllowlist` snapshots remain resumable through their legacy `--tools` path and are not rewritten automatically.
- A finished `cli: claude` child cannot be resumed through `subagent_message`.
- During a model chain, the logical name points to strict non-resumable controller state. On success it is atomically replaced by the winning Pi session or AGY snapshot, and later `subagent_message` uses only that native resume path. Failed and all-exhausted chains cannot resume a failed attempt; start a new self-contained `subagent` invocation, which begins again at target one. A later native continuation never triggers automatic fallback.

### Ask the parent

Inherited instructions are not rewritten to match child tools. Flat and native-resumed Pi children receive `ask_question`, not the parent's `ask_user_question`, even when the profile has no ordinary tools. Autonomous chain attempts have neither tool so they cannot emit an intermediate question instead of a single final result. In supported children, calling it atomically publishes a correlated question and keeps the tool pending, so no follow-up model request can occur while the answer is missing. The parent replies through `subagent_message`; the protected child input handler consumes that private answer without queueing a second user turn, returns it as the tool result, and the same agent run continues.

### Recover an unresponsive child

An unconfirmed live message is ambiguous: the child may already have accepted it. The extension never kills the pane or replays the message automatically.

For an ordinary local child, inspect its pane and session first. Closing a pane alone does not prove process exit. Never use viewer loss as evidence that an SSH worker stopped or that a workspace is idle. To recover explicitly, find the target child pane with `tmux list-panes -a -F '#{pane_id} #{pane_title} #{pane_current_command}'` (add `-L pi-subagents` for detached children), then terminate only that child process or pane (for example, `tmux kill-pane -t %42`). Do not terminate the parent Pi pane. The watcher reports the interruption and removes the stale running entry. Pi preserves its registered session for explicit same-name recovery; review it before replaying work. AGY advertises same-name recovery only when a valid earlier conversation snapshot is still replayable, so an interrupted initial AGY run is not resumable. Finished Claude sessions remain non-resumable.

## Security model

Profiles are parsed as YAML and validated before use. Unknown keys, conflicting aliases, invalid enum values, pseudo-booleans, malformed list values, and malformed YAML exclude the definition with a file-and-field diagnostic. Legacy profile `tools` is rejected with guidance to split Pi built-ins into `builtin-tools` and custom capabilities into package `extensions`.

Every new named Pi child launches with global extension discovery and initial built-ins disabled. Missing or empty `builtin-tools` grants no Pi built-ins. The accepted names are `read`, `write`, `edit`, `bash`, `powershell`, `grep`, `find`, `ls`, and `codemode`; `ask_question` remains available through the package's protected runtime control. `codemode` and `mcp-servers` require Pi 1.0 or newer and are supported only by flat Pi profiles.

`extensions` is an optional YAML array of package mappings. Each `package` must exactly match a source configured in Pi settings. Omit `paths` to select every enabled extension resource from that package in Pi's resolved order, or provide a non-empty array of exact package-relative resource paths. Absolute paths, `.` or `..` segments, duplicate packages or selectors, disabled resources, root escapes, missing files, and empty selections invalidate the profile. Package order and explicit selector order are preserved; canonical duplicate files keep their first occurrence.

Package, MCP, and skill lookup is read-only and never installs or updates packages, connects, accesses the network, reads credentials, or writes settings. Registry entries win first. Otherwise global profiles use global package settings only. Profiles from the nearest trusted project prefer matching project package sources and may fall back to global sources. Untrusted project profiles and package settings are ignored. Resolution failures exclude the profile from listing and spawning before pane creation.

A declared extension is a grant to execute the complete trusted extension with the user's permissions. It is not a per-tool sandbox. The extension may register tools, hooks, commands, or providers and may change active tools dynamically. It may override built-in names; when custom tool names collide, the first declared extension wins.

Child extension order is protected runtime control first, optional spawning control second, required built-in codemode/tool-search support, protected filtered MCP control when granted, selected profile extensions in resolved order, and tool-free capability activation last. This keeps framework and selected ambient MCP names protected while preserving Pi-native exposure and activating selected built-ins and trusted extension tools before model requests. Nested spawning is granted only by a non-empty `subagent_agents` field, and `PI_SUBAGENT_ALLOWED` pins the child to those effective names. Listing spawning controls under `builtin-tools` is invalid.

Project profiles require `ctx.isProjectTrusted()`. Ordinary local append lookup checks trust in the child's working directory. Alternate catalogs and portable launches instead use the trusted source project or launching Pi's global default. `builtin-tools` and `extensions` are Pi-only for `cli: claude` and make such a profile invalid, even when explicitly empty. For `cli: agy`, `builtin-tools` is the strict native-tool allowlist; Pi extensions and lifecycle fields are unsupported and explicitly rejected.

For `model-chain`, all flat target and lifecycle fields are rejected at the top level. The profile body, identity, cwd, and read built-ins are shared. Each target owns only its documented harness fields, and Pi extension selectors use the same exact read-only package resolution as flat profiles. Exhaustion matching accepts durable quota, usage-limit, subscription, billing, budget, and depleted-credit wording plus bare terminal 429 and `resource_exhausted` separator/case variants. Bare 429 and resource exhaustion may represent temporary throttling; choosing fallback on those signals intentionally accepts that ambiguity. Attempt provenance stores only target index/count, harness, model, elapsed time, outcome, and a fixed bounded reason—never task text or raw provider payloads.

## Runtime names

When `name` is omitted, the profile name is used and collisions receive deterministic suffixes such as `inspector-2`. A caller-supplied name is trimmed and rejected if it is empty, already running, reserved by another launch, or present in the parent session registry.

## Role folders

A runtime `cwd` can start a child in a role-specific folder with its own context files and Pi configuration:

```typescript
subagent({ agent: "implementer", cwd: "agents/sre", task: "Review the deployment pipeline" });
```

A profile can also define a default `cwd`. See [Agent definitions](docs/agent-definitions.md#supported-fields) for relative-path semantics.

## Status configuration

Copy `config.json.example` to `config.json` beside the extension to configure status behavior. `config.json` is intentionally not distributed as mutable package state.

```json
{
  "status": { "enabled": true }
}
```

Add an optional top-level `maxConcurrent` positive integer to cap this parent's running and launching children:

```json
{
  "status": { "enabled": true },
  "maxConcurrent": 4
}
```

When the cap is reached, a spawn or resume fails with an error before any pane is created; nothing is queued. Steering a running child is never capped. When `maxConcurrent` is unset there is no limit. Children left running by an earlier parent process are not counted.

## Development and verification

Install the locked development dependencies after reviewing the dependency change:

```bash
npm ci
```

Safe unit, non-model MCP lifecycle, and package checks:

```bash
npm test
node --test --test-concurrency=1 test/integration/mcp-capability.test.ts
node --test test/integration/pi-control.test.ts
node --test test/integration/human-control.test.ts  # tmux, Python 3 PTY, offline Pi CLI
node --test test/workspace.test.ts  # disposable Git projects and XDG roots
node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts test/inference.test.ts  # simulated transport, Python 3, no SSH access
PI_OFFLINE=1 node test/integration/inference-auth.ts  # isolated synthetic SDK auth, use a clean environment
npm pack --dry-run --json
git diff --check
```

The package dry run should contain runtime files, `skills/subagent-profiles/SKILL.md`, this README, `LICENSE`, `config.json.example`, `destinations.json.example`, and `docs/agent-definitions.md`. Verify the extension entry, SSH helpers, guest adapters and `workspace.py`, not just the file count. It should not contain `spec/`, `wiki/`, tests, or repository instructions.

The tmux surface test does not invoke a model. Run it in a controlled tmux session; an active Pi TUI can compete with its pane-focus assertions. The detached-server cases also run without a tmux client, where the split-pane cases are skipped.

```bash
node --test test/integration/tmux-surface.test.ts
env -u TMUX -u TMUX_PANE node --test test/integration/tmux-surface.test.ts
```

The lifecycle suite invokes configured models and may consume time and money. Run it only with explicit approval:

```bash
node --test --test-concurrency=1 test/integration/subagent-lifecycle.test.ts
```

The [SSH bootstrap](docs/agent-definitions.md#ssh-bootstrap-and-control)
proof is separate from the test glob. Only with explicit approval, configure
`a6-fixture` as a disposable Linux SSH account with a fresh home, default
cache, no bridge, no PowerShell and no credentials for inference. Run
`APPROVED_A6_SSH=a6-fixture node test/integration/ssh-bootstrap.ts` in a
clean environment. It writes and reclaims test cache versions and loads
explicit controls in offline Pi RPC. Dispose of the fixture afterward. Never
point this test at an existing work account.

The separate `test/integration/ssh-lifecycle.ts` proof also requires explicit
approval. Use an isolated, network-disabled disposable Linux container with
a fresh `node` account and the same prerequisites, plus a pinned stdio-only
SSH alias `a7-fixture`. Run `test/integration/fixtures/ssh-provider.mjs` as
that account with `APPROVED_A7_PROVIDER=synthetic` to create test settings
and a synthetic loopback endpoint. Then run
`APPROVED_A7_SSH=a7-fixture A7_CONFIG=/tmp/<private-dir>/config node test/integration/ssh-lifecycle.ts`.
The test interrupts its SSH connections, expires a child and resumes its
session. Check the target's `~/a7-calls` for exactly one initial turn, two
question/answer pairs, one expired question and one continuation. Dispose
of the entire fixture including test login keys after verification.

For the combined direct and relay proof, also set
`APPROVED_A8_PROVIDER=synthetic` **when starting the target fixture** and
`APPROVED_A8_SSH=a7-fixture` on the same local lifecycle command. The
extension provider runs only in the disposable RPC parent. Check for one
additional `invalid` and one `exhausted` target call, no other target calls
and no synthetic parent credentials in the target session or cache. This
test also cancels a child, disconnects during inference and replaces the
parent. Apply the same approval, login isolation and disposal rules.

For role tests, use that isolated combined fixture. Place the fixture
`mcp-marker-server.mjs` in `/home/node` and run `ssh-roles.mjs` there with
`APPROVED_ROLES=synthetic`. Set the same variable on the combined lifecycle
command to exercise search, rendered fetch, Codemode, filtered MCP and
chain selection. Check `~/roles-calls` and `~/roles-mcp` for only selected
calls. For the separate tree run, provision the working-tree package
(including `config.json.example`) under
`~/.pi/agent/npm/node_modules/pi-interactive-subagents`. Start `ssh-tree.mjs`
with `APPROVED_TREE=synthetic`, make its `~/agy` executable on the fixture
PATH and create a disposable witness session on `tmux -L unrelated`.
Set `APPROVED_TREE=synthetic` instead of `APPROVED_ROLES` on the lifecycle
command. The test checks target PIDs, outage recovery, expiry and relay
separation. Both runs use synthetic providers and services, not live AGY,
web, MCP or model accounts. Dispose of the entire fixture.

The manual guest proofs are outside the test glob. In a source checkout
follow `test/integration/gondolin/README.md` with separate approval for
downloads, native execution, public requests and disposal. Use pristine
inputs for each proof. The integrated non-model configuration tested here
was Darwin arm64, Node 26.15.1, Pi 1.1.0, tmux 3.8a, with Linux arm64
Node 24.23.0, Pi 1.1.0 and tmux 3.3a for SSH. These are tested combinations,
not promises about other SDK versions, live accounts or remote VM support.

## Upstream tracking

Keep upstream integration explicit and reviewable:

1. Add or fetch the upstream remote without changing the publishing remote.
2. Compare the desired upstream tag or commit.
3. Cherry-pick or port focused changes onto this fork.
4. Run unit, package, and tmux-only checks.
5. Run model-consuming lifecycle checks only when approved.
6. Record conflicts and intentionally deferred upstream behavior.

## Acknowledgements

Continues the work of [Amos Blomqvist's pi-interactive-subagents](https://github.com/amosblomqvist/pi-interactive-subagents).

## License

MIT
