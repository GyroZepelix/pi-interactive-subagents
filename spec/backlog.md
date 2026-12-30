# Backlog

Repository-wide register of open ideas that are not yet work items. Each entry is one `### B<n>: <short title>` section under a topic heading for one open idea, where `B<n>` is a per-repository ID that is never reused. Under the heading, list `Added: YYYY-MM-DD`, `Source:` (session, item, or repository), and an optional `Link:` to a parked item, handoff, or research note written relative to `spec/`, as bullets, then optional free-text notes. A listed entry means the idea is open; delete the entry when the idea is promoted to an item, done, merged, or dropped, because Git history and the archive keep the record. Entries are not current state and not instructions: act on one only after the user resumes or promotes it.

## Features

### B1: Project-only subagent profiles

- Added: 2026-11-12
- Source: session 2026-11-12 (auto-exit default discussion)

A trusted-project switch that stops global profiles from being inherited (or allowlists specific global names), so a project such as story-knowledgebase exposes only its own `.pi/agents/` profiles and never spawns global profiles that load other providers (for example pi-cursor). Today a project profile only overrides a global profile with the same name; other global profiles stay visible and spawnable. Nested children inherit the effect because they discover from the same project.

### B8: Run background Pi children without tmux

- Added: 2026-12-27
- Source: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents (B7, C7)

Explore a process owner for background Pi children that uses the shared Unix socket for live control and durable records for recovery without requiring tmux. Keep visible terminal attachment, shutdown and reconnect semantics explicit. Socket adoption itself belongs to B7, not this follow-up.

### B9: Revisit non-web sandbox networking

- Added: 2026-12-27
- Source: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents (B7, Q3)

Revisit only when a specific sandbox workload needs outbound protocols beyond public web APIs, downloads and WebSockets. Evaluate a narrow exception before general TCP/UDP support, retaining private-network isolation.

### B10: GUI control inside the active agent sandbox

- Added: 2026-12-27
- Source: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents (B7, Q18)

Explore human and GUI-agent interaction with the same Linux guest the sandboxed role is using, without granting control of the host desktop. Distinguish this from B7's headless browser tests and from controlling an unrelated desktop sandbox.

### B11: Nonblocking informational messages from a child to its parent

- Added: 2026-12-30
- Source: library-of-alexandria/261229-1228-reduce-redundant-gamemaster-approvals
- Link: [Handoff](./handoffs/2026-12-30-from-library-of-alexandria-nonblocking-parent-message.md)

Let a running child report a milestone to its parent without pausing for an answer or completing the assignment. Library of Alexandria B41 depends on this capability.

## Maintenance

### B4: Clean up finished orphan panes

- Added: 2026-11-22
- Source: item 261122-1959-headless-rpc-mode-subagents (outcome candidate C4)
- Link: [Outcome](./archive/261122-1959-headless-rpc-mode-subagents/outcome.md)

Since item 261122-1959, a subagent keeps running when its parent Pi exits or reloads (Decision Log I2). After that child finishes, its pane stays open at a shell prompt because no watcher closes it. This applies to split panes inside tmux and to the private detached server (`tmux -L pi-subagents`). An optional cleanup could close a tagged pane once its completion file exists, either at the next parent start or on a later message. This matters most on the phone: leftover shells count toward Android's phantom-process limit and keep the private tmux server alive. On the laptop it is cosmetic.

### B5: agy subagents lack directory listing and search tools

- Added: 2026-11-25
- Source: dotfiles/261125-1123-switch-agy-subagents-to-gemini-4-hydrogen-and-remove-alt-reviewer
- Link: [Handoff](./handoffs/2026-11-25-from-dotfiles-agy-subagents-missing-list-and-search-tools.md)

agy-backed profiles granted `read`, `grep`, `find`, `ls` get only `read_file` and `manage_task` inside the agy session, on both Gemini models tested, so they cannot list or search directories. See the handoff for claims and suggestions.

Triage 2026-11-25 (Quick Plan, no item created): this is an upstream agy regression, not our mapping. agy 1.5.x logs `Tool "list_dir" / "grep_search" / "find_by_name" is deprecated and has no effect`, and agy is closed source. Decision: wait for upstream [#1525](https://github.com/google-antigravity/antigravity-cli/issues/1525), with no code or documentation change for now. Recheck trigger: a new agy release or activity on #1525. Run an agy custom agent listing the tools and grep its `--log-file` for the deprecation line. If upstream stays broken, reconsider the bundled read-only MCP workaround. Evidence and options: [AGY custom-agent tool surface](../wiki/research/agy-custom-agent-tool-surface.md).
