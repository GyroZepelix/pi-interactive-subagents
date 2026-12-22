# Dream learnings: 261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents

Work item: `261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents`

> Historical snapshot: this ledger records what Dream retained at each Gamemaster checkpoint. Current source, plans, verification, outcomes, and current dynamic destinations remain authoritative.

<!-- dream-checkpoints:start -->

## Gamemaster checkpoint: 261222-1501-restore-default-append-system-md-for-pi-append-mode-subagents/direct

Date: 2026-12-22
Dream log: [2026-12-22-1514-gamemaster-checkpoint-261222-1501-restore-default-append-system-md-for-pi-append.md](../2026-12-22-1514-gamemaster-checkpoint-261222-1501-restore-default-append-system-md-for-pi-append.md)
Outcome: retained learning

### Pi append arguments

- **Exact written text:**

```markdown
- Pi skips default append discovery when given `--append-system-prompt`, and can treat missing or unreadable paths as literal text. For append mode in `applySandboxToParts`, write the saved default (if any) and role to separate files before passing their paths as ordered append flags (`pi-extension/subagents/index.ts`, `test/test.ts`, Pi 1.1.0 and 1.10.0 `dist/core/resource-loader.js`).
```

- **Destination and classification:** `wiki/conventions/runtime-safety.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:68` "Append mode saves one default before the role" - selection is documented, but not how Pi interprets explicit file arguments.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Pi 1.1.0 and 1.10.0 loader source confirmed both behaviors; `APPEND_SYSTEM` tests verified file order with the SDK.
- **Expected future benefit:** Avoid dropping defaults or injecting path strings during launch or replay changes.
- **Why this tier:** A verified Pi command-construction rule, not a general convention or tentative finding.
