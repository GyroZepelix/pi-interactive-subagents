import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { storageRoots } from "../../../pi-extension/subagents/destinations.ts";
import { prepareSshAssets } from "../../../pi-extension/subagents/index.ts";

export const marker = "PRIVATE-A6-MARKER";
export const late = "lazy-version-one";
export const source = fileURLToPath(new URL("../../../pi-extension/subagents/", import.meta.url));

export function fixture(connection: string) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "a6-")));
  const env = { ...process.env };
  const cwd = join(root, "project");
  const agentDir = join(root, "agent");
  const catalog = join(agentDir, "agents");
  process.env.PI_CODING_AGENT_DIR = agentDir;
  process.env.XDG_CONFIG_HOME = join(root, "config");
  const { config } = storageRoots();
  const skills = join(catalog, ".pi/skills");
  for (const dir of [cwd, config, catalog, ...["one", "two", "shared"].map(name => join(skills, name))]) {
    mkdirSync(dir, { recursive: true });
  }
  const ctx = { cwd, isProjectTrusted: () => false };
  const params = { agent: "reader", host: "lab", task: marker };
  const grant = (alias: string) => writeFileSync(join(config, "destinations.json"),
    JSON.stringify({ lab: { type: "ssh", connection: alias, support: { one: ["shared"] } } }));
  grant(connection);
  const role = (tools: string) => writeFileSync(join(catalog, "reader.md"),
    `---\nname: reader\nskills: [one, two]\nbuiltin-tools: [${tools}]\n---\n${marker}\n`);
  role("read");
  writeFileSync(join(agentDir, "APPEND_SYSTEM.md"), marker);
  writeFileSync(join(agentDir, "auth.json"), JSON.stringify({ synthetic: marker }));
  for (const name of ["one", "two"]) writeFileSync(join(skills, name, "SKILL.md"),
    `---\nname: ${name}\ndescription: read ../shared/helper\n---\nUse this skill.\n`);
  writeFileSync(join(skills, "shared/helper"), "shared");
  writeFileSync(join(skills, "one/run.sh"), "#!/bin/sh\nexit 0\n", { mode: 0o700 });
  const update = (value: string) => writeFileSync(join(skills, "one/late"), value);
  update(late);
  const pins = new Set<Awaited<ReturnType<typeof prepareSshAssets>>["assets"]>();
  async function prepare(saved?: Awaited<ReturnType<typeof prepareSshAssets>>["launch"]) {
    const result = await prepareSshAssets(ctx, params, saved);
    pins.add(result.assets);
    return result;
  }
  async function release(pin: Awaited<ReturnType<typeof prepareSshAssets>>["assets"]) {
    pins.delete(pin);
    await pin.release();
  }
  async function nextRuntime() {
    // Change a private copy only. Never edit the checked-out/installed extension.
    const dir = join(root, "runtime");
    cpSync(source, dir, { recursive: true });
    // The local staging copy imports Pi via destination validation. Resolve
    // the same peers as the worktree without adding them to the SSH bundle.
    symlinkSync(join(source, "../../node_modules"), join(root, "node_modules"), "dir");
    const path = join(dir, "activity.ts");
    writeFileSync(path, readFileSync(path, "utf8") + "\n// second runtime\n");
    const { stageSshAssets } = await import(pathToFileURL(join(dir, "ssh-bootstrap.ts")).href);
    return async () => {
      const pin = await stageSshAssets(connection, { names: [], files: [] }, ["read"], new Map());
      pins.add(pin);
      return pin;
    };
  }
  return { root, skills, grant, role, update, prepare, release, nextRuntime,
    async cleanup() {
      try { await Promise.all([...pins].map(release)); } finally {
        process.env = env;
        rmSync(root, { force: true, recursive: true });
      }
    },
  };
}
