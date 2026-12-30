import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { runtimeRoot } from "./pi-control-binding.ts";
import { readNameRegistry, resolveNameInRegistry, type GuestNameRegistryEntry } from "./session.ts";

export type GuestRequest = {
  agent: string; name?: string; task: string; model?: string; cwd?: string; profileFrom?: string;
};
export type ChildSlot = {
  notify(message: { customType: string; content: string }): void;
  steer?: (message: string) => Promise<unknown>;
};

// A fresh private endpoint per *parent*, never mounted in the guest. The
// requesting model supplies neither lineage, registry, token nor destination.
// A launch keeps its response open for questions and one terminal result.
export async function guestBranch(options: {
  registry: string; cap?: number; signal: AbortSignal;
  authorize(): Promise<void>;
  list(profileFrom?: string): Promise<string[]>;
  start(params: GuestRequest, slot: ChildSlot, saved?: GuestNameRegistryEntry): Promise<unknown>;
}) {
  const dir = mkdtempSync(join(runtimeRoot(process.env.XDG_RUNTIME_DIR ?? "", true), "d-"));
  const socket = join(dir, "children");
  const children = new Map<string, ChildSlot>();
  const drained = Promise.withResolvers<void>();
  let closed = false;
  function release(name: string) {
    children.delete(name);
    if (closed && !children.size) drained.resolve();
  }
  const server = createServer(async (req, res) => {
    const reply = (value: unknown) => res.end(JSON.stringify(value) + "\n");
    const say = (text: string) => reply({ content: [{ type: "text", text }] });
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const data of req) {
        body += data;
        if (body.length > 8 * 1024 * 1024) throw Error("Oversized delegation");
      }
      const { tool, args } = JSON.parse(body);
      if (!args || typeof args !== "object" || Array.isArray(args) || "host" in args || "workspace" in args ||
          Object.values(args).some(v => typeof v !== "string")) throw Error("Cannot change sandbox or workspace");
      await options.authorize();
      if (closed) throw Error("Parent ended");
      if (tool === "subagents_list") return say(JSON.stringify(await options.list(args.profileFrom)));
      let params: GuestRequest;
      let saved: GuestNameRegistryEntry | undefined;
      if (tool === "subagent_message") {
        const name = args.name?.trim();
        if (!name || !args.message?.trim() || Object.keys(args).length !== 2) throw Error("Invalid message");
        const child = children.get(name);
        if (child) {
          if (!child.steer) throw Error("Child is starting or stopping");
          return reply(await child.steer(args.message));
        }
        const entry = resolveNameInRegistry(options.registry, name);
        if (!entry || !("harness" in entry) || entry.harness !== "sandbox") throw Error("Unknown sandbox child");
        saved = entry;
        params = { agent: entry.agent, task: args.message, name, model: entry.model ?? undefined, profileFrom: entry.profileFrom ?? undefined, cwd: entry.cwd ?? undefined };
      } else if (tool === "subagent" && args.agent?.trim() && args.task?.trim()) {
        params = { agent: args.agent, task: args.task, name: args.name?.trim(), model: args.model,
          profileFrom: args.profileFrom, cwd: args.cwd };
      } else throw Error("Invalid delegation");
      const names = readNameRegistry(options.registry);
      const taken = (name: string) => children.has(name) || (!saved && Object.hasOwn(names, name));
      let name = params.name ?? params.agent;
      if (params.name === undefined) {
        for (let i = 2; taken(name); i++) name = `${params.agent}-${i}`;
      }
      if (!name || taken(name)) throw Error("Missing or duplicate sandbox child name");
      if (options.cap !== undefined && children.size >= options.cap) throw Error("Subagent concurrency limit reached");
      const slot: ChildSlot = {
        notify(message) {
          if (message.customType === "subagent_result") {
            release(name);
            reply(message);
          } else if (!res.destroyed) res.write(JSON.stringify(message) + "\n");
        },
      };
      // Reserve before yielding. The VM lease covers pending admissions too.
      children.set(name, slot);
      try {
        const result = await options.start({ ...params, name }, slot, saved);
        if (slot.steer) res.write(JSON.stringify(result) + "\n");
        else reply(result);
      } finally { if (!slot.steer) release(name); }
    } catch (error) { say((error as Error).message); }
  });
  function close() {
    if (!closed) {
      closed = true;
      server.close();
      server.closeAllConnections();
      rmSync(dir, { recursive: true });
      if (!children.size) drained.resolve();
    }
    return drained.promise;
  }
  try {
    await once(server.listen(socket), "listening");
    options.signal.throwIfAborted();
    options.signal.addEventListener("abort", close, { once: true });
    return {
      socket,
      hasChildren: () => children.size > 0,
      close() { options.signal.removeEventListener("abort", close); return close(); },
    };
  } catch (error) { void close(); throw error; }
}
