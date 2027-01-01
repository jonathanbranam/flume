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

/**
 * The status in a session file; undefined when an earlier process with the same ID left the file.
 * `since` is in whole seconds, as ps gives the launcher's start, so whole seconds are compared.
 */
function statusIn(file: string, since: number): ClaudeStatus | undefined {
  try {
    const s = JSON.parse(readFileSync(file, "utf8"));
    if (typeof s?.startedAt !== "number") return "unknown";
    if (Math.floor(s.startedAt / 1000) < since) return undefined;
    return KNOWN.find((k) => k === s.status) ?? "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * The status of the Claude Code that `flume agent` launched: of the nearest process below
 * `launcher` that has a session file. `launcherStart` is the launcher's start as ps prints it.
 * Config dir: $CLAUDE_CONFIG_DIR, else ~/.claude.
 */
export function claudeStatus(launcher: number, launcherStart: string): ClaudeStatus {
  const since = Date.parse(launcherStart) / 1000;
  if (!Number.isInteger(launcher) || launcher <= 0 || !Number.isFinite(since)) return "unknown";
  const base = process.env.CLAUDE_CONFIG_DIR || join(process.env.HOME ?? homedir(), ".claude");
  const children = childrenByPid();
  const seen = new Set([launcher]);
  // Level by level: a Set is walked in the order its members were added, also those added meanwhile.
  for (const pid of seen) {
    for (const child of children.get(pid) ?? []) seen.add(child);
    if (pid === launcher) continue;
    const file = join(base, "sessions", `${pid}.json`);
    const status = existsSync(file) ? statusIn(file, since) : undefined;
    if (status) return status;
  }
  return "unknown";
}
