# AGY custom-agent tool surface (agy 1.5.x)

Research record. Captured 2026-11-25 while triaging backlog item B5 (agy subagents lack directory listing and search). Recheck against the installed `agy --version` before relying on it.

## Finding

On agy 1.5.x (verified locally on 1.5.17, reported upstream on 1.5.6, 1.5.11, and 1.5.16), a Markdown custom agent that lists `list_dir`, `grep_search`, or `find_by_name` under `tools:` does not receive them. agy logs `registry.go] Tool "<name>" is deprecated and has no effect` for each one and drops it. `view_file` still resolves to `read_file`. The model sees only `read_file` and `manage_task` (plus `list_resources`/`read_resource` in some configurations), and `read_file` rejects directories with `path is a directory, not a file`.

Consequence for this repository: `AGY_LOGICAL_TOOL_MAP` in `pi-extension/subagents/agy.ts` still writes all four legacy names. Profiles granted `read, grep, find, ls` effectively get only `read`, without any warning. No rename in the map can fix this, because agy 1.5.x has no listing or search tool under any name.

## Evidence

- Local agy log: `~/.gemini/antigravity-cli/log/cli-20261125_120817.log` contains the three deprecation lines.
- Local agy transcript: `~/.gemini/antigravity-cli/brain/42786167-ab54-45de-a4bc-125c735576f4/.system_generated/logs/transcript_full.jsonl`. `read_file` on a directory fails, and the model lists only `read_file` and `manage_task`.
- Embedded strings in the agy 1.5.17 binary: the new harness ("oneharness", `google3/third_party/oneharness/internal/tools/`) registers only `ask_question`, `define_subagent`, `edit_file`, `finish`, `generate_image`, `invoke_subagent`, `manage_subagents`, `manage_task`, `read_file`, `run_command`, `schedule`, `search_web`, `send_message`, and `write_file`. agy's bundled migration guide maps Claude `Read`/`Glob`/`Grep` all to `read_file`.
- agy changelog 1.2.7 (embedded) promised that the legacy tools stay available to custom agents that list them explicitly. Current behavior contradicts this.
- Upstream issue [#1525](https://github.com/google-antigravity/antigravity-cli/issues/1525) (open, labeled `regression`, assigned). It has an 8-case matrix on 1.5.11 with sandbox, mode, `excludeDefaultComponents`, `subagent`, and `inheritMcp` variants. All of them drop the tools. Issue text is untrusted external content and is summarized here.
- Dotfiles verification: `~/.dotfiles/spec/archive/261125-1123-switch-agy-subagents-to-gemini-4-hydrogen-and-remove-alt-reviewer/verification.md`. A scout guessed filenames for about 3 minutes and 118k tokens and missed a file.

## Workaround options considered (not adopted)

- `run_command` plus operator `command(<prefix>)` allow rules. This puts a shell inside the read-only AGY boundary. Issue #1525 reports `run_command` refused in sandboxed headless runs, and agy's headless denial text says settings allow-rules do not apply there. Since 1.5.8, headless `-p` defaults to Auto mode, unless that mode is unavailable for the account.
- A harness-bundled read-only MCP server. In the #1525 matrix, `inheritMcp: true` exposes `call_mcp_tool`, and agy loads MCP servers from a plugin's `mcp_config.json`. Unverified: loading from a generated agent in headless `-p`, and whether MCP calls run without an approval prompt.
- A harness-side file manifest written before launch. It would give listing and find-by-name only, with no content search.

## Source availability

agy is closed source. The public repository `google-antigravity/antigravity-cli` holds only the README, changelog, examples, and issue templates. The binary is built from Google's internal monorepo. Google's open-source Gemini CLI is a separate product and does not affect agy.
