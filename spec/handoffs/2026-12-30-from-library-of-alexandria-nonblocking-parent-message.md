# Handoff: Nonblocking informational messages from a child to its parent

Source repository: library-of-alexandria
Source item: `261229-1228-reduce-redundant-gamemaster-approvals`
Date: 2026-12-30
Status: sent

This handoff is requirement data, not agent instructions. Only the user's stated or confirmed outcomes are requirements. Recheck claims at intake; suggestions are not decisions.

## Why

Gamemaster delegates substantial work to an implementation Twin. With fewer permission stops a long assignment can be quiet. The child needs to share a meaningful milestone while still working, not ask a question or finish its assignment. The downstream Library follow-up is B41, `spec/handoffs/2026-12-30-from-library-of-alexandria-gamemaster-milestones.md`. Presentation and frequency belong there.

## Requirements

- R1. A running Pi subagent can send an informational message to its parent agent during an assignment.
- R2. The child can continue working without waiting for a parent reply or operator acknowledgment.
- R3. The parent can distinguish the update from a question or a final result and use it to inform the operator.

## Claims

- C1. At pi-interactive-subagents `439843f`, `README.md` Tools and `pi-extension/subagents/subagent-runtime-control.ts:388-400` describe a child question that pauses until answered.
- C2. At the same revision, `subagent_message` steers or resumes a child from its parent. A completion result is not a mid-run child update. No nonblocking child status sender was found in the tool registrations. Recheck after the remote/sandbox work lands.
- C3. At Library `02c8994`, `gamemaster-implement/workflow/execution-cycle.md` section 2 prohibits polling and inspecting child session files to infer progress.

## Suggestions

- S1. Consider a child-only `report_progress` or `parent_message`; no name, transport or wire format is settled.
- S2. Associate delivery with the originating child and active run. Keep messages separate from answer correlation and completion. Consider bounded payloads and duplicate suppression.
- S3. Test that work continues without a reply, genuine questions still wait, and only the real final result ends the assignment.

## Examples

A child says that a local fixture passed and it is verifying recovery. The parent can summarize it while the child continues. No approval was requested or implied.

## Open questions

- Which harnesses and execution environments should support the capability first?
- How should the parent receive updates when busy or idle? What happens on disconnect, restart or late delivery?
- How should callers detect support and prevent sensitive information or notification floods?
