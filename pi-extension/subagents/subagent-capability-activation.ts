import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import {
  SUBAGENT_BUILTIN_TOOLS_ENV,
  SUBAGENT_CAPABILITY_VERSION_ENV,
  SUBAGENT_MCP_SUPPORT_TOOLS_ENV,
} from "./subagent-protocol.ts";

export {
  SUBAGENT_BUILTIN_TOOLS_ENV,
  SUBAGENT_CAPABILITY_VERSION_ENV,
  SUBAGENT_MCP_SUPPORT_TOOLS_ENV,
} from "./subagent-protocol.ts";

import { isMcpControlTool, resolveProfileActiveTools, type AvailableTool } from "./capability-rules.ts";
export { resolveProfileActiveTools } from "./capability-rules.ts";

/**
 * Child-only activation control. The launcher places this extension after all
 * profile extensions so each checkpoint observes registrations made by their
 * handlers in the same event. It registers no tools and therefore cannot win
 * a tool-name collision.
 */
export default function (pi: ExtensionAPI) {
  let profileActivationEnabled = false;
  let observedToolSources = new Map<string, string | undefined>();

  function sourceIdentity(tool: AvailableTool): string | undefined {
    return tool.sourceInfo
      ? `${tool.sourceInfo.source ?? ""}\0${tool.sourceInfo.path ?? ""}`
      : undefined;
  }

  function rememberToolSources(tools: readonly AvailableTool[]) {
    observedToolSources = new Map(
      tools.map((tool) => [tool.name, sourceIdentity(tool)]),
    );
  }

  function activateInitialProfileTools() {
    const tools = pi.getAllTools();
    const requestedActiveTools = resolveProfileActiveTools(
      process.env[SUBAGENT_BUILTIN_TOOLS_ENV],
      tools,
      process.env[SUBAGENT_CAPABILITY_VERSION_ENV] === "2"
        ? process.env[SUBAGENT_MCP_SUPPORT_TOOLS_ENV]
        : undefined,
      pi.getActiveTools(),
    );
    profileActivationEnabled = requestedActiveTools !== null;
    rememberToolSources(tools);
    if (requestedActiveTools !== null) {
      pi.setActiveTools(requestedActiveTools);
    }
  }

  function activateNewProfileExtensionTools() {
    if (!profileActivationEnabled) return;
    const tools = pi.getAllTools();
    const activeTools = pi.getActiveTools();
    const active = new Set(activeTools);
    const additions = tools
      .filter((tool) => {
        if (
          tool.sourceInfo?.source === "builtin" ||
          isMcpControlTool(tool) ||
          active.has(tool.name)
        ) return false;
        const previousSource = observedToolSources.get(tool.name);
        return previousSource === undefined || previousSource.startsWith("builtin\0");
      })
      .map((tool) => tool.name);

    rememberToolSources(tools);
    if (additions.length > 0) {
      pi.setActiveTools([...new Set([...activeTools, ...additions])]);
    }
  }

  pi.on("session_start", activateInitialProfileTools);
  pi.on("resources_discover", activateNewProfileExtensionTools);
  pi.on("input", activateNewProfileExtensionTools);
  pi.on("before_agent_start", activateNewProfileExtensionTools);
  pi.on("agent_start", activateNewProfileExtensionTools);
  pi.on("turn_start", activateNewProfileExtensionTools);
  pi.on("context", activateNewProfileExtensionTools);
  pi.on("message_end", activateNewProfileExtensionTools);
  pi.on("tool_call", activateNewProfileExtensionTools);
  pi.on("tool_result", activateNewProfileExtensionTools);
  pi.on("tool_execution_end", activateNewProfileExtensionTools);
  pi.on("turn_end", activateNewProfileExtensionTools);
  pi.on("before_provider_request", activateNewProfileExtensionTools);
  pi.on("after_provider_response", activateNewProfileExtensionTools);
}
