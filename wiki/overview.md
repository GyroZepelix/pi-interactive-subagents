# Project Overview

## Purpose

`pi-interactive-subagents` is a tmux-based Pi extension for running asynchronous subagents in separate panes: split panes inside tmux, or a private detached tmux server (`tmux -L pi-subagents`) when the parent has no tmux client or a profile sets `background: true`. A parent Pi session can spawn an agent, continue working, receive status in the TUI, and receive the final result as a steered message. The intended users are Pi users who want visible, concurrent agent sessions with constrained role profiles (`README.md`, `package.json`).

## Deliverable

The repository ships an ESM Pi package whose registered extension entry point is `pi-extension/subagents/index.ts`. It provides no bundled profiles; users manage global or trusted project definitions. The package includes an agent-definition reference, a `subagent-profiles` skill for creating or editing profiles (`skills/subagent-profiles/SKILL.md`), an optional status configuration example, a Claude Code completion-hook plugin, and unit plus live integration tests (`package.json`, `docs/agent-definitions.md`, `config.json.example`, `pi-extension/subagents/plugin/`, `test/`).

## Stack and runtime

- TypeScript is executed directly by Pi/Node; local imports retain `.ts` extensions (`package.json`, `pi-extension/subagents/*.ts`).
- Runtime APIs require Pi 1.0+ through `@earendil-works/pi-coding-agent` and `@earendil-works/pi-tui` (`>=1.0.0` peer ranges; `typebox` peer range stays wildcard), with the lockfile currently resolving Pi 1.1.x (`package.json`, `package-lock.json`, `README.md`).
- tmux is the only pane backend. Local splits and private detached panes need the tmux executable. SSH also needs a trusted, noninteractive Linux login, compatible Node and Pi, tmux, `flock`, declared tools and a model known to target Pi. Only absent target credentials permit the same model to use an authorized parent account. SSH is not a sandbox (`docs/agent-definitions.md`, `pi-extension/subagents/ssh-loader.mjs`).
- Pi sessions and artifacts retain conversation state. Private workspaces and independent exports instead persist under `storageRoots().data` in XDG data storage. Regular Pi also claims `<session>.control` beside the session and uses private runtime storage for its socket and owner record, with a short per-user fallback when `XDG_RUNTIME_DIR` is absent or too long (`pi-extension/subagents/{session,pi-control-binding,destinations,workspace}.ts`).

## Repository boundaries

- Product code is under `pi-extension/subagents/`; user agent definitions live outside the package in global or trusted project configuration.
- `test/` contains local unit tests and side-effecting integration tests.
- `spec/` is the planning protocol, while `wiki/` is durable current-state knowledge (`AGENTS.md`).
- There is no tracked CI, deployment configuration, build pipeline, or application server.
