import { getAgentDir, type ExtensionAPI, type ExtensionContext } from "@earendil-works/pi-coding-agent";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Type, type Static } from "typebox";
import { fingerprint } from "./authority.ts";
import { isProjectPath, storageRoots } from "./destinations.ts";

const helper = fileURLToPath(new URL("./workspace.py", import.meta.url));
const fields = {
  list: [], create: ["mode"], inspect: ["id"], adopt: ["id", "generation"], remove: ["id"],
  export: ["id", "patch", "artifacts"], ls: ["id", "path"], read: ["id", "path", "base64"],
  write: ["id", "path", "content", "base64", "executable", "version"], move: ["id", "path", "to", "version"],
  unlink: ["id", "path", "version"], mkdir: ["id", "path"], rmdir: ["id", "path"],
};
const params = Type.Object({
  action: Type.Union(Object.keys(fields).map(name => Type.Literal(name))),
  id: Type.Optional(Type.String({ description: "Managed workspace ID, required except list/create." })),
  mode: Type.Optional(Type.Union([Type.Literal("snapshot"), Type.Literal("empty")])),
  generation: Type.Optional(Type.String({ description: "From list, required for same-project adoption." })),
  path: Type.Optional(Type.String({ description: "Relative private file/directory, omit for root ls." })),
  to: Type.Optional(Type.String()), content: Type.Optional(Type.String()), base64: Type.Optional(Type.Boolean()),
  executable: Type.Optional(Type.Boolean()), version: Type.Optional(Type.String({ description: "From read, or 'new' to create." })),
  patch: Type.Optional(Type.Boolean()), artifacts: Type.Optional(Type.Array(Type.String())),
}, { additionalProperties: false });

type Request = Static<typeof params>;
type Context = Pick<ExtensionContext, "cwd" | "isProjectTrusted" | "sessionManager" | "hasUI" | "mode" | "ui">;

function main() {
  return !Object.keys(process.env).some(name => name.startsWith("PI_SUBAGENT_"));
}

function within(child: string, parent: string) {
  if (process.platform === "darwin") {
    child = child.normalize().toLowerCase();
    parent = parent.normalize().toLowerCase();
  }
  return child === parent || child.startsWith(parent + sep);
}

