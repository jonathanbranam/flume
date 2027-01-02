import { spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseDocument, stringify } from "yaml";

/** One agent entry, ~/.flume/agents/<name>.yaml: a flat mapping of strings. */
export interface Entry {
  name: string;
  project: string;
  role: string;
  pane: string;
  /** The folder `flume agent` was last launched in (fl-dsny); absent on older entries. */
  folder?: string;
  /**
   * The workspace a never-launched agent was staged in, a real path (jvx5). Only there while the
   * entry has no `folder`: a launch writes that and removes this.
   */
  workspace?: string;
  created: string;
  last_launch: string;
  last_seen?: string;
  /** The `flume agent` launcher's process ID and start time while it runs (fl-jhcr); absent when not. */
  launcher_pid?: string;
  launcher_start?: string;
  /** Context use reported by `flume statusline` (fl-22rj): tokens, when, and the Claude session. */
  context_tokens?: string;
  context_updated?: string;
  context_session?: string;
  /** The agent's Claude Code session ID, sent with its commands (fl-2b5x); the daemon reads that transcript. */
  claude_session?: string;
  /** The session `flume statusline` last reported for (fl-hjfb); unlike context_session, a transcript read never sets it. */
  statusline_session?: string;
  /** The Claude model the agent was launched with (fl-878v); used again by every launch; not checked by flume. */
  model?: string;
  /** The first prompt a coordinator staged with `flume agent stage` (fl-dbja); used once by a launch. */
  staged_prompt?: string;
  /**
   * "true" for a flexible agent (ypqk): when it comes back, any pane will do, and its old one is not
   * kept for it. Absent: the agent keeps its place.
   */
  flexible?: string;
  /** "true" once `flume agent done` has ended the agent (fl-g8xa): its work is over, and its pane is free; any launch or stage clears it. */
  done?: string;
  /** Why the agent's last restart did not bring it back (jbzp), on one line; removed once it runs. */
  restart_failed?: string;
  /**
   * Why the last `flume agent done` (ypqk) or `flume agent stop` (k8yw) did not end the agent, on one
   * line; removed by the next launch or command. It means nothing once the agent has ended.
   */
  end_failed?: string;
  /** Why an accepted end or restart is not done yet, on one line (x8xw): there while flume goes on trying. */
  end_held?: string;
  /** How often the agent's wait for notifications ended and nothing of flume's had ended it (4e5c), and when last. */
  waits_lost?: string;
  wait_lost_at?: string;
  /** Claude Code's own process and the address of its inbox, sent with the agent's commands (4e5c). */
  claude_pid?: string;
  claude_inbox?: string;
  /** The agent that had this one started, and when it was (4e5c); a start by the human has no `started_by`. */
  started_by?: string;
  started_at?: string;
  /** The start or launch for which it is settled whether `started_by` hears of its end (4e5c). */
  end_seen?: string;
  /** The start of the idle time that `started_by` was told of (4e5c). */
  idle_told?: string;
}

/** What belongs to one session of an agent and goes with its next launch (4e5c). */
export function withoutSession(e: Entry): Entry {
  const {
    waits_lost: _w,
    wait_lost_at: _a,
    claude_pid: _p,
    claude_inbox: _i,
    idle_told: _t,
    ...rest
  } = e;
  return rest;
}

/**
 * What `end_seen` holds once it is settled whether `started_by` hears of the end (4e5c): the time of the
 * agent's last launch, or of its start when no launch followed that.
 */
export const lastStart = (e: Entry): { at: string; launched: boolean } =>
  e.started_at && !(Date.parse(e.last_launch) > Date.parse(e.started_at))
    ? { at: e.started_at, launched: false }
    : { at: e.last_launch, launched: true };

/** The entry with its context as JSON-friendly fields: context_tokens a number, or null when none reported. */
export function withContext(e: Entry): Omit<
  Entry,
  | "context_tokens"
  | "context_updated"
  | "staged_prompt"
  | "model"
  | "done"
  | "flexible"
  | "restart_failed"
  | "end_failed"
  | "end_held"
  | "waits_lost"
  | "wait_lost_at"
  | "started_by"
