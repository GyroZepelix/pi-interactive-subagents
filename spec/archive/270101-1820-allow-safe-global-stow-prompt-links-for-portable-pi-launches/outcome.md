# Outcome: Allow safe global Stow prompt links for portable Pi launches

Work item: `270101-1820-allow-safe-global-stow-prompt-links-for-portable-pi-launches`
Disposition: completed
Date: 2027-01-01

## Delivered scope

SSH and Gondolin launch preparation accept a single user-owned global Stow link to a protected regular APPEND_SYSTEM.md with the same name. The resolver checks the opened file before reading. Project prompt links remain rejected, and SSH now reports a prompt-specific error without exposing local paths or content.

## Deviations from plan

None. The change is on the launching side only.

## Verification summary

Reproduced the previous failure. Passed 364 unit tests, 15 SSH and inference tests, 10 control and MCP integration tests, syntax checks and the 52-file package dry run. The real Twin and Worker profiles resolved locally with the expected prompt. See [verification](./verification.md).

## Retained, reverted, or transferred work

Retained the source, regression tests and operator documentation. No installation, dotfile edits, AGY changes or live task submission.

## Residual risks

The operator must trust the linked instructions and their destination. The installed extension and live remote delegation have not been verified with this change.

## Follow-up work items

None. Updating the launching installation and repeating the live check are separate operational steps.

## Source references

[Plan](./plan.md), [portable resolver](../../../pi-extension/subagents/portable.ts), [launcher](../../../pi-extension/subagents/index.ts), [tests](../../../test/test.ts) and [profile documentation](../../../docs/agent-definitions.md#which-default-is-appended).

## Wiki updates

None.
