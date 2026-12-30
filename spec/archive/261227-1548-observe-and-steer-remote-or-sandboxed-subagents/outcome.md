# Outcome: Observe and steer remote or sandboxed subagents

Work item: `261227-1548-observe-and-steer-remote-or-sandboxed-subagents`
Disposition: completed
Date: 2026-12-30

## Delivered scope

- Regular Pi children accept independent Unix-socket input. Terminal and
  RPC clients can read progress, steer and answer questions directly while
  retaining the v1 status and result contracts.
- Trusted catalogs and configured destinations separate profile authority
  from cwd. SSH stages pinned runtime and skill content, attaches to real
  target tmux, reconnects within a deadline and supports explicit continuation.
  Target access wins; only absent credentials permit parent inference.
- Local Gondolin confines file and shell operations in a shared delegation
  tree. Pi, inference and explicitly authorized integrations stay on the
  host. Private workspaces support live edits, adoption, continuation,
  on-demand patch and artifact export and guarded permanent removal.
  Operator documentation, the profile skill and a separate packaged
  destination example describe setup and limits.

## Deviations from plan

None. A12 permits a concrete remote experiment blocker. The separately
approved Wolfram prerequisite probe used one read-only SSH connection.
Linux aarch64, 4 CPUs, 24226680 KiB memory and 178952644 KiB available
on the /tmp filesystem, but no usable /dev/kvm and no node, npm,
qemu-system-aarch64 or gondolin on the noninteractive PATH. No remote VM,
build, browser, performance or recovery benchmark ran. No host changes.
This is not evidence of remote VM support.

## Verification summary

A1-A12 satisfied, with the separate limitation above. Final non-model
checks passed: unit 361, standalone 22 after fixing temporary SSH fixture
peer resolution, MCP 4, socket 4, human 2, tmux 17 attached and 5 detached,
plus offline SDK auth. Real Apple Silicon guest proofs covered host
isolation, all seven operations, delegation, Chromium interaction, screenshot,
reopen and independent export. Controlled OpenSSH passed bootstrap,
interruption, recovery and direct/relayed synthetic inference in 39 starts
including identity verification. Owned fixtures were removed within bounds.

The 50-file package matched the allowlist. Example preflight, Markdown,
whitespace and helper checks passed. Independent Focused 04.04 passed
without retry. Expanded T04 and whole-plan Standards and Spec reviews both
passed with one coverage retry each on unchanged bytes. No final findings.

## Retained, reverted, or transferred work

Retained the implementation, tests, operator guidance and packet evidence.
No reversion or transfer. Existing backlog entries are unchanged.

## Residual risks

Live accounts, external host integrations and WebSocket services were not
tested. Host integrations have host authority. Public web access can
disclose guest-readable data. Process loss can interrupt inference;
uncertain VM shutdown may leave a workspace locked. Explicit inactive
removal can permanently lose unexported work without confirmation.

## Follow-up work items

Backlog candidates (not added): none.

## Glossary candidates

- G1 (pending, already queued as L1): **Sandbox destination**: A configured
  Gondolin guest for a Pi role's tools. A legacy Pi sandbox snapshot records
  a tool and extension loadout, not VM isolation.
  Reason: avoid mistaking ordinary replay for confinement.
  Source: [04.02](implementation/04-02-guest-tools.md), `session.ts` and
  `guest-pi.mjs`.

## Source references

[Plan](plan.md), [verification](verification.md), [implementation index](implementation/index.md),
[final checks](implementation/04-04-system-verification.md),
[README](../../../README.md) and [agent reference](../../../docs/agent-definitions.md).

## Wiki updates

None. Stale-status sweep found no hits. Closing choices remain with the parent.
