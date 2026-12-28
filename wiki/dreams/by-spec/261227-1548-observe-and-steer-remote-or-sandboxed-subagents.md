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
