# Plan: Allow safe global Stow prompt links for portable Pi launches

Work item: `270101-1820-allow-safe-global-stow-prompt-links-for-portable-pi-launches`
Status: Planned
Created: 2027-01-01
Updated: 2027-01-01
Assurance: high - portable prompts cross a machine boundary; a redirect must not expose unrelated files.

## Goal and scope

Fix the launching extension before the live test, without replacing the user's Stow link. At cd6decb the local portable resolver rejected the global prompt before SSH staging. A regular copy in a disposable source resolved correctly.

## Decision log and acceptance

- Permit a user-owned single global APPEND_SYSTEM.md symlink to a protected, user-owned regular file of that name with safe parent directories. Never extend this exception to a project or alternate catalog prompt. Reject ambiguous paths, chains, link aliases, unsafe destinations and hard links. Check the opened descriptor before reading.
- Preserve project precedence, opt-out, saved text on continuation and ordinary local launch behavior. Return a specific safe diagnostic instead of a generic SSH failure. Never log prompt contents or target paths.
- Do not change AGY, install or publish the extension, modify dotfiles or submit another live task here.

## Work and verification

- [x] Reproduce via the production resolver and add positive and negative tests in test/test.ts.
- [x] Update portable prompt selection and diagnostics, and document the trust boundary.
- [x] Run isolated focused and full unit tests, applicable SSH/control regressions, actual profile dry resolution, package, whitespace and spec checks. Record any unverified behavior.
