import {
  createMcpExtension,
  type ExtensionAPI,
  type LoadedMcpConfig,
} from "@earendil-works/pi-coding-agent";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { verifyMcpServerReferences } from "./mcp-config.ts";
import {
  parseMcpServerReferences,
  SUBAGENT_CAPABILITY_VERSION_ENV,
  SUBAGENT_MCP_REFERENCES_ENV,
} from "./subagent-protocol.ts";

const EMPTY_MCP_CONFIG: LoadedMcpConfig = {
  servers: [],
  errors: [],
};

/**
 * Protected child-only MCP control. It never asks Pi to discover ambient files:
 * only exact, digest-pinned entries from the parent capability channel are registered.
 */
export default function (pi: ExtensionAPI) {
  if (process.env[SUBAGENT_CAPABILITY_VERSION_ENV] !== "2") {
    throw new Error("Filtered MCP control requires capability protocol version 2");
  }
  const references = parseMcpServerReferences(process.env[SUBAGENT_MCP_REFERENCES_ENV]);
  if (!references || references.length === 0) {
    throw new Error("Filtered MCP control requires a non-empty canonical capability reference set");
  }

  const verified = verifyMcpServerReferences(references);
  if ("errors" in verified) {
    throw new Error(`Filtered MCP capability preflight failed: ${verified.errors.join("; ")}`);
  }

  for (const server of verified.servers) {
    pi.registerMcpServer(server.name, server.config);
  }

  const loaded = createMcpExtension({ loadConfig: () => EMPTY_MCP_CONFIG })(pi);
  if (process.env.PI_SUBAGENT_DIRECT !== undefined) {
    // Pi starts MCP connections asynchronously. Wait for actual registration
    // without activating indirect tools. Only this registering extension may
    // unregister an unavailable optional server. Pin omissions across replay.
    pi.on("session_start", async () => {
      const file = process.env.PI_SUBAGENT_SESSION + ".omitted";
      const required = new Set(process.env.PI_SUBAGENT_REQUIRED_MCP?.split(","));
      const path = fileURLToPath(import.meta.url);
      const pending = new Set(references.map(ref => ref.name));
      const end = Date.now() + 10000;
      do {
        const tools = pi.getAllTools();
        for (const name of pending) {
          const prefix = "mcp__" + name.replaceAll("-", "_") + "__";
          if (tools.some(tool => tool.name.startsWith(prefix) && tool.sourceInfo.path === path)) pending.delete(name);
        }
        if (!pending.size) break;
        await delay(50);
      } while (Date.now() < end);
      if ([...pending].some(name => required.has(name))) return;
      for (const name of pending) pi.unregisterMcpServer(name);
      const omitted = JSON.stringify([...pending]);
      if (!existsSync(file)) writeFileSync(file, omitted, { mode: 0o600, flag: "wx" });
      else if (readFileSync(file, "utf8") !== omitted) return;
      process.env.PI_SUBAGENT_MCP_READY = "1";
    });
  }
  return loaded;
}
