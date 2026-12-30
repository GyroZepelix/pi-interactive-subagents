// Loaded by the target Pi CLI, not bare Node. This gives the cache helper the
// account's own SDK/package resolver without installing peers in the cache.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { accountSpawner, resolveAccountCapabilities } from "./agents.ts";

export default async function (pi: ExtensionAPI) {
  const dir = process.env.PI_SUBAGENT_RESOLVE;
  if (!dir) return;
  const selection = JSON.parse(readFileSync(join(dir, "request"), "utf8"));
  const { spawnable, ...capabilities } = selection;
  const { agents, diagnostics } = await resolveAccountCapabilities(capabilities);
  const spawning = spawnable?.length ? await accountSpawner() : undefined;
  const role = agents[0];
  // Diagnostics can include local paths and arbitrary package errors. Only
  // return an index into the caller's own selector list on failure.
  const index = diagnostics[0]?.field?.match(/^extensions\[(\d+)\]/)?.[1];
  const reserved = role?.extensionPaths.find(path => path.endsWith("/pi-extension/subagents/index.ts") && path !== spawning);
  const result = (spawnable?.length && !spawning) || reserved ? { delegation: false } : role ? {
    spawning, spawnable, extensions: role.extensionPaths.filter(path => path !== spawning), references: role.mcpServerReferences,
    support: role.mcpSupportTools, omitted: role.mcpServersUnavailable, required: role.requiredMcpServers,
  } : index !== undefined ? { extension: Number(index) } : {
    server: selection.mcpServers.findIndex((name: string) => diagnostics.some(d => d.message.includes(`server "${name}"`))),
  };
  writeFileSync(join(dir, "result"), JSON.stringify(result), { mode: 0o600, flag: "wx" });
  pi.on("session_start", (_event, ctx) => ctx.shutdown());
}
