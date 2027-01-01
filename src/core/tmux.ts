// tmux helpers shared by the agent launcher (fl-macf) and session management (fl-kwv4).
import { spawnSync } from "node:child_process";

/** Run tmux; its standard output, or undefined when it fails or is missing. */
export function tmux(args: string[]): string | undefined {
  return tmuxTry(args).out;
}

/** Like tmux, with an optional time limit (fl-hjfb); `timedOut` when tmux was killed for exceeding it. */
export function tmuxTry(args: string[], timeoutMs?: number): { out?: string; timedOut: boolean } {
  const r = spawnSync("tmux", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    ...(timeoutMs ? { timeout: timeoutMs, killSignal: "SIGKILL" as const } : {}),
  });
  const timedOut = (r.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT";
  return { out: r.status === 0 ? r.stdout : undefined, timedOut };
}

export interface Pane {
  /** The pane's own process (usually its shell). */
  pid: number;
  /** The @flume_agent pane option, "" when unset. */
  tag: string;
  /** The window's id, its tmux session's id, its @flume_epic option and whether flume opened it for agents (@flume_agents). "" when unknown. */
  window: string;
  session: string;
  epic: string;
  agentWindow: boolean;
  /** The folder the pane's shell is in, "" when unknown. */
  folder: string;
}

/** pane id -> its process and agent tag, from one tmux call; undefined when tmux fails. */
export function tmuxPanes(): Map<string, Pane> | undefined {
  const out = tmux([
    "list-panes",
    "-a",
    "-F",
    "#{pane_id} #{pane_pid} #{@flume_agent} #{window_id} #{session_id} #{@flume_agents} #{@flume_epic} #{pane_current_path}",
  ]);
  if (out === undefined) return undefined;
  const panes = new Map<string, Pane>();
  for (const line of out.split("\n")) {
    // Each field holds no spaces (an empty one leaves two spaces), but the last, a folder, can.
    const [id, pid, tag, window, session, agents, epic, ...folder] = line.split(" ");
    if (id)
      panes.set(id, {
        pid: Number(pid),
        tag: tag ?? "",
        window: window ?? "",
        session: session ?? "",
        epic: epic ?? "",
        agentWindow: agents === "1",
        folder: folder.join(" "),
      });
  }
  return panes;
}

/** The processes that have child processes, from one ps call; undefined when ps gives no answer. */
export function parents(): Set<number> | undefined {
  // The same on Linux and macOS.
  const r = spawnSync("ps", ["-A", "-o", "pid=", "-o", "ppid="], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (r.status !== 0) return undefined;
  return new Set(r.stdout.split("\n").map((l) => Number(l.trim().split(/\s+/)[1])));
}

/**
 * Whether process `pid` has child processes. A pane's shell with no children is at its prompt, whatever it is
 * called; with children it is running something (an agent, vim, a dev server).
 */
export function hasChildren(pid: number): boolean {
  return childrenOf(pid) ?? true; // cannot tell: assume busy, so nothing is typed
}

/** As hasChildren, but undefined when ps gives no answer. */
export function childrenOf(pid: number): boolean | undefined {
  return parents()?.has(pid);
}

/** Shell-quote one word so it pastes back exactly. */
export function shq(w: string): string {
  return /^[A-Za-z0-9_@%+=:,./-]+$/.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`;
}

/**
 * Whether this process runs at the pane's own terminal (8ess): its standard input is the terminal
 * tmux gives for the pane. A test, a script or an agent's command inherits TMUX_PANE but not that;
 * it does keep the controlling terminal, so that one cannot tell. "unknown" when tmux does not say.
 */
export function atPaneTerminal(pane: string): "yes" | "no" | "unknown" {
  const its = tmux(["display-message", "-p", "-t", pane, "#{pane_tty}"])?.trim();
  if (!its) return "unknown";
  const r = spawnSync("tty", { encoding: "utf8", stdio: ["inherit", "pipe", "ignore"] });
  return r.status === 0 && r.stdout.trim() === its ? "yes" : "no";
}

/** The @flume_agent option of this process's tmux pane; undefined outside tmux or when unset. */
export function paneName(): string | undefined {
  const pane = process.env.TMUX_PANE;
  if (!pane) return undefined;
  const v = tmux(["show-options", "-p", "-q", "-v", "-t", pane, "@flume_agent"])?.trim();
  return v || undefined;
}
