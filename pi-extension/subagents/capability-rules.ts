// Shared policy only. The caller supplies already resolved paths from the
// executing account. This module must also run under bare Node during bootstrap.
import { posix } from "node:path";
import { fileURLToPath } from "node:url";

export const SPAWNING_TOOLS = ["subagent", "subagent_message", "subagents_list"] as const;
export const CONTROL_TOOLS = ["ask_question"] as const;

export function capabilityArgs(runtime: string, order: "local" | "probe" | "ssh", grant?: {
  session?: string; spawning?: string; skills?: readonly string[]; inheritSkills?: boolean;
  codemode?: boolean; mcp?: boolean; extensions: readonly string[];
}) {
  const control = posix.join(runtime, "subagent-runtime-control.ts");
  const activation = posix.join(runtime, "subagent-capability-activation.ts");
  const args = ["--no-extensions", "--no-builtin-tools"];
  if (order === "local") args.unshift("-e", control);
  else {
    args.push("--no-skills");
    if (grant?.session) args.push("--session", grant.session);
    if (order === "probe") args.push("-e", control);
  }
  if (grant?.spawning) args.push("-e", grant.spawning);
  if (grant?.inheritSkills === false && order === "local") args.push("--no-skills");
  for (const skill of grant?.skills ?? []) args.push("--skill", skill);
  if (grant?.mcp || grant?.codemode) args.push("-e", "builtin:codemode");
  if (grant?.mcp) args.push("-e", "builtin:tool-search", "-e", posix.join(runtime, "subagent-mcp-control.ts"));
  for (const path of grant?.extensions ?? []) args.push("-e", path);
  // Only the SSH writer publishes a socket after activation.
  args.push("-e", activation);
  if (order === "ssh") args.push("-e", control);
  return args;
}

export const PROFILE_BUILTIN_TOOLS = new Set([
  "read",
  "write",
  "edit",
  "bash",
  "powershell",
  "grep",
  "find",
  "ls",
  "codemode",
]);
const MCP_SUPPORT_TOOLS = ["codemode", "tool-search"] as const;
const MCP_CONTROL_PATH = fileURLToPath(new URL("./subagent-mcp-control.ts", import.meta.url));

export interface AvailableTool {
  name: string;
  sourceInfo?: { source?: string; path?: string };
}

function parseSupportTools(raw: string | undefined): string[] {
  if (raw === undefined || raw === "") return [];
  const requested = raw.split(",");
  return requested.join(",") === MCP_SUPPORT_TOOLS
    .filter((tool) => requested.includes(tool))
    .join(",")
    ? requested.map((tool) => tool === "tool-search" ? "tool_search" : tool)
    : [];
}

export function isMcpControlTool(tool: AvailableTool): boolean {
  return tool.sourceInfo?.path === MCP_CONTROL_PATH;
}

/**
 * Resolve the initial active tool names for a profile-capability child.
 * Undefined preserves launches that do not opt into this private protocol.
 * Malformed private input fails closed to extension tools only.
 */
export function resolveProfileActiveTools(
  rawBuiltinTools: string | undefined,
  availableTools: readonly AvailableTool[],
  rawMcpSupportTools?: string,
  currentlyActiveTools: readonly string[] = [],
): string[] | null {
  if (rawBuiltinTools === undefined) return null;

  const requested = rawBuiltinTools === "" ? [] : rawBuiltinTools.split(",");
  const validRequest =
    requested.every((name) => PROFILE_BUILTIN_TOOLS.has(name)) &&
    new Set(requested).size === requested.length;
  const selectedBuiltins = validRequest ? requested : [];
  const supportTools = parseSupportTools(rawMcpSupportTools);
  const extensionTools = availableTools
    .filter((tool) => tool.sourceInfo?.source !== "builtin" && !isMcpControlTool(tool))
    .map((tool) => tool.name)
    .filter(Boolean);

  return [...new Set([
    ...selectedBuiltins,
    ...supportTools,
    ...currentlyActiveTools,
    ...extensionTools,
  ])];
}
