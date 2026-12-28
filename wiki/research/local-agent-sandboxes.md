# Local agent sandboxes: what the boundary actually covers

Source review 2026-12-27. Scope: a complete interactive Linux coding agent
on an Apple Silicon Mac, with a model service outside the guest. These are
documented features and constraints, not local measurements, security
certifications or a chosen runtime. Recheck defaults when versions change.

## Compare the process, files, network and credentials separately

[OWASP](https://owasp.github.io/DevSecOpsGuideline/2-Process/2-2-Develop/2-2-5-AI-Agent-and-MCP-Security/) distinguishes a tool sandbox from isolating the whole
agent. [Anthropic's engineering account](https://www.anthropic.com/engineering/claude-code-sandboxing) explains why filesystem
and network policy are complementary, and describes a proxy that authorizes
individual Git operations before adding credentials. An agent that cannot read
a token may still be able to spend it, call admin endpoints or upload its
inputs to permitted destinations. A read-only mount prevents modification,
not disclosure. Code returned to the host still needs review.

## Blacksmith: a deployed Linux comparison

Source: sdlc-research, local HEAD `991a2fe`. See also [RPC consumers](./rpc-child-observation-and-isolation.md).

- The unit is an issue sandbox, not an individual child. Rootless Podman uses
  a private user namespace, named storage, CPU/memory/PID limits and narrow
  read-only bindings. The profile admits extra capabilities including
  `SYS_ADMIN` and `NET_ADMIN` plus `unmask=ALL` for nested Docker. These
  are not generic requirements of running Pi. The negative tests reject
  privileged mode, host namespaces and a host Docker socket
  (`server/sandbox/profile.ts:22-32,68-71,147-209`,
  `tests/sandbox/profile.test.ts:70-87`).
- A per-sandbox Unix socket leads to model, Git and publish routes. The host
  checks grant scope. The worker tmux server does not inherit the publish
  token. This is different from exposing a host administration socket
  (`server/sandbox/gateway.ts:1-15,183-189`, `server/sandbox/pi-rpc.ts:630-650,751-775`).
- Public egress is intentional. The host blocks private destinations in
  addition to pasta network settings. Recorded deployment probes report
  host, bridge, private, tailnet and metadata denials as well as gateway
  refusals (`docs/evidence/03-04-host-deploy/phase-e-probes.txt:13-34`).
  They prove observed outcomes there, not which layer denied every probe.
  The local stand-in cannot prove production firewall policy
  (`wiki/conventions/sandbox-manager/local-proof.md:7`).
- Blacksmith stops the tmux server at the end of a turn
  (`server/sandbox/pi-rpc.ts:832-844`). Its child tracking and redaction do
  not imply independent survival of the controlling session.

## Local choices

### Gondolin v0.15.0

- [Release](https://github.com/earendil-works/gondolin/releases/tag/v0.15.0), [runtime](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/README.md), [images](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/custom-images.md).
  The Apple Silicon backend uses krun. A custom image can provide guest
  dependencies. The [Pi example](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/host/examples/pi-gondolin.ts) runs selected tools in the VM
  with a writable project mount, not the entire Pi process.
- [Network](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/network-access.md), [HTTP policies](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/hooks.md), [secrets](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/secrets.md).
  Synthetic DNS and host-mediated HTTP/1.x without general NAT. Internal
  ranges are blocked by default but public HTTP(S) is open. An explicit
  empty SDK allowlist denies mediated public HTTP(S). Hostname rules
  do not restrict ports. A local model needs a narrow explicit route,
  not blanket loopback access. An HTTP policy can restrict method/path;
  a raw TCP mapping is not an HTTP authorization check. Host-side secret
  substitution is distinct from egress control. Hooks can see real secrets.
- [CLI](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/cli.md), [limitations](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/limitations.md). A live VM has an owning
  host process. Attach starts a new interactive command, and socket-mode
  exec addresses a live session. Attaching is not resuming a process.
  Disk snapshots boot fresh; there is no full memory restore. A separate
  owner must outlive the viewer. Do not rely on the [development CLI's](https://raw.githubusercontent.com/earendil-works/gondolin/main/docs/cli.md)
  detached serve command for v0.15.0. Validate provider streaming, TLS trust,
  native guest packages, resource limits and cleanup. No complete DoS shield.

#### Platform, cost and reach

- [Installation](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/install.md) and [backend matrix](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/backends.md):
  macOS arm64 bundles the krun runner, as does Linux x86_64 (requires
  usable KVM). Linux arm64 normally uses QEMU. With KVM it can accelerate
  a matching guest. [Without KVM](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/qemu.md) QEMU uses TCG software emulation,
  which the project discourages for regular use. A Linux VM hosting a guest
  needs nested virtualization for KVM acceleration, not for plain SSH.
- The [quick start](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/quickstart.md) describes about 200 MB for the cached
  base download and claims later boots under a second. These are not Pi
  startup measurements or a prediction for TCG. [SDK defaults](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/sdk.md):
  2 guest vCPUs and 1G guest memory, not dedicated cores or measured host
  memory consumption. Additional image packages, the guest agent, local
  inference, TLS mediation and filesystem callbacks have separate costs.
- The default network supports public HTTP/1.x and WebSocket upgrades, not
  unrestricted UDP/TCP, HTTP/2 or HTTP/3. SSH and TCP mappings are explicit.
  [Docker Sandboxes Open](https://docs.docker.com/sandboxes/network-access/) allows outbound TCP, not necessarily
  arbitrary UDP. Ordinary [Docker Desktop networking](https://docs.docker.com/desktop/features/networking/)
  uses NAT; it does not imply a private-network deny policy.

#### Remote VM ownership

[Gondolin v0.15.0 remote machines](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/remote.md)
(source review 2026-12-27) separates the controller from the machine that
runs the VM. The controller can launch a native daemon over SSH stdio.
The remote daemon needs a compatible VM backend and image, but not Node.js.
It serves the guest filesystem and network on that machine. Remote mode
defaults to QEMU; it does not supply missing KVM acceleration.

The daemon exits and terminates its VM when its standard input closes.
Reconnecting a terminal or starting another daemon is not reconnecting
to that live VM. Surviving loss of the SSH transport requires independent
ownership of the controller-to-daemon stream. Running plain Pi via SSH
needs no guest virtualization and is a distinct workload.

### Docker Sandboxes (sbx), not ordinary Docker containers

- [Install](https://docs.docker.com/get-docker/sandboxes/), [FAQ](https://docs.docker.com/sandboxes/faq/), [shell](https://docs.docker.com/sandboxes-cli/agents/shell/).
  Standalone CLI; local compute is free per Docker, with sign-in for
  Docker-hosted images/kits. A shell sandbox needs Pi and its dependencies.
  The [architecture](https://docs.docker.com/sandboxes/architecture/) gives each sandbox a Linux microVM and
  private Docker daemon. [Usage](https://docs.docker.com/sandboxes-cli/usage/) documents detached lifetime,
  copying files and creating a VM without a host workspace. [Exec](https://docs.docker.com/reference/cli/sbx/exec/)
  supports a TTY, but can also start a stopped sandbox. A successful exec
  is not evidence that a previous Pi process survived.
- [Isolation](https://docs.docker.com/sandboxes/security/isolation/), [settings](https://docs.docker.com/sandboxes-cli/configuration/settings/), [creation flags](https://docs.docker.com/reference/cli/sbx/create/).
  The normal run path shares a working directory; even clone mode exposes
  ignored and untracked files under the source, including possible secrets.
  SSH agent forwarding is enabled by default when available. Check shared
  skills, host integrations and environment hooks separately. A mountless
  workspace alone does not turn them off. CPU and memory are configurable.
- [Local policy](https://docs.docker.com/ai-governance/local/), [host services](https://docs.docker.com/sandboxes-cli/workflows/development/). Global
  presets and kit rules may allow more than requested. Locked Down adds no
  baseline grants but is not proof of no other grants. Host model access
  can be restricted by port. Check effective policy rather than silently
  changing machine-wide defaults for one child.

### Other boundaries

| Option | Useful property | Gap for a self-contained worker |
| --- | --- | --- |
| [Docker Desktop container](https://docs.docker.com/desktop/setup/install/mac-permission-requirements/) | Familiar OCI image, [TTY exec](https://docs.docker.com/reference/cli/docker/container/exec/), [limits](https://docs.docker.com/engine/containers/resource_constraints/). | Containers share the Desktop Linux VM, not one kernel per child. [No networking](https://docs.docker.com/engine/network/drivers/none/) also removes access to an external model, so provide a narrow broker. [Bind mounts](https://docs.docker.com/engine/storage/bind-mounts/) can expose host files. |
| [Apple container](https://github.com/apple/container) | Lightweight VM per Linux container, OCI images on macOS 26+. | The [1.8.0 CLI](https://raw.githubusercontent.com/apple/container/1.8.0/docs/command-reference.md) includes TTY, CPU and memory controls. An internal network is host-only, not a model-only access rule. Credential mediation is separate. |
| [Lima](https://lima-vm.io/docs/config/plain/) | Conventional VM; plain mode removes convenience integrations. | [Default networking](https://lima-vm.io/docs/config/network/user/) exposes host loopback. Disabling it on supported VZ setups still permits other network destinations. |
| [Agent Safehouse](https://agent-safehouse.dev/docs/overview) | Low overhead native macOS process restrictions. | Not a separate kernel; network allowed by default. Not equivalent to containing an untrusted guest with model-only traffic. |
| [gVisor](https://gvisor.dev/docs/architecture_guide/security/) / [Firecracker](https://firecracker-microvm.github.io/) | Reduce Linux host kernel exposure via a user-space kernel or dedicated microVM respectively. | Neither is a turnkey macOS Pi environment. Firecracker's local backend needs Linux KVM. Filesystem policy, allowed services and session lifecycle are separate problems. |

No sandbox above proves safety from a product name. Compare effective access
from inside the actual guest with disposable test data. Check model access,
unexpected files and credentials, unrelated host services, other guests,
public egress, bounds and recovery independently.

## Workspace inputs and retention

Source review 2026-12-27. A source tree, a worker's private working directory,
its output and a VM's runtime state are separate objects.

- [Claude Code worktrees](https://code.claude.com/docs/en/worktrees#copy-gitignored-files-into-worktrees)
  can use a project-root .worktreeinclude file with Git ignore syntax to
  copy selected ignored files. Examples include credentials. This is a
  developer convenience, not proof that those files are safe to share with
  a networked worker. [Expo EAS](https://docs.expo.dev/build-reference/easignore/) uses a replacement ignore file
  with negated rules. Replacing the default exclusions can accidentally
  include previously excluded files. [Git's file listing](https://git-scm.com/docs/git-ls-files)
  distinguishes tracked, untracked and ignored paths; none is a classification
  of sensitive content. Credentials can also be tracked.
- [Gondolin v0.15.0 workloads](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/workloads.md) recommends keeping important
  files outside disposable VM state in a durable filesystem or copying them
  out. A dedicated private copy can be the backing store without exposing
  the original checkout. [Disk checkpoints](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/snapshots.md) do not include
  mounted workspace contents, memory, running processes or default tmpfs
  paths. The default root overlay is discarded at VM close. Retaining Pi
  conversation history alone does not retain the worker's files.

- [Gondolin host file access](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/vfs.md#accessing-files-from-the-host)
  (v0.15.0, reviewed 2026-12-28) supports listing, reading, writing,
  renaming and deleting files on mounts and inside the guest. Locally
  available providers may work without a running VM. Daemon-only mounts
  and guest root or temporary paths can start the VM. Host control of
  guest files does not require sharing the host's original source tree.

## Storage lifetimes

Source review 2026-12-28. The [XDG Base Directory Specification](https://specifications.freedesktop.org/basedir/latest/)
separates configuration (`XDG_CONFIG_HOME`, default `~/.config`), user
data (`XDG_DATA_HOME`, default `~/.local/share`), history and other state
(`XDG_STATE_HOME`, default `~/.local/state`), and replaceable cache
(`XDG_CACHE_HOME`, default `~/.cache`). Relative base paths are invalid.
Runtime sockets belong in private per-user runtime storage, with a similarly
protected fallback if `XDG_RUNTIME_DIR` is unset. Runtime storage is not
durable. A working directory containing unique files is not a cache.

Local precedent: library-of-alexandria's `wiki/conventions/user-level-storage.md`
and `wayfinder/scripts/wf_config.py:1-8,59-75` use a dgjalic vendor namespace
for tool-owned configuration, durable data and cache. This is a convention,
not the current extension's storage contract. At `439843f`,
`pi-extension/subagents/status.ts:11-12` reads package-local status config,
and `pi-extension/subagents/index.ts:545,3975-3984` uses session-specific
artifact directories for name lookup.

## Returning work from an isolated checkout

Primary sources reviewed 2026-12-27. These describe different products and
interfaces, not equivalent conflict behavior:

- [Docker Sandboxes clone mode](https://docs.docker.com/sandboxes-cli/workflows/git/) returns commits via
  fetch or push; a separate clone does not mirror edits into the checkout.
  [Claude Code Teleport](https://code.claude.com/docs/en/claude-code-on-the-web#teleport-requirements)
  requires clean Git state and prompts to stash. Both approaches depend on
  Git state that an isolated copy without repository history need not have.
- [Google Jules artifacts](https://jules.google/docs/api/reference/types/#artifacts)
  distinguish a code change (base commit plus unified patch) from command
  output and media. A base commit alone does not capture pre-existing edits
  in an uncommitted input snapshot.
- [Codex's open-source patch helper](https://raw.githubusercontent.com/openai/codex/main/codex-rs/git-utils/src/apply.rs) has a dry check
  and reports applied, skipped and conflicted paths. Its normal three-way
  application and preflight use different options. This is helper source,
  not a claim about a particular desktop workflow.
- [Git apply](https://git-scm.com/docs/git-apply) documents non-writing checks, default
  all-or-nothing behavior for hunks that do not apply, and three-way merge
  prerequisites and conflict markers. A successful check alone cannot prove
  a destination has not changed. [Git diff](https://git-scm.com/docs/git-diff) can compare two
  directory trees without repository metadata. [Binary patches](https://git-scm.com/docs/diff-options)
  are possible but not a requirement for separate downloadable artifacts.

## Browser testing inside a Linux guest

Source review 2026-12-27. Running a test browser against an app in the same
guest needs only guest loopback, not general access to the host or LAN.

- In sdlc-research at `991a2fe`, `sandbox-image/Containerfile:220-254`
  packages a Chromium headless shell, fonts and Playwright CLI. The local
  page in `tests/sandbox/harness/browser.mjs:32-40` is opened, clicked and
  checked for updated content and a screenshot. The recorded Podman run
  (`docs/evidence/261222-0037/01-02-browser-helper.jsonl:10,56-60`) reports
  success for the browser, nested helper and direct CLI cases. This is
  recorded evidence, not a new test or proof of a different VM runtime.
- [Playwright](https://playwright.dev/docs/intro) supports Debian and Ubuntu on arm64 and x86-64.
  Match its [Chromium headless shell](https://playwright.dev/docs/browsers) and dependencies to the
  installed Playwright version. [Gondolin custom images](https://raw.githubusercontent.com/earendil-works/gondolin/v0.15.0/docs/custom-images.md) can
  use a Debian/Ubuntu OCI root filesystem with the Alpine-based boot layer.
  The minimal default guest is not a browser environment. Verify memory,
  fonts, local serving and browser launch in the actual guest image.
- [Patchright](https://github.com/Kaliiiiiiiiii-Vinyzu/patchright) targets Chromium-based browsers. Do not infer
  compatibility of a particular release and guest architecture from a
  Playwright pass. Browser screenshots and network boundaries are separate
  from what an external page-to-Markdown service can access.
