// tmux helpers shared by the agent launcher (fl-macf) and session management (fl-kwv4).
import { spawnSync } from "node:child_process";

/** Run tmux; its standard output, or undefined when it fails or is missing. */
export function tmux(args: string[]): string | undefined {
  const r = spawnSync("tmux", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return r.status === 0 ? r.stdout : undefined;
}

export interface Pane {
  /** The pane's own process (usually its shell). */
  pid: number;
  /** The @flume_agent pane option, "" when unset. */
  tag: string;
}

/** pane id -> its process and agent tag, from one tmux call; undefined when tmux fails. */
export function tmuxPanes(): Map<string, Pane> | undefined {
  const out = tmux(["list-panes", "-a", "-F", "#{pane_id} #{pane_pid} #{@flume_agent}"]);
  if (out === undefined) return undefined;
  const panes = new Map<string, Pane>();
  for (const line of out.split("\n")) {
    // The id, the pid and the tag (a name, or empty) hold no spaces.
    const [id, pid, tag] = line.split(" ");
    if (id) panes.set(id, { pid: Number(pid), tag: tag ?? "" });
  }
  return panes;
}

/**
 * Whether process `pid` has child processes, from one ps call (`ps -A -o pid= -o ppid=`, the
 * same on Linux and macOS). A pane's shell with no children is at its prompt, whatever it is
 * called; with children it is running something (an agent, vim, a dev server).
 */
export function hasChildren(pid: number): boolean {
  const r = spawnSync("ps", ["-A", "-o", "pid=", "-o", "ppid="], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (r.status !== 0) return true; // cannot tell: assume busy, so nothing is typed
  return r.stdout.split("\n").some((l) => Number(l.trim().split(/\s+/)[1]) === pid);
}

/** Shell-quote one word so it pastes back exactly. */
export function shq(w: string): string {
  return /^[A-Za-z0-9_@%+=:,./-]+$/.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`;
}

/** The @flume_agent option of this process's tmux pane; undefined outside tmux or when unset. */
export function paneName(): string | undefined {
  const pane = process.env.TMUX_PANE;
  if (!pane) return undefined;
  const v = tmux(["show-options", "-p", "-q", "-v", "-t", pane, "@flume_agent"])?.trim();
  return v || undefined;
}