> & {
  done: boolean;
  flexible: boolean;
  model: string | null;
  context_tokens: number | null;
  context_updated: string | null;
  staged_prompt: string | null;
  restart_failed: string | null;
  end_failed: string | null;
  end_held: string | null;
  waits_lost: number;
  wait_lost_at: string | null;
  started_by: string | null;
} {
  const n = e.context_tokens === undefined ? Number.NaN : Number(e.context_tokens);
  const {
    // Flume's own notes, of no use to whoever reads the list.
    context_session: _s,
    claude_session: _c,
    statusline_session: _l,
    claude_pid: _p,
    claude_inbox: _i,
    started_at: _a,
    end_seen: _n,
    idle_told: _t,
    ...rest
  } = e;
  return {
    ...rest,
    context_tokens: Number.isFinite(n) ? n : null,
    context_updated: e.context_updated ?? null,
    staged_prompt: e.staged_prompt ?? null,
    done: e.done === "true",
    flexible: e.flexible === "true",
    model: e.model ?? null,
    restart_failed: e.restart_failed ?? null,
    end_failed: e.end_failed ?? null,
    end_held: e.end_held ?? null,
    waits_lost: Number(e.waits_lost) || 0,
    wait_lost_at: e.wait_lost_at ?? null,
    started_by: e.started_by ?? null,
  };
}

/** "123k" for a token count, "-" when there is none. */
export const tokensText = (n: number | null): string =>
  n === null ? "-" : `${Math.round(n / 1000)}k`;

export const flumeHome = () => join(process.env.HOME ?? homedir(), ".flume");
export const agentsDir = () => join(flumeHome(), "agents");
export const entryFile = (name: string) => join(agentsDir(), `${name}.yaml`);

/** The entry for `name`, or undefined when missing or unreadable. Failsafe schema: scalars stay strings. */
export function readEntry(name: string): Entry | undefined {
  try {
    const e = parseDocument(readFileSync(entryFile(name), "utf8"), { schema: "failsafe" }).toJS();
    return e && typeof e === "object" && !Array.isArray(e) ? (e as Entry) : undefined;
  } catch {
    return undefined;
  }
}

export function writeEntry(entry: Entry): void {
  mkdirSync(agentsDir(), { recursive: true });
  writeFileSync(entryFile(entry.name), stringify(entry));
}

/**
 * Set last_seen to now on an existing entry, and what `more` gives for it, keeping its other fields;
 * never creates one. The entry as it was.
 */
export function touchSeen(
  name: string,
  session?: string,
  more: (e: Entry) => Partial<Entry> = () => ({}),
): Entry | undefined {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return undefined;
  const e = readEntry(name);
  if (!e) return undefined;
  const next: Entry = { ...e, last_seen: new Date().toISOString(), ...more(e) };
  // Only a session ID that is safe in a file name is kept (fl-2b5x).
  if (session && /^[A-Za-z0-9_-]{1,100}$/.test(session)) next.claude_session = session;
  writeEntry(next);
  return e;
}

/** The largest process ID: ps refuses a whole list that holds a larger one. */
const MAX_PID = 2 ** 31 - 1;

/**
 * When each of the processes `pids` started, as ps prints it (`ps -o lstart=`, which Linux and macOS
 * share; C locale so the text is stable), from one ps call. One that does not exist is missing from
 * the answer; undefined when ps cannot say.
 */
