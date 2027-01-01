# Verification: Allow safe global Stow prompt links for portable Pi launches

Work item: `270101-1820-allow-safe-global-stow-prompt-links-for-portable-pi-launches`

## Evidence

- Reproduced before SSH staging with resolvePortableLaunch for the real Twin profile. The new isolated Stow regression also failed on cd6decb with Unsafe portable append prompt.
- Changed pi-extension/subagents/portable.ts and index.ts, test/test.ts and docs/agent-definitions.md. No installed copy, dotfiles or destination configuration changes for this fix.
- Isolated HOME, Pi, XDG and temporary roots: node --test --test-name-pattern='authorized portable roles' test/test.ts passed 12/12. Covered SSH and sandbox preparation, relative and absolute global links, trusted project priority and linked project refusal, replay, opt-out, dangling, indirect, hard-linked, unsafe permissions and wrong file names.
- npm test passed 364/364, including focused cases. node --test test/ssh-bootstrap.test.ts test/ssh-control.test.ts test/inference.test.ts passed 15/15. Serial Pi control, human control and MCP integration passed 10/10. Package dry run: 52 files, portable resolver included. Changed TypeScript syntax and diff checks passed.
- Real local dry runs with Twin and Worker selected the wolfram alias and matched committed global prompt text without displaying it. No provider calls, remote task retries, or guest execution. Loading the fixed extension in Pi and verifying a live delegation remain separate steps.
