# Agent definitions

This extension ships no agent profiles. Create each available subagent as a Markdown file in a user or trusted project directory. Codemode and MCP profile grants require Pi 1.0 or newer.

## Locations, trust, and precedence

| Scope | Location | Availability |
| --- | --- | --- |
| Global | `$PI_CODING_AGENT_DIR/agents/*.md`, or `~/.pi/agent/agents/*.md` when the variable is unset | Always considered |
| Project | The nearest `.pi/agents/*.md` found while walking from the active Pi context's working directory toward the filesystem root | Considered only when `ctx.isProjectTrusted()` is true |

Definitions are keyed by their effective `name`, not by filename. A project definition overrides a global definition with the same effective name. If that project definition is invalid, the global definition is not used as a fallback. This prevents a malformed restrictive override from silently exposing a more permissive profile.

`PI_SUBAGENT_ALLOWED` applies after discovery. A nested subagent sees only the valid definitions its parent granted through `subagent_agents`.

## Alternate catalogs and destination preflight

`subagents_list({ profileFrom: "/absolute/project" })` and
`subagent({ agent: "scan.v2", profileFrom: "/absolute/project", cwd: "/work", task: "Inspect" })`
use the same catalog. Supply a canonical Pi-trusted project root with its own
`.pi/agents`, not a profile file, symlink or agents directory. Only flat Pi
profiles are eligible through this selector, except for the single-target
SSH and sandbox rules below. Global fallback, hidden
roles and invalid override blocking work as in ordinary discovery. Dots in a
name have no routing meaning. The selected project supplies registry, ambient
grant and default append lookup; the child cwd does not select a role.
Without the selector, ordinary local discovery and append behavior remain.

A delegating flat Pi profile may additionally declare:

```yaml
subagent_agents: [scan.v2]
subagent_profile_sources: [/absolute/project]
subagent_hosts: [lab]
```

The two additional lists are independent, exact and empty by default. They
never replace the name allowlist. A nested call defaults to the pinned catalog
even after a cwd override. Switching to another project or requesting a host
requires that power through the delegation chain. A saved legacy allowlist
grants neither. Invalid sources and missing or malformed target grants exclude
the granting profile. New scoped sessions recheck the granting roles, trust
and destination selections at nested use and replay; changed grants require a
fresh spawn. An active-only trust decision cannot authorize a different cwd.

**SSH execution is opt-in.** Only `subagent` with a configured SSH `host`
can start a remote child. Listing stays local. Unsupported hosts and
`workspace` requests without a sandbox host fail without a local launch. Preflight reads only the user-owned,
non-group/world-writable
`$XDG_CONFIG_HOME/dgjalic/pi-interactive-subagents/destinations.json`
(default `~/.config/dgjalic/pi-interactive-subagents/destinations.json`;
relative XDG settings are ignored), separate from legacy status config:

```json
{
  "lab": { "type": "ssh", "connection": "lab-login", "inheritSkills": ["review"], "support": { "review": ["shared"] } },
  "guest": { "type": "sandbox", "image": "development", "inheritSkills": "none" }
}
```

The [shipped example](../destinations.json.example) starts without skill
inheritance and restricts guest web access to one example hostname. The
example above instead assumes the global `review` skill and its sibling
`shared` directory exist. Aliases start with an ASCII letter or digit and
may then also contain dots, underscores or hyphens. One malformed destination
invalidates the file. Only configured aliases resolve. OpenSSH must already
know and trust the login. No SSH discovery or dependency installation. Portable preflight accepts standalone and
lineage-only Pi roles, not fork. It rejects unmapped mandatory capabilities and reports omitted
optional MCP. It captures the launching source's default append text before
the role, honors opt-out, and never reads the destination's default.

`inheritSkills` selects enabled global skills: `"none"` (default), an exact
name list, or `"all"`. Profile `inherit-skills: false` disables inheritance,
not explicitly selected skills. Portable preflight requires named
`<name>/SKILL.md` roots and unambiguous resolution. It inventories real
files, executable flags and content fingerprints under those roots. Declare
required sibling support directories per skill in `support`; prose is not
a grant. Missing declared dependencies, internal links, hidden files,
credential filenames and nested skills are refused. Only approve dedicated
skill trees containing no sensitive material. A skill grants no tools.

### Local Gondolin sandbox

The `guest` alias above selects a **local** Apple Silicon Linux guest. A
persistent main session can launch flat Pi roles. A chain profile must have
exactly one non-fork Pi target. Its model is disclosed and must be usable;
no model override, AGY execution or provider fallback. Pi, model access
and control remain on the host. Use a configured, unambiguous host Pi SDK
model. The positive list is `read`, `write`, `edit`, `grep`, `find`, `ls`,
`bash` (as granted), protected controls and explicitly trusted integrations
below. No ambient extensions, MCP or PowerShell.

A role with `subagent_agents` can list, launch, message and resume its own
permitted children. Omit `host` and `workspace` inside the tree: both are
fixed, even with `subagent_hosts`. Catalog switches still require explicit
source grants. Each child has its own tool grant, name registry and concurrency
limit, not its parent's tools. The main controller retains the VM lease until
every branch ends, even if a coordinator exits first. Changed roles, approvals,
skills or destinations require a new launch rather than replaying stale grants.

The root's verified skill files are the ceiling for this tree. Descendant
file/search tools accept paths inside `/workspace` and their own matching
skill and support roots only (no `..` or escaping links). A child needing
other files, or requesting Bash without the entire skill view, cannot start.
Bash can see and modify the shared guest, including other processes and
temporary files. Do not mix mutually untrusted projects or secrets in a tree.

The operator must separately provide these **trusted** sandbox prerequisites.
There is no installer or fallback. Verified with Node 26, Pi 1.1.0, Darwin
arm64 and the workspace prerequisites in the README. Under the same config
root as `destinations.json`, provide `gondolin/development/` (`development`
is the `image` alias, not a path). Use a canonical, owner-only directory
(mode 0700) outside projects and workspace storage with safe ancestors:

- `node_modules/`: a dedicated official npm install of
  `@earendil-works/gondolin@0.15.0` with native and krun Darwin arm64
  packages at 0.15.0, `cbor2@2.4.2` and `@cto.af/wtf8@1.0.1`. The adapter
  verifies the exact tested package contents before loading any SDK code.
- `image/`: the official Alpine base 0.5.0 aarch64 image, build
  `54dcf475-f250-58af-9aec-79b62dab0ad1`, with original manifest and assets.
