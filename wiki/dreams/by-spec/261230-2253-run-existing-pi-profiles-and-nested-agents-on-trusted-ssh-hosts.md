# Dream learnings: 261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts

Work item: `261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts`

> Historical snapshot: this ledger records what Dream retained at each Gamemaster checkpoint. Current source, plans, verification, outcomes, and current dynamic destinations remain authoritative.

<!-- dream-checkpoints:start -->

## Gamemaster checkpoint: 261230-2253-run-existing-pi-profiles-and-nested-agents-on-trusted-ssh-hosts/direct

Date: 2026-12-30
Dream log: [2026-12-30-2335-gamemaster-checkpoint-261230-2253-run-existing-pi-profiles-and-nested-agents-on-.md](../2026-12-30-2335-gamemaster-checkpoint-261230-2253-run-existing-pi-profiles-and-nested-agents-on-.md)
Outcome: retained learning

### Keep optional SSH omissions on replay

- **Exact written text:**

```markdown
Skipped names add no reference or support tool to local loadouts. Direct SSH warns and pins omissions twice: the target saves unresolved names in `loadout.selected` and records configured servers that failed to register a tool within ten seconds in `session.jsonl.omitted`. Changed selections or startup omissions block replay. Start fresh to gain a server; legacy SSH sessions keep their exclusions (`pi-extension/subagents/{index,ssh-target,subagent-mcp-control}.ts`).
```

- **Destination and classification:** `wiki/conventions/agent-profiles.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/conventions/agent-profiles.md:46` "Skipped names add no reference and no support tool, so launch, loadout, and resume never see them." - Local loadouts omit them, but the SSH owner also checks target selections and startup omissions.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The controlled role test refused target selection drift and warned for offline optional MCP. Cross-revision replay kept a previously omitted server excluded. The filtered control compares saved omissions before publishing readiness.
- **Expected future benefit:** Do not refresh optional grants by resuming an existing session; distinguish target configuration from runtime registration when debugging drift.
- **Why this tier:** This changes the MCP profile contract for SSH only, not the general rules for local replay.

### Test the installed package in SSH delegation proofs

- **Exact written text:**

```markdown
- **Test the installed SSH spawner separately from cached controls.** A plain bootstrap can pass without an installed subagent package. For the tree fixture, provision the working-tree package on the target with `config.json.example` unless it already has a valid `config.json`. Without either, the spawning extension fails to load before delegation (`pi-extension/subagents/status.ts`, `test/integration/ssh-lifecycle.ts`).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:48` "Keep Pi peers local in the SSH cache fixture." - That covers the initiating checkout's peers, not the separately provisioned target spawner.
- **Admission basis:** `observed failure prevention`
- **Session evidence or selection reason:** Plain bootstrap passed, but the tree failed before inference with a partial target package. A no-task RPC probe identified missing status config. Including the packaged fallback restored extension loading and the nested proof passed.
- **Expected future benefit:** Exercise the actual target package and diagnose startup failures before investigating provider access.
- **Why this tier:** The distinction is specific to this repository's manual SSH integration fixtures and is useful when reproducing delegation issues.
