import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { isMap, parseDocument } from "yaml";
import { type Entry, flumeHome } from "../core/agents.ts";

export interface DaemonRecord {
  url: string;
  pid: number;
  root: string;
}

const DIR = ".flume";

/** The message of every command that needs a workspace and is run outside one (fl-m5j7). */
export const NO_WORKSPACE = "no flume workspace here: run flume init first";

/** `p` with symbolic links resolved; as it is when it does not exist. */
export const real = (p: string) => {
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

/**
 * The workspace an agent belongs to (jvx5), as a real path: that of the folder it was last launched
 * in, else the one it was staged in, if that still is a workspace; undefined when not known.
 */
export function workspaceOf(entry: Entry): string | undefined {
  const launched = entry.folder ? findWorkspace(entry.folder) : undefined;
  if (launched) return real(launched);
  return entry.workspace && isWorkspace(entry.workspace) ? real(entry.workspace) : undefined;
}

/** Whether the agent is known to belong to `ws`: what a daemon does by itself is only for these. */
export function isOwn(ws: string | undefined, entry: Entry): boolean {
  return ws !== undefined && workspaceOf(entry) === real(ws);
}

/**
 * Why a command run in `ws` must leave the agent alone (jvx5): it is known to belong to another
 * workspace. Undefined when it is this one's, is not known, or has no entry.
 */
export function foreignRefusal(ws: string, entry: Entry | undefined): string | undefined {
  const its = entry && workspaceOf(entry);
  if (!its || its === real(ws)) return undefined;
  return `agent '${entry.name}' belongs to the workspace ${its}, not to this one (${real(ws)}). Nothing was done; run the command there.`;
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

/** Why `<ws>/.flume/config.yaml` cannot be read as fields; undefined when it can, or there is none. */
export function configProblem(ws: string): string | undefined {
  const file = join(ws, DIR, "config.yaml");
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (e) {
    const { code, message } = e as NodeJS.ErrnoException;
    return code === "ENOENT" ? undefined : `cannot read ${file}: ${message}`;
  }
  const doc = parseDocument(text, { schema: "failsafe" });
  const fields = doc.errors.length === 0 && (doc.contents === null || isMap(doc.contents));
  return fields ? undefined : `cannot read ${file} as fields`;
}

/**
 * Whether the daemon pushes the tasks repo (fl-ecce): only with no `push_tasks_repo` line or a true
 * one. Anything flume cannot read means no, with `why`: a push publishes and cannot be taken back.
 */
export function pushSetting(ws: string): { on: boolean; why?: string } {
  const problem = configProblem(ws);
  if (problem) return { on: false, why: problem };
  const value = readConfig(ws).push_tasks_repo;
  const word = value === undefined ? "true" : String(value).toLowerCase();
  if (word === "true" || word === "false") return { on: word === "true" };
  const file = join(ws, DIR, "config.yaml");
  return { on: false, why: `push_tasks_repo in ${file} must be true or false, not '${value}'` };
}

/** Whether flume may wake agents through Claude Code's inbox (4e5c): only with `notify_through_inbox: true`. */
export const notifyThroughInbox = (ws: string): boolean =>
  String(readConfig(ws).notify_through_inbox).toLowerCase() === "true";

/** For how many minutes a notification may be unread before the human is told (4e5c): `notification_overdue_minutes`, default 15; an invalid value is the default. */
export function notificationOverdueMinutes(ws: string): number {
  const v = readConfig(ws).notification_overdue_minutes;
  const n = typeof v === "string" && v !== "" ? Number(v) : Number.NaN;
  return Number.isFinite(n) && n >= 0 ? n : 15;
}

/** Whether `<ws>/.flume/config.yaml` has a `push_tasks_repo` line. */
export function hasPushSetting(ws: string): boolean {
  return readConfig(ws).push_tasks_repo !== undefined;
}

/** Set one key in `<ws>/.flume/config.yaml`, keeping the other lines as they are. */
export function setConfig(ws: string, key: string, value: string | boolean): void {
  const file = join(ensureFlumeDir(ws), "config.yaml");
  const text = existsSync(file) ? readFileSync(file, "utf8") : "";
  const doc = parseDocument(text);
  // flume init, the one caller, refuses a file that configProblem cannot read.
  doc.set(key, value);
  writeFileSync(file, String(doc));
}

/**
 * The setting `daemon_port` (fl-vfyf): the port the daemon listens on. Unset gives neither field;
 * a value that is not a port number gives `problem`.
 */
export function daemonPort(ws: string | undefined): { port?: number; problem?: string } {
  const value = ws ? readConfig(ws).daemon_port : undefined;
  if (ws === undefined || value === undefined || value === "") return {};
  const port = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : 0;
  if (port >= 1 && port <= 65535) return { port };
  const file = join(ws, DIR, "config.yaml");
  return { problem: `daemon_port in ${file} is not a port number (1 to 65535): '${value}'` };
}

/**
 * The setting `ui_url` (fl-vfyf): the address the human opens the UI at, as written. Unset gives
 * neither field; one that is not an http or https address of a host, with no path, gives `problem`.
 */
export function uiUrlSetting(ws: string | undefined): {
  url?: URL;
  text?: string;
  problem?: string;
} {
  const value = ws ? readConfig(ws).ui_url : undefined;
  if (ws === undefined || value === undefined || value === "") return {};
  if (typeof value === "string" && /^https?:\/\/[^/?#@\\]+\/?$/i.test(value)) {
    try {
      return { url: new URL(value), text: value };
    } catch {}
  }
  const file = join(ws, DIR, "config.yaml");
  return {
    problem: `ui_url in ${file} is not an address like https://name.example or http://name:8080: '${value}'`,
  };
}

/** The one other host name the daemon answers: that of `ui_url`, in lower case. */
export function uiHost(ws: string | undefined): string | undefined {
  return uiUrlSetting(ws).url?.hostname;
}

/**
 * The address of the UI to give the human, with no trailing slash: `ui_url`, with `:daemon_port`
 * added when it names no port and `daemon_port` is not 80 or 443. Undefined when `ui_url` is not set
 * or cannot be read.
 */
export function uiAddress(ws: string | undefined): string | undefined {
  const { url, text } = uiUrlSetting(ws);
  if (!url || !text) return undefined;
  const address = text.replace(/\/$/, "");
  // A port written in ui_url is used as written (URL would drop :80 and :443).
  if (/:\d+$/.test(address)) return address;
  const { port } = daemonPort(ws);
  return port === undefined || port === 80 || port === 443 ? address : `${address}:${port}`;
}

/** Whether `<ws>/.flume/config.yaml` says `agents: managed` (agent session management is on). */
export function agentsManaged(ws: string): boolean {
  return readConfig(ws).agents === "managed";
}

/** The most agents that hold a place (fl-g8xa, ypqk): they run, or are being started: `agents_max` in config.yaml, default 12; an invalid value is the default. */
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
  const rel = root.startsWith(`${ws}/`) ? root.slice(ws.length + 1) : root;
  setConfig(ws, "root", isAbsolute(rel) || rel ? rel : ".");
}

export function writeRecord(ws: string, rec: DaemonRecord): void {
  writeFileSync(join(ensureFlumeDir(ws), "daemon.json"), `${JSON.stringify(rec)}\n`);
}

/** Remove the record, only when it is still ours. */
export function removeRecord(ws: string, pid: number): void {
  if (readRecord(ws)?.pid === pid) rmSync(join(ws, DIR, "daemon.json"), { force: true });
}