function startsOf(pids: number[]): Map<number, string> | undefined {
  // Two -o: in one, a BSD ps reads what follows the first = as a heading.
  const r = spawnSync("ps", ["-o", "pid=", "-o", "lstart=", "-p", pids.join(",")], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  // ps exits 1 and says nothing when a process does not exist; anything else is a failure to ask.
  if (r.error || !(r.status === 0 || (r.status === 1 && String(r.stderr).trim() === "")))
    return undefined;
  const starts = new Map<number, string>();
  for (const line of String(r.stdout).split("\n")) {
    const [, pid, start] = /^\s*(\d+)\s+(\S.*?)\s*$/.exec(line) ?? [];
    if (pid && start) starts.set(Number(pid), start);
  }
  // It found one and told of none: not an answer.
  return r.status === 0 && starts.size === 0 ? undefined : starts;
}

/** When process `pid` started, as ps prints it, or undefined when there is no such process or ps cannot say. */
export const processStart = (pid: number): string | undefined => startsOf([pid])?.get(pid);

/** Whether an agent is running: yes, no, or unknown when the process check could not run (fl-6wzr). */
export type Liveness = "yes" | "no" | "unknown";

/** The process the agent's entry records as its launcher, if any. */
const launcherOf = (e: Entry | undefined): number | undefined => {
  const pid = Number(e?.launcher_pid);
  return Number.isInteger(pid) && pid > 0 && e?.launcher_start ? pid : undefined;
};

/**
 * Each agent's liveness (fl-jhcr, fl-6wzr), from one process check for all of them (dmqu): the
 * launcher process it recorded is alive and started when it recorded (a reused process ID has
 * another start time). Nothing else counts: no process names, no pane contents. When the check
 * cannot run (ps fails, any error) the answer is unknown, never no. With no launcher on record
 * nothing is checked.
 */
export function livenessOf<E extends Entry | undefined>(entries: E[]): Map<E, Liveness> {
  const pids = new Set(entries.map(launcherOf).filter((p) => p !== undefined && p <= MAX_PID));
  let starts: Map<number, string> | undefined;
  try {
    if (pids.size > 0) starts = startsOf([...pids] as number[]);
  } catch {}
  return new Map(
    entries.map((e) => {
      const pid = launcherOf(e);
      if (pid === undefined) return [e, "no"];
      if (!starts || !pids.has(pid)) return [e, "unknown"];
      return [e, starts.get(pid) === e?.launcher_start ? "yes" : "no"];
    }),
  );
}

/** One agent's liveness; for several, livenessOf asks once. */
export const liveness = (e: Entry | undefined): Liveness => livenessOf([e]).get(e) ?? "unknown";

/**
 * Whether the process that the agent's entry has as its launcher is there, without starting one to ask
 * (ze2a). One that took over its process ID counts as it: only for what the human is shown.
 */
export function launcherThere(e: Entry): boolean {
  const pid = launcherOf(e);
  if (pid === undefined) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM: it is there, and somebody else's.
    return (err as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Whether the agent is surely running; unknown is not running here (see liveness). */
export const isRunning = (e: Entry | undefined): boolean => liveness(e) === "yes";

/** Delete the agent's entry file; a failure is an Error naming the path (no stack trace owed). */
export function removeEntry(name: string): void {
  try {
    rmSync(entryFile(name), { force: true });
  } catch (e) {
    throw new Error(
      `cannot remove ${entryFile(name)}: ${(e as NodeJS.ErrnoException).code ?? (e as Error).message}`,
    );
  }
}

/** Every entry in agentsDir(), by name. */
export function listEntries(): Entry[] {
  let files: string[] = [];
  try {
    files = readdirSync(agentsDir()).filter((f) => f.endsWith(".yaml"));
  } catch {}
  return files
    .sort()
    .map((f) => readEntry(f.slice(0, -5)))
    .filter((e): e is Entry => e !== undefined);
}

/**
 * The other agent that is in `pane`: its entry saves the pane, and it is running or that cannot be
 * told (8ess). Entries of every workspace count, as workspaces can share a tmux server. `live` is
 * every entry with its liveness, for a caller that has asked already.
 */
export function otherAgentIn(
  name: string,
  pane: string,
  live: Map<Entry, Liveness> = livenessOf(listEntries()),
): Entry | undefined {
  return [...live].find(([e, l]) => e.name !== name && e.pane === pane && l !== "no")?.[0];
}

/** Record process `pid` as the agent's launcher. It runs, so a failed restart or end, or one that is held, is over. */
export function setLauncher(name: string, pid: number): void {
  const e = readEntry(name);
  const start = processStart(pid);
  if (!e || start === undefined) return;
  const { restart_failed: _r, end_failed: _e, end_held: _h, ...rest } = e;
  writeEntry({ ...rest, launcher_pid: String(pid), launcher_start: start });
}

/** Clear the launcher record, only when it is still `pid`'s (a forced launch may have replaced it). */
export function clearLauncher(name: string, pid: number): void {
  const e = readEntry(name);
  if (!e || e.launcher_pid !== String(pid)) return;
  const { launcher_pid: _p, launcher_start: _s, ...rest } = e;
  writeEntry(rest);
}
