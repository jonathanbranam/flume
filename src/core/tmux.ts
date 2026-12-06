// tmux helpers shared by the agent launcher (fl-macf) and session management (fl-kwv4).
import { spawnSync } from "node:child_process";

/** Run tmux; its standard output, or undefined when it fails or is missing. */
export function tmux(args: string[]): string | undefined {
  const r = spawnSync("tmux", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return r.status === 0 ? r.stdout : undefined;
}

export interface Pane {
  command: string;
  /** The @flume_agent pane option, "" when unset. */
  tag: string;
}

/** pane id -> its command and agent tag, from one tmux call; undefined when tmux fails. */
export function tmuxPanes(): Map<string, Pane> | undefined {
  const format = "#{pane_id} #{pane_current_command} #{@flume_agent}";
  const out = tmux(["list-panes", "-a", "-F", format]);
  if (out === undefined) return undefined;
  const panes = new Map<string, Pane>();
  for (const line of out.split("\n")) {
    // The command may hold spaces; the id and the tag (a name, or empty) cannot.
    const [id, ...rest] = line.split(" ");
    const tag = rest.pop() ?? "";
    if (id) panes.set(id, { command: rest.join(" "), tag });
  }
  return panes;
}

export type Live = "yes" | "no" | "other";

/** Whether the agent `name` is live in its saved pane. */
export function liveness(name: string, pane: string, panes: Map<string, Pane>): Live {
  const p = panes.get(pane);
  if (!p) return "no";
  if (p.tag !== name) return "other";
  return p.command === "claude" ? "yes" : "no";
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
