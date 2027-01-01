# Dream learnings: 270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations

Work item: `270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations`

> Historical snapshot: this ledger records what Dream retained at each Gamemaster checkpoint. Current source, plans, verification, outcomes, and current dynamic destinations remain authoritative.

<!-- dream-checkpoints:start -->

## Gamemaster checkpoint: 270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-destinations/direct

Date: 2027-01-01
Dream log: [2027-01-01-1726-gamemaster-checkpoint-270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-d.md](../2027-01-01-1726-gamemaster-checkpoint-270101-1657-add-a-reusable-linux-bootstrapper-for-pi-ssh-d.md)
Outcome: retained learning

### Separate the installer from packaged runtime code

- **Exact written text:**

```markdown
- Extension runtime code lives under `pi-extension/subagents/`. The standalone Linux account installer (`bootstrap/install.sh`) is outside the npm package and separate from per-run SSH control staging. User agent definitions live outside the package in global or trusted project configuration.
```

- **Destination and classification:** `wiki/overview.md` - `Topic-specific dynamic knowledge` - `SUPERSEDE`
- **Closest existing guidance:** `wiki/overview.md:20` "Product code is under `pi-extension/subagents/`" - the old boundary omitted the standalone installer.
- **Admission basis:** `stale-fact correction`
- **Session evidence or selection reason:** The new public installer ran independently and the 52-file npm dry run excluded it.
- **Expected future benefit:** Direct setup fixes to the installer, not to the loader or package allowlist.
- **Why this tier:** The repository overview owns the deliverable boundary.

### Prove the installed account in its login environment

- **Exact written text:**

```markdown
- **Verify the installed SSH account without injecting PATH.** `pi-ssh-setup check` sees only its current environment. Use a fresh pinned noninteractive login; only `install --bashrc` prepends PATH before early Bash returns. To test the registered fork, set `APPROVED_BOOTSTRAP_TREE=synthetic` on both the isolated provider and lifecycle client ([setup proof](../../bootstrap/README.md#verification-coverage)).
```

- **Destination and classification:** `wiki/conventions/development.md` - `Topic-specific dynamic knowledge` - `ADD`
- **Closest existing guidance:** `wiki/conventions/development.md:48` "Test the installed SSH spawner separately from cached controls." - the working-tree fixture does not test the installer's PATH or registration.
- **Admission basis:** `observed stable contract`
- **Session evidence or selection reason:** Fresh pinned OpenSSH found the private tools before a Bash early return; the installer-specific fixture recorded a leaf reply and its parent confirmation.
- **Expected future benefit:** Avoid masking a missing login PATH or testing a manually installed substitute.
- **Why this tier:** This is a repeatable SSH installer check, not a general rule for all tests.