- `dev.ext4`: a clean development disk from that base, with Bash, Node,
  ripgrep, Chromium, fonts and `/opt/playwright-core`. Pin the verified disk
  SHA-256 (hex digest alone) in `dev.sha256`. Protect the whole directory
  like executable code. See `test/integration/gondolin/README.md` in the
  source checkout for the isolated build and proof. Never use a disk that
  has already run untrusted work. Each VM boots a disposable copy.

Only `/workspace` persists. `/skills/<name>/SKILL.md` and approved support
files are read-only. A role needs a granted reader to use them. Keep links in guest-local paths, not in the private
store, which supports regular files and directories. Supply inputs through
`subagent_workspace` while stopped or between tools; retry conflicts after
checking current versions. Live parent access drains and pauses guest VFS
operations. The guest holds exclusive leases through verified shutdown,
including any background writers. Ambiguous shutdown can leave a workspace
locked. Do not remove it or retry automatically. Closing the parent revokes
guest access, even if a Pi pane survives. Explicit continuation reuses the
private files, not a fresh snapshot.

The guest uses synthetic DNS and mediated public HTTP(S), including web
upgrades. Optional `allowedHosts` on a sandbox destination restricts the
hostnames (e.g. `["example.com"]`). No private address exception, general
TCP forwarding or host loopback access. Guest loopback is separate. This
is not data loss prevention: treat all guest-readable inputs as disclosable.

#### Trusted sandbox integrations

Default: none. A profile selection alone is never permission. Only approve
reviewed, operator-controlled code and services. Add `integrations` to a
sandbox alias in the user-owned `destinations.json`, for example (replace
the illustrative pins with verified identities):

```json
{
  "extensions": [{ "path": "/opt/operator/web/main.ts", "sha256": "<64 lowercase hex digits>" }],
  "mcp": [{ "name": "docs", "scope": "global", "source": "/opt/operator/agent/mcp.json", "digest": "<64 lowercase hex digits>" }],
  "support": ["codemode", "tool-search"]
}
```

All three fields are optional. The profile must independently select each
package entry and MCP server. Use canonical, user-owned standalone files
outside projects and workspace storage, with safe permissions and ancestors.
Pin the extension entry's SHA-256. For MCP use the exact non-secret
`mcpServerReferences` entry from `discoverAgentDefinitions` in
`pi-extension/subagents/agents.ts` after reviewing the effective configuration.
The digest covers the normalized entry, not the entire JSON file. Only global
and global-registry scopes are eligible. No project substitution. Changed
identity, missing mandatory grants and unapproved extensions fail closed.
An optional server without approval or required support is omitted visibly.
Enable SDK support explicitly for selected MCP exposures (codemode or deferred)
or profile `builtin-tools: [codemode]`. No codemode model helpers.

Approval trusts an entire integration, its dependencies, hooks and later
registrations as **host code**, not just individual tools. Entry hashes do
not verify dependencies. Never approve a desktop or unrestricted host tool
to get web access. To retain rendered Markdown (for example Firecrawl), select
and authorize your reviewed search/fetch integration. Its network reach,
private-address filtering and data handling are independent of Gondolin;
the local proof uses stand-ins, not live service isolation. Large returned
text blocks can be paged with `integration_result` using the returned ID
and offset (last eight blocks in this run). No host path in output is
opened. Integrations that return only a host file path must supply content
through their own authorized interface instead.

### SSH bootstrap and control

For example, `subagent({agent: "reader", host: "lab", task: "Inspect this project", cwd: "/srv/project"})`
runs in the target directory (default: login home; relative paths resolve
there). The source role does not change. Use only a **trusted account**:
SSH is not a sandbox. The target receives the task, role, selected skills
and resolved append text. You can use the same profile for local and SSH
work, for example:

```js
subagent({agent: "twin", host: "lab", cwd: "/srv/project",
  task: "Delegate implementation to worker and ask flash-reviewer to review it."})
```

**Direct selection.** The launching Pi authorizes the initial declaration,
including trusted overrides and `profileFrom`. A chain needs exactly one
non-fork Pi target and no runtime model override. The acknowledgment names
the chosen model. Its effort, extension selectors and prompt/session settings
apply; there is no direct AGY or chain fallback over SSH. Ordinary listing
still checks local installations, so a role missing locally configured tools
can be absent from the list yet usable by its exact name on the server.

**Server setup.** Install and enable the exact declared npm or Git packages
and selected entry points there. Configure MCP in the target agent directory
or its agents registry. For example, with the default agent directory:

```text
~/.pi/agent/settings.json               # packages, including the spawner if needed
~/.pi/agent/mcp.json                    # target account servers
~/.pi/agent/agents -> ~/dotfiles/agents # a directory symlink is fine
~/dotfiles/agents/worker.md
~/dotfiles/agents/flash-reviewer.md
~/dotfiles/agents/.pi/settings.json     # optional registry packages
~/dotfiles/agents/.pi/mcp.json          # registry servers take precedence
```

Only logical package sources, relative entry selectors, server names and
requiredness, built-ins and delegated names are sent as capability grants.
Do not put credentials in selectors or prompts. Local executable paths do
not travel. The target resolves explicit resources without loading ambient
extensions or MCP, or taking settings from the requested cwd. Codemode,
tool search and filtered MCP use the target Pi runtime and accounts.
Declared extensions are trusted executable code, not tool sandboxes. A
provider or hook need not register a tool. For a failed readiness check,
check the selected provider, package entry, MCP login and service from the
noninteractive account. Required tools must register before task delivery;
unavailable optional servers are omitted with a warning. A GUI role still
needs its own usable service. Failures do not disable unrelated roles.

**Delegation.** Only a nonempty `subagent_agents` requires this version of
the spawning extension enabled as a package on the target. Use Bash with job
control in tmux and Linux `/proc` for ownership checks. Keep each run's
private tmux server for that run alone. On the server, ask the parent to
launch a permitted child by name, without `host`, `workspace` or
`profileFrom`. Descendants use the server's global agent catalog and
registry, their own profile grants, per-parent names and concurrency caps,
and only target accounts. Nested chains retain normal order and
exhaustion-only fallback. Provision a working AGY login on the target:
missing login is a failure, not exhaustion. Observe, answer and steer
nested work through the remote parent, not by using its children's names
on the launching machine.

