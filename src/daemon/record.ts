import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { parseDocument, stringify } from "yaml";
import { flumeHome } from "../core/agents.ts";

export interface DaemonRecord {
  url: string;
  pid: number;
  root: string;
}

const DIR = ".flume";

/** The message of every command that needs a workspace and is run outside one (fl-m5j7). */
export const NO_WORKSPACE = "no flume workspace here: run flume init first";

const real = (p: string) => {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
};

/** Whether `ws` can be a workspace: it holds a `.flume/` that is not the home folder's agent registry. */
export function isWorkspace(ws: string): boolean {
  const f = join(ws, DIR);
  return existsSync(f) && real(f) !== real(flumeHome());
}

/**
 * The one workspace lookup (fl-m5j7), for every command: the nearest folder at or above `cwd` that
 * is a workspace; undefined when none.
 */
export function findWorkspace(cwd: string): string | undefined {
  let dir = resolve(cwd);
  for (;;) {
    if (isWorkspace(dir)) return dir;
    const up = dirname(dir);
    if (up === dir) return undefined;
    dir = up;
  }
}

export function readRecord(cwd: string): DaemonRecord | undefined {
  const ws = findWorkspace(cwd);
  if (!ws) return undefined;
  try {
    return JSON.parse(readFileSync(join(ws, DIR, "daemon.json"), "utf8")) as DaemonRecord;
  } catch {
    return undefined;
  }
}

/** Create `<ws>/.flume/` (with a .gitignore of `*`) when missing. */
export function ensureFlumeDir(ws: string): string {
  const dir = join(ws, DIR);
  mkdirSync(dir, { recursive: true });
  const ignore = join(dir, ".gitignore");
  if (!existsSync(ignore)) writeFileSync(ignore, "*\n");
  return dir;
}

/** The flat keys of `<ws>/.flume/config.yaml`; empty when the file is missing or not a mapping. */
function readConfig(ws: string): Record<string, unknown> {
  try {
    // Failsafe schema: every scalar stays a string (a root named `1.0` or `no` is still a path).
    const cfg = parseDocument(readFileSync(join(ws, DIR, "config.yaml"), "utf8"), {
      schema: "failsafe",
    }).toJS();
    return cfg && typeof cfg === "object" && !Array.isArray(cfg) ? cfg : {};
  } catch {
    return {};
  }
}

/** Whether `<ws>/.flume/config.yaml` says `agents: managed` (agent session management is on). */
export function agentsManaged(ws: string): boolean {
  return readConfig(ws).agents === "managed";
}

/** The most agents that are not done (fl-g8xa): `agents_max` in config.yaml, default 12; an invalid value is the default. */
export function agentsMax(ws: string | undefined): number {
  const v = ws ? readConfig(ws).agents_max : undefined;
  const n = typeof v === "string" && /^\d+$/.test(v) ? Number(v) : Number.NaN;
  return Number.isInteger(n) && n >= 1 ? n : 12;
}

/**
 * Whether agents launch with `--remote-control` (fl-x95s): `remote_control: true|false` in
 * `<ws>/.flume/config.yaml`; unset means on exactly when agents are managed.
 */
export function remoteControlOn(ws: string | undefined): boolean {
  if (!ws) return false;
  const v = readConfig(ws).remote_control;
  if (v === "true") return true;
  if (v === "false") return false;
  return agentsManaged(ws);
}

/** Context thresholds (fl-22rj) from `<ws>/.flume/config.yaml`; a missing or invalid value is the default. */
export interface ContextSettings {
  /** Tokens at which the agent is told it may be time to hand over. */
  notice: number;
  /** Tokens at which it is told to write the note now and is restarted after `restartMinutes`. */
  final: number;
  restartMinutes: number;
}

export function contextSettings(ws: string | undefined): ContextSettings {
  const cfg = ws ? readConfig(ws) : {};
  const num = (k: string, dflt: number) => {
    const v = Number(cfg[k]);
    return typeof cfg[k] === "string" && cfg[k] !== "" && Number.isFinite(v) && v >= 0 ? v : dflt;
  };
  return {
    notice: num("context_notice_tokens", 200_000),
    final: num("context_final_tokens", 250_000),
    restartMinutes: num("context_restart_minutes", 5),
  };
}

/** The saved task root from `<ws>/.flume/config.yaml`, as an absolute path; undefined when none. */
export function readConfigRoot(ws: string): string | undefined {
  const root = readConfig(ws).root;
  return typeof root === "string" ? resolve(ws, root) : undefined;
}

/** Save `root` in config.yaml, keeping other keys. A path inside the workspace is stored relative to it. */
export function saveConfigRoot(ws: string, root: string): void {
  const file = join(ensureFlumeDir(ws), "config.yaml");
  const cfg = readConfig(ws);
  const rel = root.startsWith(`${ws}/`) ? root.slice(ws.length + 1) : root;
  cfg.root = isAbsolute(rel) || rel ? rel : ".";
  writeFileSync(file, stringify(cfg));
}

export function writeRecord(ws: string, rec: DaemonRecord): void {
  writeFileSync(join(ensureFlumeDir(ws), "daemon.json"), `${JSON.stringify(rec)}\n`);
}

/** Remove the record, only when it is still ours. */
export function removeRecord(ws: string, pid: number): void {
  if (readRecord(ws)?.pid === pid) rmSync(join(ws, DIR, "daemon.json"), { force: true });
}
