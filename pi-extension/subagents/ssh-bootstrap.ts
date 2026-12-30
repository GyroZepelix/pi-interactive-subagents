import { capabilityArgs } from "./capability-rules.ts";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { posix } from "node:path";
import { MAX_CONTROL_BYTES, MAX_INFERENCE_BYTES } from "./pi-control.ts";
import { isQuestionId } from "./question-protocol.ts";
import { isAlias } from "./destinations.ts";
import type { Asset } from "./portable.ts";
import { shellEscape } from "./tmux.ts";

// Closed dependency graph for the controls and read-only resolver, not the package,
// launching user's agent directory or any executable discovered on the host.
const runtimeFiles = [
  "ssh-cache.mjs", "capability-rules.ts", "subagent-runtime-control.ts", "subagent-capability-activation.ts",
  "activity.ts", "mcp-config.ts", "pi-control-binding.ts", "pi-control.ts",
  "question-protocol.ts", "session-header.ts", "subagent-protocol.ts",
  "ssh-resolve.ts", "agents.ts", "destinations.ts", "agy.ts", "tmux.ts", "subagent-mcp-control.ts",
  "human-control.ts", "ssh-target.ts", "ssh-owner.ts", "inference.ts",
];
const prerequisites = new Map([["grep", "rg"], ["find", "fd"], ["powershell", "pwsh"], ["bash", "bash"]]);
const hash = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");

export const sshOptions = [
  "-a", "-x", "-oBatchMode=yes", "-oStrictHostKeyChecking=yes", "-oClearAllForwardings=yes",
  "-oControlPath=none", "-oPermitLocalCommand=no", "-oConnectTimeout=10",
];

export class SshCapabilityError extends Error {}

export function bootstrapCommand() {
  const loader = readFileSync(new URL("./ssh-loader.mjs", import.meta.url), "utf8");
  return `exec node --input-type=module -e ${shellEscape(loader)}`;
}

// Bound a reply before JSON parsing, including an unterminated line from a
// faulty helper. At most one poll is in flight on each SSH connection.
async function* replies(output: AsyncIterable<Buffer>) {
  let chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of output) {
    let start = 0;
    while (start < chunk.length) {
      const end = chunk.indexOf(10, start);
      const slice = chunk.subarray(start, end === -1 ? chunk.length : end);
      length += slice.length;
      if (length > MAX_INFERENCE_BYTES + 2 * MAX_CONTROL_BYTES) throw new Error("Oversized SSH reply");
      chunks.push(slice);
      if (end === -1) break;
      yield new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
      chunks = [];
      length = 0;
      start = end + 1;
    }
  }
}

/** Only pass material captured together at the authorized resolution boundary.
 * Hold both pins until the target user holds shared locks on both directories.
 * Remote paths are for target-side argv only, never local filesystem inputs. */
