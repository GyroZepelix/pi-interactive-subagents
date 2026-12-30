import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

export function storageRoots(env = process.env, home = homedir()) {
  const root = (value: string | undefined, fallback: string) =>
    join(value && isAbsolute(value) ? value : join(home, fallback), "dgjalic/pi-interactive-subagents");
  return {
    config: root(env.XDG_CONFIG_HOME, ".config"),
    data: root(env.XDG_DATA_HOME, ".local/share"),
    cache: root(env.XDG_CACHE_HOME, ".cache"),
  };
}

export function isAlias(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(value);
}

export function isProjectPath(value: unknown): value is string {
  return typeof value === "string" && isAbsolute(value) && value !== "/" && resolve(value) === value &&
    value === value.trim() && !/[\x00-\x1f\x7f]/.test(value);
}

export type Destination = ({ type: "ssh"; connection: string; graceSeconds?: number } | { type: "sandbox"; image: string; allowedHosts?: string[] }) & {
  inheritSkills?: "none" | "all" | string[];
  /** Skill name -> explicitly approved sibling support directories. */
  support?: Record<string, string[]>;
};

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function names(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isAlias) && new Set(value).size === value.length;
}

function validDestination(value: unknown): value is Destination {
  if (!record(value) || (value.type !== "ssh" && value.type !== "sandbox")) return false;
  const field = value.type === "ssh" ? "connection" : "image";
  const { inheritSkills, support } = value;
  const grace = value.graceSeconds;
  return Object.keys(value).every(key => ["type", field, "inheritSkills", "support"].includes(key) ||
      (value.type === "ssh" && key === "graceSeconds") || (value.type === "sandbox" && key === "allowedHosts")) &&
    (value.allowedHosts === undefined || names(value.allowedHosts)) &&
    (grace === undefined || (typeof grace === "number" && Number.isSafeInteger(grace) && grace >= 5 && grace <= 86400)) &&
    isAlias(value[field]) &&
    (inheritSkills === undefined || inheritSkills === "none" || inheritSkills === "all" || names(inheritSkills)) &&
    (support === undefined || (record(support) && Object.entries(support).every(([name, dirs]) => isAlias(name) && names(dirs))));
}

/** No project, package, SSH or environment-driven host discovery. */
export function destination(alias: unknown): Destination {
  if (!isAlias(alias)) throw new Error("Invalid host alias");
  let value: unknown;
  try {
    const { config } = storageRoots();
    const path = join(config, "destinations.json");
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.uid !== process.getuid?.() || (stat.mode & 0o022) ||
        realpathSync(path) !== join(realpathSync(dirname(dirname(config))), "dgjalic/pi-interactive-subagents/destinations.json")) throw new Error();
    value = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new Error("Missing or unsafe user destinations.json");
  }
  if (!record(value) || !Object.hasOwn(value, alias)) throw new Error("Unknown host alias");
  if (!Object.entries(value).every(([name, host]) => isAlias(name) && validDestination(host))) {
    throw new Error("Invalid destinations.json grant");
  }
  return value[alias] as Destination;
}