**Account and cost:** target access wins. Only the directly managed Pi can relay. Only when target Pi knows the
selected model and reports absent access can the child use the parent's
provider and incur charges there. Missing models, unresolved stored keys,
ambiguous status, bad credentials, quota, throttling and outages never
cause a switch. There is no account override. Use an exact
`provider/model-id`. An explicit spawn model takes precedence over the role;
a short ID must resolve uniquely on the parent for relay. With neither,
target selection stays native; only a match to the parent's current model
at authorization can relay. Launch can report `pending`; check
`/subagent-control` list/read or the result for `direct` or `relay`.

The same SSH channel carries bounded inference polls. Child prompts, tools
and tool results can pass through the parent's provider runtime, not its
conversation. No upstream keys or OAuth state move. The parent chooses its
own endpoint and request options. Only the child executes completed tool
calls. Requests and finals are limited to 8 MiB including framing; live text
previews are capped at 65536 characters and may skip intermediate updates.
A link outage can delay cancellation. While endpoints survive, the parent
retains a final in memory until receipt or grace expiry. Process loss can
interrupt a generation, not authorize replay. Pi owns retry and settlement;
use explicit continuation after interruption.

Preparation rechecks the caller, role, target and saved grants before using
`connection` as an OpenSSH alias. It needs a trusted, noninteractive Linux
account with an already verified host key, a quiet login shell, Node 22.19+
(on the Pi-supported baseline), Pi 1.x, tmux 3.3+ and util-linux `flock` on
`PATH`. Built-in `bash`, `powershell`, `grep` and `find` require `bash`,
`pwsh`, `rg` and `fd` respectively. No tools are installed. SSH uses batch
mode without agent, X11 or port forwarding. No new network service is needed.

The private target cache is
`$XDG_CACHE_HOME/dgjalic/pi-interactive-subagents/ssh-v1` (default base
`~/.cache`). Use a private, canonical filesystem with Linux directory locks.
Only the loader and metadata are needed on a hit. Misses request file bytes
by digest from the approved snapshot, not by opening target-specified paths
on the parent. Runtime and selected skill trees publish independently by
atomic rename. Explicit control and skill arguments disable ambient discovery.
Task, role, append text and credentials are not cache inputs. Inspect damaged
or redirected cache trees before recovery; validation fails closed.

The staging handle holds shared locks until release. A target consumer must
take both shared directory locks before release and keep them throughout its
lifetime, including reconnects. A later successful preparation reclaims only
verified obsolete trees whose exclusive locks can be acquired.

The target runs interactive Pi under its own tmux server. A local split or
detached pane attaches via a separate SSH terminal. Closing the viewer
does not stop Pi. Use the same `/subagent-control` requests to list, read,
steer and answer. RPC status never gives a target session path. The
control link reconnects independently without resending input. Set
`graceSeconds` on an SSH destination to an integer from 5 through 86400
(default 1800). On expiry the owner closes launch admission and stops
Pi and its enrolled jobs, including detached children, grandchildren and
chain attempts. Work already started can cost money until then. Descendant
jobs do not receive independent grace periods. The owner keeps the session under
`$XDG_DATA_HOME/dgjalic/pi-interactive-subagents/ssh-v1` (default base
`~/.local/share`), separate from the cache.

Restart does not search for workers. In the **same parent session**, use
`subagent_message` with the original name. This rechecks the saved role,
source, destination, endpoint, target entries, MCP references and session.
Changes to the selected grants require a fresh launch. Earlier sessions
that omitted optional servers do not gain them on resume. The old task
and delegation tree are not replayed. A live child receives the new
message; a proven stopped one resumes with only that message. Unknown
liveness, changed grants or lost identity are not permission to start a
second writer. Do not retry unconfirmed input automatically.

## Subagent capability registries

A registry holds MCP servers, Pi packages, and skills that only subagent profiles use. The parent Pi session never reads it. Each registry sits beside a profile directory and uses Pi's ordinary project layout:

| Registry | Location | Availability |
| --- | --- | --- |
| Global | `<global agents dir>/.pi/`, for example `~/.pi/agent/agents/.pi/` | Always trusted |
| Project | `<project>/.pi/agents/.pi/` | Read only when the active project is trusted, the same rule as project profiles |

