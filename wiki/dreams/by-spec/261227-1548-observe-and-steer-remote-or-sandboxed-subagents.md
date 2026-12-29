# Dream learnings: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents

Work item: `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`

> Historical snapshot: this ledger records what Dream retained at each Gamemaster checkpoint. Current source, plans, verification, outcomes, and current dynamic destinations remain authoritative.

<!-- dream-checkpoints:start -->

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/01.01

Date: 2026-12-28
Dream log: [2026-12-28-2101-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-28-2101-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Local launch and control

- **Exact written text:**

```markdown
| `pi-extension/subagents/local-launch.ts` | Surface selection, shell delay, pane tagging, local artifact paths and Pi spawn/resume script submission after preflight in `index.ts`. |
| `pi-extension/subagents/local-control.ts` | Local run handles, pane input, activity and question sidecars, exit polling and Pi transcript reads. Acknowledgment decisions and parent delivery stay in `index.ts`. |
```

- **Destination and classification:** `wiki/map.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/map.md:7` "launch/resume orchestration, watchers, widgets, and message renderers." - The entry point still orchestrates; the map now identifies both I/O modules.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Traced both imports through launch, steering, polling and resume.
- **Expected future benefit:** Locate local I/O changes without moving policy into transport code.
- **Why this tier:** The boundary belongs in the module map, not a general convention.

### Continuation result scope

- **Exact written text:**

```markdown
- For a local Pi resume, capture the nonblank JSONL line count before launch with `resumeCursor` and use `readResumeMessage` for the continuation summary. The full-session watcher can see a previous answer even when this run exits without new output (`pi-extension/subagents/local-control.ts`, `pi-extension/subagents/index.ts`, `test/test.ts`).
```

- **Destination and classification:** `wiki/architecture/messaging-and-resume.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/architecture/data-ownership.md:5` "Pi session JSONL files are authoritative for conversation entries and result summaries" - The file alone does not distinguish runs.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The same-name resume fixture exited 7 without repeating the prior success before and after extraction.
- **Expected future benefit:** Keep stale answers out of continuation results when changing watchers.
- **Why this tier:** This rule concerns Pi transcript replay, not all harnesses.

## Gamemaster checkpoint: 261227-1548-observe-and-steer-remote-or-sandboxed-subagents/01.02

Date: 2026-12-29
Dream log: [2026-12-29-1040-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md](../2026-12-29-1040-gamemaster-checkpoint-261227-1548-observe-and-steer-remote-or-sandboxed-subagent.md)
Outcome: retained learning

### Detached pane lookup

- **Exact written text:**

```markdown
- **Keep a UTF-8 locale in isolated tmux tests.** With `env -i` on macOS, set `LC_ALL=en_US.UTF-8`. Without it, tmux 3.8a emitted underscores instead of tabs in `list-panes`, so `findLiveTaggedPane` reported a live detached pane as absent (`pi-extension/subagents/tmux.ts`, `test/integration/tmux-surface.test.ts`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:19` "the detached private-server cases also run under `env -u TMUX -u TMUX_PANE`." - It does not cover locale loss under full environment isolation.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** The controlled locale comparison changed missing tags to successful lookup; both suites then passed.
- **Expected future benefit:** Avoid mistaking a delimiter change for an orphan detection regression.
- **Why this tier:** A reproducible test environment failure specific to tmux.

### Guest proof entry point

- **Exact written text:**

```markdown
| `node prepare.mjs` then `node proof.mjs` per [Gondolin setup](../../test/integration/gondolin/README.md) | Manual Apple Silicon guest isolation, shared files, Chromium and fresh-VM reopen. Outside the integration test glob. | Obtain approval for native SDK installation, image and guest downloads, public HTTPS and cleanup. Use only a disposable directory and synthetic workspace. |
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:20` "Model-consuming, time- and cost-bearing; requires explicit approval." - The guest proof has separate native installation and network gates without a model call.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** The package glob excludes these scripts; the approved isolated run exercised both.
- **Expected future benefit:** Distinguish ordinary integration results from real guest evidence and obtain setup approval first.
- **Why this tier:** The entry point belongs with verification tiers, not production architecture.
