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
  /** "true" once the agent ran `flume agent done` (fl-g8xa): it no longer counts toward the cap; any launch or stage clears it. */
  done?: string;
  /** Why the agent's last restart did not bring it back (jbzp), on one line; removed once it runs. */
  restart_failed?: string;
}

/** The entry with its context as JSON-friendly fields: context_tokens a number, or null when none reported. */
export function withContext(e: Entry): Omit<
  Entry,
  "context_tokens" | "context_updated" | "staged_prompt" | "model" | "done" | "restart_failed"
> & {
  done: boolean;
  model: string | null;
  context_tokens: number | null;
  context_updated: string | null;
  staged_prompt: string | null;
  restart_failed: string | null;
} {
  const n = e.context_tokens === undefined ? Number.NaN : Number(e.context_tokens);
  const { context_session: _s, claude_session: _c, statusline_session: _l, ...rest } = e;
  return {
    ...rest,
    context_tokens: Number.isFinite(n) ? n : null,
    context_updated: e.context_updated ?? null,
    staged_prompt: e.staged_prompt ?? null,
    done: e.done === "true",
    model: e.model ?? null,
    restart_failed: e.restart_failed ?? null,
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

/** Set last_seen to now on an existing entry, keeping its other fields; never creates one. */
export function touchSeen(name: string, session?: string): void {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return;
  const e = readEntry(name);
  if (!e) return;
  const next: Entry = { ...e, last_seen: new Date().toISOString() };
  // Only a session ID that is safe in a file name is kept (fl-2b5x).
  if (session && /^[A-Za-z0-9_-]{1,100}$/.test(session)) next.claude_session = session;
  writeEntry(next);
}

/** What the process check found: a start time, none (no such process), or unknown (it could not run). */
export type Start = { start: string } | { none: true } | { unknown: true };

function psStart(pid: number): Start {
  const r = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (r.error || r.status === null) return { unknown: true };
  const t = String(r.stdout).trim();
  if (r.status === 0 && t !== "") return { start: t };
  // ps exits 1 with no output for a process that does not exist; anything else is a failure to ask.
  if (r.status === 1 && t === "" && String(r.stderr).trim() === "") return { none: true };
  return { unknown: true };
}

/**
 * When process `pid` started, as ps prints it (`ps -o lstart=`, which Linux and macOS share;
 * C locale so the text is stable), or undefined when there is no such process or ps cannot say.
 */
export function processStart(pid: number): string | undefined {
  const r = psStart(pid);
  return "start" in r ? r.start : undefined;
}

/** Whether an agent is running: yes, no, or unknown when the process check could not run (fl-6wzr). */
export type Liveness = "yes" | "no" | "unknown";

/**
 * The agent's liveness (fl-jhcr, fl-6wzr): the launcher process it recorded is alive and started
 * when it recorded (a reused process ID has another start time). Nothing else counts: no process
 * names, no pane contents. When the check cannot run (ps fails, any error) the answer is
 * unknown, never no.
 */
export function liveness(e: Entry | undefined): Liveness {
  const pid = Number(e?.launcher_pid);
  if (!e || !Number.isInteger(pid) || pid <= 0 || !e.launcher_start) return "no";
  try {
    const r = psStart(pid);
    if ("unknown" in r) return "unknown";
    return "start" in r && r.start === e.launcher_start ? "yes" : "no";
  } catch {
    return "unknown";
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
 * told (8ess). Entries of every workspace count, as workspaces can share a tmux server.
 */
export function otherAgentIn(name: string, pane: string): Entry | undefined {
  return listEntries().find((e) => e.name !== name && e.pane === pane && liveness(e) !== "no");
}

/** Record process `pid` as the agent's launcher. It runs, so a failed restart is over. */
export function setLauncher(name: string, pid: number): void {
  const e = readEntry(name);
  const start = processStart(pid);
  if (!e || start === undefined) return;
  const { restart_failed: _f, ...rest } = e;
  writeEntry({ ...rest, launcher_pid: String(pid), launcher_start: start });
}

/** Clear the launcher record, only when it is still `pid`'s (a forced launch may have replaced it). */
export function clearLauncher(name: string, pid: number): void {
  const e = readEntry(name);
  if (!e || e.launcher_pid !== String(pid)) return;
  const { launcher_pid: _p, launcher_start: _s, ...rest } = e;
  writeEntry(rest);
}