Inside a registry, `settings.json` lists packages (with Pi's per-package resource filters), `mcp.json` lists MCP servers, and `skills/` holds skill directories. Skills provided by registry packages are also available. Manage a registry with stock Pi commands run from the agents directory, which Pi treats as a project:

```bash
cd ~/.pi/agent/agents
pi install -l npm:@example/pi-web-tools      # registry package
pi config --local                            # enable or disable registry package resources
pi mcp add -l project-docs -- npx -y @example/docs-mcp   # registry MCP server
pi mcp login project-docs                    # OAuth sign-in for a registry HTTP server
mkdir -p .pi/skills/review                   # registry skill: .pi/skills/review/SKILL.md
pi update                                    # update registry and global packages
```

Pi asks you to trust a directory before these commands use its `.pi/` files, so start `pi` once in the agents directory and trust it (`pi install -l` and `pi config --local` also accept `--approve` for one command). Trusting it only affects Pi sessions started inside that directory. OAuth credentials from `pi mcp login` are stored in the agent directory's shared `mcp-auth.json`, keyed by server name and URL, where the child's filtered MCP controller finds them. As in any project `mcp.json`, `auth: { provider }` entries are not allowed in a registry.

### Lookup order

Registry entries are matched by exact package source, MCP server name, or skill name:

1. A trusted project profile consults its project registry, then the global registry.
2. A global profile consults only the global registry.
3. When no registry contains the entry, the existing ambient rules below apply unchanged.

The first source that contains the entry wins and is used as-is, so a registry entry replaces an ambient entry with the same source or name. Profiles that select nothing from a registry behave exactly as before. Lookup depends on the profile's location and the active trusted project, never on a runtime `cwd` passed to `subagent`.

Resolution is read-only. It never installs, updates, connects, accesses the network, expands configuration expressions, reads credentials, or writes settings. A missing registry is empty. A malformed registry `settings.json` or `mcp.json`, an invalid registry package entry, or a disabled registry MCP server marked `required: true` excludes only the profiles that consult that registry for the affected field, with a file-and-field diagnostic. A disabled registry MCP server selected as optional (the default) is left out of the grant instead; see [Optional and required MCP servers](#optional-and-required-mcp-servers). Disabled registry entries never fall through to ambient entries.

## File format

Every file must begin with YAML frontmatter delimited by opening and closing `---` lines. Pi's YAML parser reads the metadata. The Markdown body supplies the profile identity or system prompt and must not be empty.

```markdown
---
name: code-review
description: Reviews a change without editing it
model: openrouter/example-model
builtin-tools: [read, grep, find, ls]
extensions:
  - package: npm:@example/pi-review-tools
    paths: [index.ts]
skills: [review]
inherit-skills: false
thinking: medium
---

Review the requested change. Report findings with exact file references.
```

This Pi profile omits `auto-exit`, `system-prompt`, and `session-mode`, so it uses the [Pi defaults](#pi-defaults-for-omitted-fields): it auto-exits, appends its body to Pi's system prompt, and links its session to the parent. Its child can discover only the `review` skill.

Malformed YAML, unknown keys, invalid values, and invalid field types exclude the complete definition. Diagnostics identify the file and field. Other valid project files remain available. When an invalid project definition prevents the effective name from being determined safely, global definitions are suppressed rather than risking fallback to a less restricted profile.

## Supported fields

| Field | Accepted value | Default and behavior |
| --- | --- | --- |
| `name` | String without commas, path separators, or control characters, and not `.` or `..` | Trimmed. When omitted, the trimmed filename without `.md` is used. The declared name may differ from the filename. |
| `description` | Non-empty string | Optional text shown by `subagents_list`. |
| `model` | Non-empty string | Optional child model for a flat profile. Forbidden with `model-chain`. Pi uses its configured default when omitted; AGY uses its own default. |
| `builtin-tools` | Comma-delimited string or YAML string array. Pi accepts `read`, `write`, `edit`, `bash`, `powershell`, `grep`, `find`, `ls`, or `codemode`; AGY accepts only `read`, `grep`, `find`, or `ls`. | Empty list. Flat and native-resumed Pi children still receive `ask_question`; chain attempts omit it to preserve one final delivery. `codemode` is flat-Pi-only. AGY receives no native tools. See [Tool isolation](#tool-isolation). |
| `mcp-servers` | Comma-delimited string, or YAML array of exact configured Pi MCP server names and `{ name, required }` mappings | Empty list. Flat Pi profiles only. Servers are optional unless marked `required: true`; an optional server that is not configured or is disabled is skipped. Grants complete servers with native exposure/resources; wildcards and per-tool selection are unsupported. See [Codemode and MCP server selection](#codemode-and-mcp-server-selection). |
| `extensions` | YAML array of mappings containing exactly `package` and optional `paths` | Empty list. Selects installed, enabled extension resources from exact configured Pi package sources. See [Package extension selection](#package-extension-selection). |
| `skill` | Comma-delimited string or YAML string array | Alias of `skills`. |
| `skills` | Comma-delimited string or YAML string array of skill names | Empty list. Flat Pi profiles pass each resolved skill file with `--skill`, so the child can discover it; nothing is invoked at startup. Do not use together with `skill`. See [Skills](#skills). |
| `inherit-skills` | YAML boolean | `true`. Flat Pi profiles only. `false` launches the child with `--no-skills`, so only the listed skills load. Invalid on `cli: claude`, `cli: agy`, and `model-chain` profiles, even when `true`. |
| `thinking` | `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, or `max` | Optional. Applied with a profile model. |
| `subagent_agents` | Comma-delimited string or YAML string array | Empty list. A non-empty list grants nested spawning and restricts targets to these effective names. |
| `subagent_profile_sources` | YAML string array | Empty list. Additional trusted project roots for a delegating Pi role. |
| `subagent_hosts` | YAML string array | Empty list. Additional configured aliases for a delegating Pi role. |
| `auto-exit` | YAML boolean | `true` for Pi when omitted. When true, the child shuts down and reports its final response only after Pi settles automatic retries, recovery, and queued continuation. Set `false` for a hands-on child that stays in its pane until the user exits it. |
| `interactive` | YAML boolean | Inverse of the resolved `auto-exit` (so `false` for a Pi profile that omits both). Controls whether stall and recovery transitions wake the parent; the widget still updates. |
| `background` | YAML boolean | `false`. When true, a new spawn runs in its own detached session on the private tmux server (`tmux -L pi-subagents`) even inside tmux, so the parent window is not split. Messaging, results, and resume are unchanged. It applies only to spawning: a later resume inside tmux opens a split pane. Without a tmux client every child is detached regardless of this field. Valid for every harness and at the top level of `model-chain` profiles. See [Headless and background mode](../README.md#headless-and-background-mode). |
| `disable-default-append-system` | YAML boolean | `false`. Set `true` to append just the body instead of also inheriting `APPEND_SYSTEM.md`. Only on flat Pi profiles and individual `cli: pi` chain targets. No effect in `replace` or `task` mode. |
| `system-prompt` | `append`, `replace`, or `task` | `append` for Pi when omitted. `append` and `replace` pass the body through the corresponding Pi system-prompt flag; `task` places it in the child's first message ahead of the task. See [Body routing](#body-routing). |
| `session-mode` | `standalone`, `lineage-only`, or `fork` | `lineage-only` for Pi when omitted. See [Session modes](#session-modes). |
| `cwd` | Non-empty string | Locally, relative profile values resolve from the global Pi agent directory; a runtime override resolves from the active context cwd. Portable paths must be normalized without `..`: relative to `/workspace` in a sandbox, absolute or relative to login home on SSH. |
| `cli` | `pi`, `claude`, or `agy` | `pi`. See [Antigravity CLI](#antigravity-cli) and [Claude CLI limitations](#claude-cli-limitations). |
| `disable-model-invocation` | YAML boolean | `false`. When true, hides the profile from `subagents_list`; an exact permitted name remains directly spawnable. |
| `model-chain` | YAML array of at least two target mappings | Optional ordered AGY/Pi fallback targets. When present, all flat target/lifecycle fields are forbidden. See [Model chains](#model-chains). |

## Pi defaults for omitted fields

For the Pi harness (flat profiles with `cli` omitted or `pi`, and `cli: pi` model-chain targets), an omitted field resolves to:

| Field | Pi default |
| --- | --- |
| `auto-exit` | `true` |
| `system-prompt` | `append` |
| `disable-default-append-system` | `false` |
| `session-mode` | `lineage-only` |

Explicit values are honored unchanged. `interactive` keeps following the resolved `auto-exit` unless it is set explicitly. AGY and Claude launches are unaffected: they do not use these fields, and their sessions stay `standalone`. Resuming an existing child replays its stored snapshot and always auto-exits, so children launched before this change resume as before.

These defaults changed. Earlier releases treated an omitted `auto-exit` as `false` (the child answered and then waited in its pane until the user exited it), an omitted `system-prompt` as "insert the body into the task wrapper", and an omitted `session-mode` as `standalone`. A Pi profile that relied on those omitted values now behaves differently. To keep the old behavior, set the field explicitly:

- `auto-exit: false` for a hands-on child that waits for the user (it is then interactive by default).
- `session-mode: standalone` for a child session without a parent link.
- `system-prompt: task` to place the body in the task wrapper (the old omitted behavior), or `system-prompt: replace` when the body should replace Pi's system prompt.

Only actual YAML booleans are accepted. For example, `auto-exit: true` is valid and `auto-exit: "true"` is not.

`skill` and `skills` are aliases. Supplying both excludes the definition rather than choosing a hidden precedence.

## Skills

For flat Pi profiles, each name in `skills` resolves at discovery to an exact skill file: first from the [registries](#lookup-order), then from the skills Pi would discover ambiently for the profile's settings context (the active trusted project and the global agent directory, including package skills and `.agents/skills`). The child receives one `--skill <path>` per listed skill. That makes the skill discoverable to the child model; the child decides whether to use it. An unknown name excludes the profile with a `skills` diagnostic before pane creation.

`inherit-skills` controls the child's own skill discovery:

- `true` (default): the child keeps Pi's native ambient skill discovery for its cwd, plus the listed skills. A listed skill that is also ambient loads once.
- `false`: the child launches with `--no-skills`, so only the listed skills load. The list may name ambient skills.

With `inherit-skills: true`, Pi keeps an ambient skill when a listed registry skill has the same name but a different file, and reports a name collision. Use `inherit-skills: false` when the registry version must win.

`cli: claude` profiles still accept `skills`, which does not configure Claude Code. AGY and `model-chain` profiles reject `skill`, `skills`, and `inherit-skills`.

Breaking change: `skills` previously sent `/skill:<name>` startup prompts that invoked each skill before the task. That behavior is removed. To have a child follow a skill on every run, say so in the profile body or the task.

List fields accept either form:

```yaml
builtin-tools: read, bash, codemode
mcp-servers: [project-docs, issue-tracker]
skills: [review, test]
subagent_agents:
  - inspector
  - implementer
```

Every array member must be a string and must not contain commas; `mcp-servers` also accepts `{ name, required }` mappings (see [Optional and required MCP servers](#optional-and-required-mcp-servers)). Each `subagent_agents` entry must also satisfy the effective `name` restrictions. Empty strings are removed and duplicate entries are collapsed.

## Model chains

`model-chain` defines one logical read-oriented role with ordered provider/model targets:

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

The exact `flash-reviewer` frontmatter is:

```yaml
name: flash-reviewer
description: Fast read-only review with evidence-backed findings
builtin-tools: [read, grep, find, ls]
model-chain:
  - cli: agy
    model: gemini-3.8-flash
    thinking: high
  - cli: pi
    model: cursor/gemini-3.8-flash
    thinking: high
    extensions:
      - package: git:github.com/GyroZepelix/pi-cursor-provider
        paths: [index.ts]
    session-mode: standalone
    system-prompt: append
  - cli: pi
    model: openai-codex/gpt-5.6-luna
    thinking: high
    session-mode: standalone
    system-prompt: append
```

Retain its existing Markdown body. The package does not edit global profiles or provider configuration.

The top-level `name`, `description`, `builtin-tools`, `cwd`, `background`, Markdown body, and `disable-model-invocation` are shared. Shared built-ins may contain only `read`, `grep`, `find`, and `ls`. Top-level `cli`, `model`, `thinking`, `mcp-servers`, `extensions`, `skill`/`skills`, `inherit-skills`, `subagent_agents`, `session-mode`, `system-prompt`, `disable-default-append-system`, `auto-exit`, and `interactive` are invalid even when empty. Runtime `model` overrides are also rejected; runtime `cwd` overrides remain available.

Every target must contain exactly a supported `cli` and non-empty `model`, with these optional fields:

- `cli: agy`: `thinking` only.
- `cli: pi`: `thinking`, `extensions`, `session-mode`, `system-prompt`, and `disable-default-append-system`.

Claude targets, unknown target keys, nulls, empty values, skills, nesting, lifecycle controls, and mutation/shell built-ins exclude the complete profile with target-indexed diagnostics. Pi target extensions use the exact package resolution rules below. They remain complete trusted extension grants and can register tools, hooks, commands, or providers; the chain's shared built-in restriction is not an extension sandbox.

All targets and statically knowable executable/framework prerequisites are prepared before the first pane. One target runs at a time and auto-exits after its native harness settles. A fallback starts a fresh process and receives only the original task plus the shared role body; partial output, reasoning, tool transcripts, and provider conversation state are not transferred. A fresh `subagent` invocation starts at target one.

Fallback occurs only from validated terminal provider evidence matching durable quota, usage-limit, subscription, billing, budget, or exhausted-credit wording, bare HTTP 429, or case/separator variants of `RESOURCE_EXHAUSTED`. Pi classification uses only the final settled assistant provider error after Pi-owned retries and recovery. AGY classification uses only the structured provider error in a valid terminal `ERROR` envelope. Stderr-only text, malformed JSON, denied actions, unknown/waiting status, non-zero success contradictions, authentication, invalid models, permission failures, cancellation, interruption, and pane loss do not trigger fallback. Bare 429 and resource exhaustion can be temporary throttles; the contract intentionally accepts that ambiguity.

The widget keeps one logical row and shows the active target index/count, harness, and model. The parent receives one final result: a winner plus prior bounded exhaustion provenance, the original unrelated failure, or all bounded exhaustion reasons. Provenance contains only index/count, harness, model, elapsed time, outcome, and a fixed bounded reason—never task text, credentials, stderr, or raw provider payloads.

Before a winner exists, the logical name points to strict package-owned chain state and cannot resume a failed attempt. Success atomically replaces it with the existing native Pi session or AGY snapshot. `subagent_message` then uses only that native winner's normal resume behavior; automatic fallback does not apply to later continuation. Failed and all-exhausted chains are non-resumable, and a new self-contained spawn is required.

## Package extension selection

`extensions` is structured separately because loading an extension grants executable code, not an individual tool name:

```yaml
extensions:
  - package: npm:@example/pi-web-tools
  - package: git:git@github.com:example/pi-search.git
    paths:
      - extensions/web-search.ts
      - extensions/codex-search.ts
```

Each entry must contain exactly one non-empty `package` string and may contain one non-empty `paths` array of non-empty strings. The `package` value is matched exactly against a source in Pi's configured `packages` list, including protocol, version, or ref text. Duplicate package strings and duplicate path selectors are invalid.

When `paths` is omitted, the profile selects all enabled extension resources exposed by that package in Pi's resolved resource order. When present, each selector must be an exact package-relative enabled extension resource. Selectors cannot be absolute or drive-qualified and cannot contain `.` or `..` path segments. Globs, standalone filesystem paths, disabled resources, missing files, and paths that escape the canonical package root are not accepted.

Profile package order and explicit selector order are preserved. If different selections resolve to the same canonical file, only the first occurrence is loaded.

Resolution is read-only. It does not install or update packages, access the network, or write settings. An exact source in a [registry](#lookup-order) wins first and resolves as a Pi project-scope package rooted at that agents directory, with the registry's resource filters. Otherwise a global profile can select only global package settings, and a profile from the nearest trusted project first uses an exact source from that project's settings and may fall back to an exact global source. Untrusted project profiles and package settings are ignored. Invalid settings, an unconfigured or uninstalled package, a resolution error, or a selection with no enabled extension files excludes the profile before pane creation. `subagents_list` reports the profile file and relevant extension field or selector in its diagnostics.

## Codemode and MCP server selection

Flat Pi profiles can grant `codemode` as a built-in and exact ambient MCP server names separately:

```yaml
builtin-tools: [read, grep, codemode]
mcp-servers:
  - project-docs
  - issue-tracker
```

Missing or empty fields grant nothing. Names must be exact valid Pi MCP names; wildcard and per-tool grants are not supported. Declaring `mcp-servers` on Claude, AGY, or `model-chain` profiles is invalid even when the value is empty, including the mapping form. Existing AGY and model-chain restrictions also reject `codemode`.

### Optional and required MCP servers

Every listed server is optional by default. Mark a server that the profile cannot work without with a `{ name, required }` mapping. Plain names and mappings can be mixed in one YAML array:

```yaml
mcp-servers:
  - project-docs                # optional
  - name: issue-tracker
    required: true              # the profile fails without it
  - { name: notes, required: false }
```

A mapping accepts only `name` (a valid server name) and `required` (YAML `true` or `false`, default `false`). Any other key, a missing or invalid `name`, a non-boolean `required`, or an entry that is neither a string nor a mapping makes the profile invalid. Comma-delimited strings still work, and every entry they produce is optional. Repeated entries for the same name with the same required setting collapse into the first one; the same name listed as both required and optional makes the profile invalid.

An optional server is left out of the grant, without a diagnostic, in exactly two cases: no permitted source defines the name, or the first source that defines it has `enabled: false`. A disabled first source still never falls through to a later source. A skipped server grants nothing and does not count toward `codemode` or `tool_search` support. `subagents_list` appends `(optional MCP unavailable: <names>)` to the affected profile line, so the parent agent and the user can see which servers the child will not have. The spawn result, child task, and resume snapshot are unchanged; resume does not re-resolve skipped servers.

A server marked `required: true` that is not configured or is disabled excludes the profile with a diagnostic, and a spawn fails before pane creation. Every other resolution problem stays fatal for optional and required servers alike: invalid server config, a malformed or unreadable source file, a `-`/`_` namespace collision, a registry `auth` provider entry, and invalid names.

Breaking change: before optional servers existed, every missing or disabled selection excluded the profile. Add `required: true` to keep that fail-closed behavior for a server.

An MCP selection grants the complete configured server. Pi's server and per-tool `direct`, `codemode`, `deferred`, and `hidden` exposure remains authoritative, including the standard `list_mcp_resources`, `list_mcp_resource_templates`, and `read_mcp_resource` tools. The runtime loads and activates `codemode` and `tool_search` support automatically when selected exposures require them; profiles do not need to duplicate those implementation details. A standalone `codemode` grant activates only codemode. Codemode executes model-authored JavaScript and can call reachable tools, so it is an explicit authority grant.

Resolution is read-only. A [registry](#lookup-order) `mcp.json` entry wins first. Otherwise resolution considers the global Pi `mcp.json` and, only when the active project is trusted, that project's `.pi/mcp.json`. The trusted project entry replaces a same-named global entry for every profile, including an invalid or disabled replacement; there is no global fallback. A runtime `cwd` override changes the child workspace but cannot select another MCP source or broaden the grant. A malformed consulted source, a missing or disabled entry marked `required: true`, invalid selected config, or selected `-`/`_` namespace collision with any name in the profile's registries or ambient files excludes the profile before pane creation. A missing or disabled optional entry is skipped instead. Resolution does not connect, install, expand environment/command expressions, read credentials, or write settings.

The child still launches with `--no-extensions --no-builtin-tools` and never loads ambient `builtin:mcp`. Its protected filtered controller re-reads only the exact selected entries, verifies their canonical source and semantic SHA-256 digest, reserves those names before profile extensions, and supplies them to Pi's public MCP runtime with ambient loading disabled. Unselected file-configured servers therefore do not connect, register tools/resources, or contribute names, descriptions, instructions, or prompt metadata. Once configuration identity passes, connection, authentication, reconnect, and transient failures use Pi's native MCP diagnostics and lifecycle rather than a package-specific terminal startup failure.

Explicit `extensions` remain complete trusted executable grants. They load after the selected ambient names are reserved, may add differently named MCP servers, and can perform equivalent process or network I/O directly. `mcp-servers` is an ambient file-config filter, not an extension sandbox. Review both the selected server configurations and every declared extension.

New Pi capability snapshots store only each server's ordered name, canonical source path, scope (`global`, `project`, `global-registry`, or `project-registry`), and semantic digest plus the required support-tool names. They do not copy config bodies, literal or resolved environment values, headers, OAuth tokens, provider credentials, or command output. Resume re-reads the exact stored source and refuses changed, missing, disabled, invalid, or source-mismatched entries before pane creation with guidance to spawn fresh. Rotating a credential behind an unchanged configured expression does not alter the digest. Version 1 extension-grant and legacy strict snapshots retain their existing replay paths.

## Body routing

- With `system-prompt: append` (the Pi default), Pi keeps its system prompt. The extension passes the saved default, if any, then the unchanged profile body as separate `--append-system-prompt` files.
- With `system-prompt: replace`, it is passed with `--system-prompt` and replaces Pi's system prompt.
- With `system-prompt: task`, no system-prompt flag is passed. The body is prepended to the child's first user message, ahead of the task: inside the task wrapper in `standalone` and `lineage-only` modes, and before the direct task in `fork` mode. Use it when the role text must survive a provider or extension that rewrites or replaces the system prompt, or when the body is task framing rather than standing identity. The snapshot stores no separate identity; a resumed child keeps the body through its existing conversation.
- In Pi `standalone` and `lineage-only` modes, the task is wrapped with lifecycle instructions and delivered through a private task artifact. In Pi `fork` mode, inherited conversation context supplies the surrounding context and the task is delivered directly.
- For `cli: claude`, the body is passed to Claude Code as an appended system prompt.
- For `cli: agy`, the body is always the generated primary agent's system prompt. `system-prompt` is unsupported.

### Which default is appended?

When preparing an ordinary local Pi append-mode launch, the extension selects **one** file: the trusted `<child-cwd>/.pi/APPEND_SYSTEM.md` if present, otherwise `<child-agent-dir>/APPEND_SYSTEM.md`. It never searches ancestor directories. If neither is available or you set `disable-default-append-system: true`, only the profile body is appended. For ordinary local `replace` and `task`, Pi handles default append discovery itself.

Alternate catalogs and portable append-mode launches use the trusted source
project's `.pi/APPEND_SYSTEM.md`, then the launching agent directory as
fallback. Never rely on the SSH or guest cwd to supply the default. Review
the text before transferring it. Opt-out suppresses the default, not the
role. Portable replay checks current authority even when reusing saved text.

For SSH and Gondolin, a project prompt must be a regular file, not a
symlink. The global fallback may be a single user-owned link, such as a
GNU Stow link into your dotfiles, to a user-owned regular file also named
`APPEND_SYSTEM.md`. Its target and parent directories must be protected
against writes by other users. Chained, dangling and hard-linked targets
are rejected. Keep the global link pointed only at trusted instructions
you are willing to share with the destination. An unsafe prompt stops
launch rather than silently selecting a different default.

The active trust decision applies only when both the working directory and Pi agent directory match. Otherwise the extension checks the child's Pi trust store. Only when no decision exists can `defaultProjectTrust: always` in the child's agent-directory settings grant trust. It never prompts for trust or takes permission from project settings.

Resume (including a winning Pi chain target) reuses the saved append text and body, even if the files change, disappear, or project trust is withdrawn. Snapshots with no saved default, including older ones, continue to append only the body. Spawn a new child to use current instructions and permissions.

Inherited text is not rewritten. Flat and native-resumed Pi children have `ask_question`, not the parent's `ask_user_question`. Autonomous chain attempts have neither tool.

## Session modes

- `lineage-only` (the Pi default when omitted) starts a fresh child session with a `parentSession` link but no copied conversation turns. It costs no extra tokens; Pi uses the link only to list and nest the child under its parent in `/resume`.
- `standalone` starts a fresh child session without a parent-session link. AGY and Claude children are always standalone.
- `fork` creates a linked child session seeded with the caller's conversation before the triggering user turn. The child pays for the copied context on every model request, so use it only when the child truly needs the conversation.

## Tool isolation

Every new named Pi profile launches with `--no-extensions --no-builtin-tools` and no strict `--tools` argument. Missing or empty `builtin-tools` therefore means no Pi built-ins, not Pi's default set. The accepted Pi vocabulary is `read`, `write`, `edit`, `bash`, `powershell`, `grep`, `find`, `ls`, and `codemode`; codemode is flat-Pi-only and requires Pi 1.0 or newer.

AGY profiles use a separate native capability contract. Only `read`, `grep`, `find`, and `ls` are accepted, translated in selected order to `view_file`, `grep_search`, `find_by_name`, and `list_dir`. Missing or empty `builtin-tools` writes an empty native `tools` list. Mutation, shell, PowerShell, permission-request, web, MCP, browser, image, scheduler, and nested-agent tools are not exposed.

The package loads its protected runtime control first, its spawning control second only when nesting is granted, required built-in codemode/tool-search support, the protected filtered MCP control when granted, selected profile extensions in resolved order, and a tool-free capability activation control last. Before the first model request, activation enables selected built-ins, required MCP support, Pi-native direct MCP tools, and tools registered by declared extensions; indirect and hidden MCP tools are not promoted. Later extension tools are activated at subsequent pre-model lifecycle checkpoints. Profile extensions may override built-in tool names, while selected ambient MCP names and protected framework controls retain precedence.

Every flat and native-resumed Pi child still receives `ask_question`. Autonomous chain attempts omit it so they cannot pause for or emit an intermediate parent question. A non-empty `subagent_agents` grants `subagent`, `subagent_message`, and `subagents_list` and restricts them to the declared effective profile names. Listing those spawning controls under `builtin-tools` is invalid; `subagent_agents` is the only nested-spawn grant.

A declared extension runs as trusted arbitrary code with the user's permissions. Selecting it grants its complete behavior, including startup and dynamic tools, hooks, commands, providers, and active-tool changes. This mechanism does not sandbox an extension or filter its individual tools. Review extension packages before granting them.

The legacy profile field `tools` is invalid. Migrate Pi built-in names to `builtin-tools`, move custom capabilities to configured package `extensions`, and use `subagent_agents` only for nested spawning. The retired hardcoded custom-tool mappings and process-global extension registration hook are not supported.

## Nested spawning

Only a non-empty `subagent_agents` field grants the spawning tools. The parent launches the child with `PI_SUBAGENT_ALLOWED` set to the declared names. Discovery and every nested spawn enforce that set, so changing files after launch cannot broaden the child's permitted targets.

```markdown
---
name: coordinator
builtin-tools: [read, edit]
subagent_agents: [inspector, implementer]
auto-exit: true
---

Coordinate the task and delegate only when useful.
```

## Runtime names and resume

The snapshot details below describe local launches. See [SSH recovery](#ssh-bootstrap-and-control)
and [sandbox continuation](#local-gondolin-sandbox) for their separate bindings.
Pi sockets use private, owner-only runtime storage under a short, absolute
`XDG_RUNTIME_DIR` (0700), otherwise `/tmp/pi-sa-<uid>`, with suffix
`dgjalic/pi-interactive-subagents/`. Do not share these directories or
treat socket files as durable sessions.

`name` in a `subagent` tool call is a runtime display and addressing name, separate from the profile's effective name. If omitted, the extension uses the profile name and adds `-2`, `-3`, and so on when needed. An explicit name is never auto-suffixed: it is rejected when already running, reserved by an in-flight launch, or registered in the current parent session.

Each ordinary local Pi launch stores a strict snapshot beside the child session. It contains selected built-ins, ordered canonical profile extension paths, explicit spawning state and targets, non-secret MCP server references and support state, model, thinking level, system prompt state, cwd, and agent directory. Launches that select a registry MCP server, list skills, or set `inherit-skills: false` store version 3 `registry-capabilities`, which adds the exact canonical skill files and `inheritSkills`; ordinary launches without these settings keep version 2 `mcp-capabilities`. Alternate, delegating and scoped nested Pi launches use version 4 `scoped-catalog`, which extends version 3 with local catalog identity and grant fingerprints. `subagent_message` structurally validates this exact state and preflights profile/framework extension files, every stored skill file, and every stored MCP source/digest before creating a resume pane. A missing skill file or changed registry MCP entry refuses the resume with guidance to spawn fresh.

A resume opens a split pane inside tmux, even for a `background: true` profile, and a detached session on the private tmux server without a tmux client. When a child started by an earlier parent process is still running in its tagged pane, `subagent_message` uses the matching live socket (pane input only for legacy runs) rather than starting a second writer; see [Parent exit and restart](../README.md#parent-exit-and-restart).

Unscoped local resume does not reread the profile or package settings. Scoped replay additionally revalidates the catalog and grants. It reconstructs the protected framework controls, preserves profile extension order, and uses the current installed contents at valid stored paths. Missing, malformed, relative, non-canonical, duplicate-canonical, reserved-framework, or nesting-inconsistent state fails closed rather than falling back to broader defaults.

Existing valid version 2, version 1 extension-grant, and strict legacy snapshots with `toolAllowlist` remain separate compatibility shapes. They continue through their existing command paths, and reading them does not rewrite them into a newer version.

A successful AGY result stores a separate strict tagged snapshot referenced from the same name registry. New version 2 snapshots contain the exact conversation ID, cwd, model, effort, identity, logical and native tools, generated primary-agent contract, and ordered additional workspace list. Resume never rereads the mutable source profile or current parent cwd. It validates the stored state, every stored workspace, and the generated agent; reserves the snapshot against concurrent launch; and invokes `agy --conversation <exact-id>` with the exact stored boundary. A successful continuation atomically replaces only the stored conversation ID. Existing valid version 1 snapshots remain readable and resume with their original boundary and no added parent workspace. Missing, malformed, mismatched, unavailable, or unregistered state fails before pane creation.

## Antigravity CLI

`cli: agy` requires `agy` on `PATH` and launches exactly one direct primary process from the resolved profile or runtime cwd:

```markdown
---
name: scout
cli: agy
model: gemini-3.8-flash
thinking: medium
builtin-tools: [read, grep, find, ls]
---

Inspect the codebase and report concise evidence without making changes.
```

The profile body becomes the system prompt of a collision-resistant generated custom agent with `mainAgent: true`, `subagent: false`, and exactly the translated native tool list. The generated definition, task, JSON result, stderr, resume messages, state, and launch scripts live under the parent Pi session artifact directory. AGY starts in the resolved child cwd. The generated-agent root is passed through `--add-dir`; when the resolved parent Pi cwd differs, it is passed exactly once as another added workspace. Workspace roots come only from these runtime values, never task text, profile prose, referenced paths, or model output. Neither repository nor global AGY configuration is modified.

AGY runs with `--output-format json`, the effective `--model`, and profile `thinking` mapped directly to `--effort`. AGY owns model/effort compatibility errors. The extension never passes `--dangerously-skip-permissions`. With no user permission override, AGY's workspace-read defaults allow the four granted reads without prompting, and headless AGY soft-denies reads outside the workspace roots; explicit user `ask` or `deny` rules can supersede that default and are not bypassed. A non-empty `denied_actions` result is a provider failure even when the envelope says `SUCCESS`; the diagnostic includes bounded denied-action evidence, the run's workspace roots (child cwd, generated-agent root, and any additional root), a remedy, and bounded stderr.

Reading outside the workspaces requires the operator-managed global policy in `~/.gemini/antigravity-cli/settings.json`: `permissions.allow` containing `read_file(*)`, and `permissions.deny` containing `write_file(*)` plus absolute secret paths. See [AGY permission policy](../README.md#agy-permission-policy) for the snippet and caveats: the policy also governs interactive AGY use, denies every AGY file write, and cannot exclude in-repository secrets because path globs are unsupported. The extension only reads this file. Before each AGY launch or resume it checks for the two rules and, when they are missing or the file is missing, unreadable, or invalid, appends one non-blocking warning line to the acknowledgment.

AGY profiles accept only `name`, `description`, `model`, `thinking`, `cwd`, `background`, the Markdown body, `disable-model-invocation`, `cli`, and `builtin-tools`. Explicit `mcp-servers`, `extensions`, `skill` or `skills`, `inherit-skills`, `subagent_agents`, `system-prompt`, `disable-default-append-system`, `session-mode`, `auto-exit`, and `interactive` fields are invalid, including empty values. `write`, `edit`, `bash`, `powershell`, and `codemode` are also invalid AGY built-ins.

AGY is one-shot. `subagent_message` rejects active steering without pane input. After successful completion, the same runtime name starts a one-shot continuation from the exact persisted conversation and workspace boundary. Terminal `ERROR`, `CANCELLED`, `INTERRUPTED`, waiting/unknown status, malformed JSON, denied actions, empty response, missing conversation ID, non-zero exit, and bounded stderr diagnostics are surfaced as failures without Pi or Claude fallback. A missing pane advertises resume only when a valid prior conversation snapshot, stored cwd, additional workspaces, and generated agent remain replayable.

Use this flat form when AGY must be the only target. For ordered AGY-to-Pi fallback, use the exact `scout` or `flash-reviewer` contract in [Model chains](#model-chains) and retain the profile's existing body. The package does not edit or package external dotfiles.

## Claude CLI limitations

`cli: claude` uses the existing Claude Code launch path rather than a Pi child. It applies `model`, `cwd`, the Markdown body as an appended system prompt, and lifecycle tracking. Pi-specific `skills`, `thinking`, `session-mode`, `system-prompt` mode selection, nested-spawn allowlists, and resume snapshots do not configure Claude Code. Declaring `builtin-tools`, `mcp-servers`, `extensions`, `inherit-skills`, or `disable-default-append-system` on a `cli: claude` profile is invalid, even when the value is explicitly empty. Running Claude children can receive live messages, but finished Claude children cannot be resumed through `subagent_message`. Use `cli: pi` when those isolation and resume guarantees are required.

## Troubleshooting

Run `subagents_list` in the active Pi session. It reports valid visible definitions and includes diagnostics for invalid files. If none are available, create a profile in the reported global directory or in the nearest trusted project `.pi/agents` directory. If `pi install -l` or `pi mcp login` does not see a registry entry, start `pi` in that agents directory once and trust it.
