// What Claude Code says about its own session (jyje): whether the agent is in a turn. It keeps a
// file for each running session, <config dir>/sessions/<pid>.json. Like the transcript, that is
// Claude Code's own file, not a documented interface: anything unexpected is "unknown", never an
// error.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * busy: in a turn. idle: the turn is over. shell: the turn is over and a background command still
 * runs. waiting: a permission prompt or a dialog is open. unknown: none of these, or no answer.
 */
const KNOWN = ["busy", "idle", "shell", "waiting"] as const;
export type ClaudeStatus = (typeof KNOWN)[number] | "unknown";

/** Each process's children, by process ID; empty when ps fails. */
function childrenByPid(): Map<number, number[]> {
  const r = spawnSync("ps", ["-A", "-o", "pid=", "-o", "ppid="], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const children = new Map<number, number[]>();
  if (r.status !== 0) return children;
  for (const line of r.stdout.split("\n")) {
    const [pid, parent] = line.trim().split(/\s+/).map(Number);
    if (pid && parent !== undefined) children.set(parent, [...(children.get(parent) ?? []), pid]);
  }
  return children;
}

/** What a session file says: the status, and when it began, in ms since 1970, where the file has that. */
export interface ClaudeState {
  status: ClaudeStatus;
  since?: number;
}

const configDir = () =>
  process.env.CLAUDE_CONFIG_DIR || join(process.env.HOME ?? homedir(), ".claude");
const sessionFile = (pid: number | string) => join(configDir(), "sessions", `${pid}.json`);
/** A launcher's start, as ps prints it, in whole seconds since 1970; NaN when it is no time. */
const startSeconds = (launcherStart: string) => Date.parse(launcherStart) / 1000;

/**
 * The state in a session file; undefined when an earlier process with the same ID left the file.
 * `since` is in whole seconds, as ps gives the launcher's start, so whole seconds are compared.
 */
function stateIn(file: string, since: number): ClaudeState | undefined {
  try {
    const s = JSON.parse(readFileSync(file, "utf8"));
    if (typeof s?.startedAt !== "number") return { status: "unknown" };
    if (Math.floor(s.startedAt / 1000) < since) return undefined;
    const status = KNOWN.find((k) => k === s.status) ?? "unknown";
    return typeof s.statusUpdatedAt === "number"
      ? { status, since: s.statusUpdatedAt }
      : { status };
  } catch {
    return { status: "unknown" };
  }
}

/**
 * The Claude Code that `flume agent` launched, its process ID and its status: the nearest process
 * below `launcher` that has a session file; undefined when there is none. `launcherStart` is the
 * launcher's start as ps prints it. Config dir: $CLAUDE_CONFIG_DIR, else ~/.claude.
 */
export function claudeProcess(
  launcher: number,
  launcherStart: string,
): { pid: number; status: ClaudeStatus } | undefined {
  const since = startSeconds(launcherStart);
  if (!Number.isInteger(launcher) || launcher <= 0 || !Number.isFinite(since)) return undefined;
  const children = childrenByPid();
  const seen = new Set([launcher]);
  // Level by level: a Set is walked in the order its members were added, also those added meanwhile.
  for (const pid of seen) {
    for (const child of children.get(pid) ?? []) seen.add(child);
    if (pid === launcher) continue;
    const file = sessionFile(pid);
    const state = existsSync(file) ? stateIn(file, since) : undefined;
    if (state) return { pid, status: state.status };
  }
  return undefined;
}

/** The status alone. */
export const claudeStatus = (launcher: number, launcherStart: string): ClaudeStatus =>
  claudeProcess(launcher, launcherStart)?.status ?? "unknown";

/**
 * The state of the Claude Code with process ID `pid`, from its one file, so that no process is started
 * (4e5c). Undefined without a file from after `launcherStart`: an ended session leaves its file, and it
 * may say idle for weeks.
 */
export function claudeStateOf(pid: string, launcherStart: string): ClaudeState | undefined {
  const since = startSeconds(launcherStart);
  const file = sessionFile(pid);
  return Number.isFinite(since) && existsSync(file) ? stateIn(file, since) : undefined;
}
