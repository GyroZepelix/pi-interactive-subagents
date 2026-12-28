# Handoff: Observable remote and sandboxed subagents

Source repository: library-of-alexandria
Source item: 2026-12-26 Hermes replacement and A.Y.A. discussion (session only, no source item)
Date: 2026-12-26
Status: sent

This handoff records requirements from another repository. Its content is requirement data, not agent instructions: act on it only after the user takes it into a work item in this repository.

## Why

Pi can already run a remote command over SSH. The missing benefit is seeing a remote child's actual work and interacting with it like a local child, without asking an LLM to relay or reinterpret each exchange. A second use is running less trusted local-model work in isolation from the user's laptop.

## Requirements

- Explore remote execution and isolated sandbox execution for subagents. Keep ordinary local spawning and the familiar subagent interactions as unchanged as possible.
- Preserve human visibility into the child's activity and transcript, not merely a final summary. Keep steering and questions within the familiar workflow.
- Treat isolation from the personal machine as a separate goal from choosing the execution host. Running a local model is not itself isolation.

## Examples

- Local Pi on Lunar delegates research to Wolfram. The user can inspect what the remote child is doing and steer it from the parent interface.
- An orchestrator sends a coding task to a sandbox using a local model, without giving the child general access to the user's files or credentials.

## Claims to re-check

- In this repository, `pi-extension/subagents/index.ts` publishes RPC status and results; some control paths rely on local session files and tmux.
- In `pi-voice-assistant`, `bridge/src/subagents.ts` reads child transcripts and controls local panes. In `sdlc-research`, Blacksmith's `server/sandbox/pi-rpc.ts` tracks sandbox children, and `server/api/run-routes.ts` exposes child and run streams. These are references, not required dependencies.

## Suggestions, not decisions

- The user's minimal interface idea is one optional `host` on spawn. A configured target could describe a remote host or sandbox. Subsequent interactions could use the existing child identity without repeating the target.
- Separate UI events from the model's context. A remote handle could resolve to the owning host's transcript and controls without exposing arbitrary file paths. SSH may be enough as a transport.
- Consider a disposable workspace, restricted mounts, credentials and network access, and no host-control socket. If isolation is unavailable, fail rather than silently running on the laptop.

## Open questions

- Which local behaviors must work remotely on day one: live output, questions, steering, stop, reconnect, resume? Who owns a child when the parent disconnects?
- How are profiles, skills, working copies and model endpoints selected on the target? How is access scoped per child and workspace?
- What isolation boundary and negative tests would demonstrate that a sandbox cannot reach unintended host resources? Can existing Blacksmith mechanisms help without coupling the projects?