// Only normalize the platform's own temporary-directory aliases. Never
// canonicalize a redirected workspace or XDG subtree into a valid grant.
function local(path: string) {
  if (process.platform === "darwin" && /^\/(tmp|var)\//.test(path)) return "/private" + path;
  return path;
}

function scope(ctx: Context, nonce: string) {
  const cwd = local(ctx.cwd);
  const sessionId = ctx.sessionManager.getSessionId();
  if (!main() || !sessionId || !isProjectPath(cwd) || realpathSync(cwd) !== cwd) {
    throw new Error("Workspace requires a main session with a canonical project directory");
  }
  const stat = statSync(cwd, { bigint: true });
  const project = [cwd, `${stat.dev}:${stat.ino}`];
  const data = local(storageRoots().data);
  const piRoots = [join(homedir(), ".pi"), resolve(getAgentDir())];
  if (piRoots.some(path => within(cwd, local(path)))) throw new Error("Pi data is not a workspace project");
  const forbidden = [...piRoots, resolve(dirname(helper), "../..")];
  if (within(cwd, data) || within(data, cwd) || forbidden.some(path => within(data, local(path)))) {
    throw new Error("Workspace storage must be outside the project, package and Pi directories");
  }
  const session = fingerprint({ sessionId, project });
  return { data, cwd, project, session, owner: fingerprint({ nonce, session }), trusted: ctx.isProjectTrusted() === true };
}

type Caller = ReturnType<typeof scope>;

function invoke(caller: Caller, request: object, approval?: object) {
  const result = spawnSync("/usr/bin/python3", ["-I", "-S", "-B", helper], {
    cwd: "/", env: { PATH: "/usr/bin:/bin" }, encoding: "utf8", maxBuffer: 32 * 1024 * 1024,
    input: JSON.stringify({ caller: { ...caller, approval }, request }),
  });
  if (result.error || result.status !== 0) {
    throw new Error("Workspace helper unavailable or interrupted. Check /usr/bin/python3 (3.9+); inspect before retrying.");
  }
  const reply = JSON.parse(result.stdout);
  if (reply.error) throw new Error(reply.error);
  if (reply.export) reply.directory = join(caller.data, "exports", reply.id, reply.export);
  return reply;
}

/** A controller instance belongs to one active main session, not a session
 * file. A replacement process must list and explicitly adopt before use. */
export function workspaceController(active: Context, current = () => true) {
  const nonce = randomUUID();
  let pinned: Caller | undefined;
  type Window = (operation: () => unknown) => Promise<unknown>;
  const live = new Map<string, { pausedTree: string; pausedWriter: string; window: Window }>();
  function authorize(ctx: Context) {
    if (!current() || ctx.sessionManager !== active.sessionManager || ctx.cwd !== active.cwd) throw new Error("Inactive parent");
    const caller = scope(ctx, nonce);
    pinned ??= caller;
    if (caller.owner !== pinned.owner || caller.data !== pinned.data || caller.trusted !== active.isProjectTrusted()) {
      throw new Error("Workspace authority changed");
    }
    return caller;
  }
  return {
    async manage(ctx: Context, input: Request) {
      const request = structuredClone(input);
      if (!Object.hasOwn(fields, request.action) || Object.keys(request).some(k =>
        k !== "action" && !(fields[request.action as keyof typeof fields] as string[]).includes(k))) {
        throw new Error("Invalid workspace operation or fields");
      }
      const caller = authorize(ctx);
      const guest = request.id && live.get(request.id);
      if (guest && !["remove", "adopt"].includes(request.action)) {
        return guest.window(() => invoke({ ...authorize(ctx), ...guest }, request));
      }
      const reply = invoke(caller, request);
      if (!reply.confirm) return reply;
      if (request.action !== "adopt" || !ctx.hasUI || ctx.mode !== "tui" ||
          !(await ctx.ui.confirm("Take control across projects?", `Workspace ${reply.confirm.id}\nFrom: ${JSON.stringify(reply.confirm.from[0])}\nTo: ${JSON.stringify(caller.cwd)}\nThis grants file access, export and permanent removal.`))) {
        throw new Error("Cross-project adoption requires interactive user approval");
      }
      const current = authorize(ctx);
      if (!current.trusted || !main()) throw new Error("Workspace authority changed");
      return invoke(current, request, reply.confirm);
    },
    // Not model operations. One durable lease covers the entire tree. The
    // guest adapter must bracket every possible writer, including descendants,
    // and call stopped only after confirmed shutdown. Uncertainty retains it.
    start(ctx: Context, id: string) {
      const caller = authorize(ctx);
      const { tree, identity } = invoke(caller, { action: "start", id });
      const lease = (action: string, writer?: string) => invoke(authorize(ctx), { action, id, tree, writer });
      return {
        directory: join(caller.data, "workspaces", id, "workspace"), identity,
        beginWrite(window?: Window) {
          const { writer } = lease("begin");
          if (window) live.set(id, { pausedTree: tree, pausedWriter: writer, window });
          return () => {
            if (live.get(id)?.pausedWriter === writer) live.delete(id);
            return lease("end", writer);
          };
        },
        stopped(result: string) { return { result, ...lease("stop") }; },
      };
    },
  };
}

export function registerWorkspace(pi: ExtensionAPI) {
  if (!main()) return;
  let controller: ReturnType<typeof workspaceController> | undefined;
  pi.on("session_start", (_event, ctx) => {
    const next = workspaceController(ctx, () => controller === next);
    controller = next;
  });
  const guests = new Set<() => Promise<unknown>>();
  pi.on("session_shutdown", async () => {
    await Promise.allSettled([...guests].map(stop => stop()));
    controller = undefined;
  });
  pi.registerTool({
    name: "subagent_workspace", label: "Private workspace", parameters: params,
    description: "Manage private copies by ID, never the checkout. Create defaults to a trusted Git snapshot or empty scratch. " +
      "List before adopting. Read before write/move/unlink; use version 'new' for creation. Export a patch and/or selected files only on request. " +
      "Remove permanently deletes an inactive workspace including unexported work.",
    async execute(_id, args, _signal, _update, ctx) {
      try {
        if (!controller) throw new Error("No active main session");
        const details = await controller.manage(ctx, args);
        return { content: [{ type: "text", text: JSON.stringify(details) }], details };
      } catch (error) {
        const message = (error as Error).message;
        return { content: [{ type: "text", text: message }], details: { error: message }, isError: true };
      }
    },
  });
  return { guests, current: () => controller };
}