export async function stageSshAssets(
  connection: string, skills: { names: string[]; files: Asset[] }, builtinTools: string[],
  content: Map<string, Buffer>, signal?: AbortSignal, identity?: { endpoint?: string },
) {
  if (!isAlias(connection)) throw new Error("Invalid SSH alias");
  signal?.throwIfAborted();
  const runtime = runtimeFiles.map(path => {
    const bytes = readFileSync(new URL(path, import.meta.url));
    const sha256 = hash(bytes);
    content.set(sha256, bytes);
    return { path, sha256, executable: false };
  });
  const requires = builtinTools.flatMap(tool => prerequisites.get(tool) ?? []);
  const request = { version: 1, requires, runtime, skills: skills.files };
  const expected = ["runtime-" + hash(JSON.stringify(runtime)), "skills-" + hash(JSON.stringify(skills.files))];
  const ssh = spawn("ssh", [
    "-T", ...sshOptions, "--", connection, bootstrapCommand(),
  ], { stdio: ["pipe", "pipe", "ignore"], env: {
    PATH: process.env.PATH, HOME: process.env.HOME, SSH_AUTH_SOCK: process.env.SSH_AUTH_SOCK,
  } });
  const closed = new Promise<boolean>(resolve => {
    ssh.once("error", () => resolve(false));
    ssh.once("close", code => resolve(code === 0));
  });
  const stop = () => { ssh.kill(); };
  const timeout = setTimeout(stop, 60_000);
  signal?.addEventListener("abort", stop, { once: true });
  ssh.stdin.on("error", stop);
  const input = replies(ssh.stdout);
  const send = (value: unknown) => ssh.stdin.write(JSON.stringify(value) + "\n");
  const fail = () => new Error("SSH bootstrap failed: check noninteractive SSH, Linux, Node, prerequisites and private cache");
  const receive = async () => {
    const { value } = await input.next();
    if (!value) throw fail();
    let message;
    try { message = JSON.parse(value); } catch { throw fail(); }
    if (["pi", "tmux", "flock", ...requires].includes(message?.error)) {
      throw new Error(`Missing or incompatible target prerequisite: ${message.error}`);
    }
    if (!message || typeof message !== "object") throw fail();
    return message;
  };
  const sent: string[] = [];
  function encoded(id: string) {
    const bytes = content.get(id);
    if (!bytes) throw fail();
    sent.push(id);
    return bytes.toString("base64");
  }
  try {
    let endpoint: string | undefined;
    if (identity) {
      send({ identify: 1, create: !identity.endpoint });
      endpoint = (await receive()).endpoint;
      if (!isQuestionId(endpoint) || (identity.endpoint && endpoint !== identity.endpoint)) {
        throw new Error("SSH destination identity changed");
      }
    }
    send(request);
    let reply = await receive();
    if (reply.helper === runtime[0].sha256) {
      send(encoded(reply.helper));
      reply = await receive();
    }
    const need = reply.need;
    if (!Array.isArray(need) || need.length > content.size || new Set(need).size !== need.length) throw fail();
    if (need.length) send(need.map(encoded));
    const { ready, root, versions, pi, tmux } = await receive();
    if (ready !== 1 || JSON.stringify(versions) !== JSON.stringify(expected) ||
        typeof root !== "string" || !posix.isAbsolute(root) || posix.normalize(root) !== root ||
        /[\x00-\x1f\x7f]/.test(root) || !root.endsWith("/dgjalic/pi-interactive-subagents/ssh-v1") ||
        !/^1\.\d+\.\d+$/.test(pi) || !/^tmux \d+\.\d+[a-z]?$/.test(tmux) || signal?.aborted) throw fail();
    const [runtimeDir, skillDir] = expected.map(name => posix.join(root, name));
    const controlArgs = [...capabilityArgs(runtimeDir, "probe"),
      ...skills.names.flatMap(name => ["--skill", posix.join(skillDir, name, "SKILL.md")])];
    return {
      runtimeDir, skillDir, controlArgs, sent, pi, tmux, closed, endpoint, send, receive, stop,
      async select(selection: { extensions: { package: string }[]; mcpServers: string[]; requiredMcpServers: string[] }) {
        const timer = setTimeout(stop, 30000);
        try {
          send({ op: "select", selection });
          const reply = await receive();
          if (reply.delegation === false) throw new SshCapabilityError("Unavailable or reserved target spawning extension");
          const name = selection.extensions[reply.extension]?.package;
          if (name) throw new SshCapabilityError("Unavailable target extension: " + name);
          if (Number.isInteger(reply.server)) throw new SshCapabilityError(
            "Unavailable target MCP: " + (selection.mcpServers[reply.server] ?? "invalid configuration"));
          if (!Array.isArray(reply.omitted) || reply.omitted.some((s: string) =>
            !selection.mcpServers.includes(s) || selection.requiredMcpServers.includes(s))) {
            throw new SshCapabilityError("Target capability resolution failed");
          }
          return reply.omitted as string[];
        } finally { clearTimeout(timer); }
      },
      async release() {
        ssh.stdin.end('"release"\n');
        const deadline = setTimeout(stop, 5000);
        try { if (!await closed) throw fail(); } finally { clearTimeout(deadline); }
      },
    };
  } catch (error) {
    stop();
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", stop);
  }
}
