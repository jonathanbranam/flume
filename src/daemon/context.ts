// Context tracking (fl-22rj): what each agent reports through `flume statusline`, the notices it
// is owed at the thresholds, and the restart after the final notice. Only for the agents of this
// daemon's workspace (jvx5): the registry holds those of every workspace on the computer.
import { statSync } from "node:fs";
import { type Entry, listEntries, livenessOf, readEntry, writeEntry } from "../core/agents.ts";
import { findTranscript, transcriptTokens } from "../core/transcript.ts";
import { agentsManaged, contextSettings, isOwn } from "./record.ts";
import { restartAgent, saveFailure, typeWhenIdle } from "./sessions.ts";

interface State {
  session: string;
  level: 0 | 1 | 2;
  pending: string[];
  timer?: NodeJS.Timeout;
}

type Reported = "recorded" | "unknown" | "foreign";

const k = (n: number) => `${Math.round(n / 1000)}k`;

export function createContext(workspace: string | undefined, root: string, pollMs = 30_000) {
  const states = new Map<string, State>();

  const reset = (s: State) => {
    if (s.timer) clearTimeout(s.timer);
    s.timer = undefined;
    s.level = 0;
    s.pending = [];
  };

  /**
   * Record a report. May queue a notice or arm the restart. With no entry ("unknown"), or an agent
   * that is not this workspace's ("foreign"), nothing is done.
   * `at` is when the figure was true (now, unless it came from a transcript, fl-2b5x).
   */
  const report = (name: string, session: string, tokens: number, at = new Date()): Reported => {
    const e: Entry | undefined = readEntry(name);
    if (!e) return "unknown";
    if (!isOwn(workspace, e)) return "foreign";
    writeEntry({
      ...e,
      context_tokens: String(tokens),
      context_updated: at.toISOString(),
      context_session: session,
    });
    const cfg = contextSettings(workspace);
    const managed = !!workspace && agentsManaged(workspace);
    const s: State = states.get(name) ?? { session, level: 0, pending: [] };
    states.set(name, s);
    if (s.session !== session || tokens < cfg.notice) {
      reset(s);
      s.session = session;
    }
    const tell = (text: string) => {
      s.pending.push(text);
      if (managed && workspace)
        void typeWhenIdle(workspace, name, text).then((finished) => {
          if (finished) s.pending = s.pending.filter((p) => p !== text);
        });
    };
    if (tokens >= cfg.final && s.level < 2) {
      s.level = 2;
      const mins = `${cfg.restartMinutes} minutes`;
      tell(
        managed
          ? `Your context is at ${k(tokens)}. Write a handover note now (flume agent handover write). You will be restarted in ${mins}.`
          : `Your context is at ${k(tokens)}. Write a handover note now (flume agent handover write), then ask the human to restart you: agent session management is not enabled in this workspace.`,
      );
      if (managed && workspace) {
        const ws = workspace;
        s.timer = setTimeout(() => {
          try {
            // It may have been launched in another workspace since.
            const now = readEntry(name);
            if (now && !isOwn(ws, now)) return;
            restartAgent(name, ws, root, { auto: true });
          } catch (err) {
            saveFailure(ws, name, "restart", err as Error, { auto: true });
          }
        }, cfg.restartMinutes * 60_000);
        s.timer.unref();
      }
    } else if (tokens >= cfg.notice && s.level < 1) {
      s.level = 1;
      tell(
        `Your context is at ${k(tokens)}. It may be time to write a handover note (flume agent handover write) and restart.`,
      );
    }
    return "recorded";
  };

  /** When the file changed last; undefined when it is gone. */
  const changed = (path: string): Date | undefined =>
    statSync(path, { throwIfNoEntry: false })?.mtime;

  /** What the last poll knew of each agent: its transcript, and the time of it that is dealt with. */
  let known = new Map<string, { session: string; of: string; path: string; done?: number }>();

  /**
   * Read the transcript of each of this workspace's running agents that has a session on record (fl-2b5x) and report
   * its figure. A figure no newer than the entry's own for the same session (a statusline report,
   * or this figure read before) is left alone, so it repeats no notice and resets no timer. Only for
   * agents whose transcript has something new is it checked that they run, once for all (dmqu).
   */
  const poll = () => {
    const now: typeof known = new Map();
    const fresh: { e: Entry; session: string; path: string; at: Date }[] = [];
    for (const e of listEntries()) {
      try {
        const session = e.claude_session;
        if (!session || !e.launcher_pid || !isOwn(workspace, e)) continue;
        const was = known.get(e.name);
        let path = was?.session === session ? was.path : undefined;
        let at = path && changed(path);
        if (!at) {
          path = findTranscript(session);
          at = path && changed(path);
        }
        if (!path || !at) continue;
        // An agent launched again with the same session is looked at again.
        const of = `${session} ${e.launcher_pid} ${e.launcher_start}`;
        const done = was?.of === of ? was.done : undefined;
        now.set(e.name, { session, of, path, done });
        const told =
          e.context_session === session &&
          e.context_updated &&
          e.context_updated >= at.toISOString();
        if (!told && done !== at.getTime()) fresh.push({ e, session, path, at });
      } catch {}
    }
    known = now;
    if (fresh.length === 0) return;
    const live = livenessOf(fresh.map(({ e }) => e));
    for (const { e, session, path, at } of fresh) {
      const is = live.get(e);
      if (is === "unknown") continue;
      const its = known.get(e.name);
      if (its) its.done = at.getTime();
      if (is !== "yes") continue;
      try {
        const tokens = transcriptTokens(path);
        if (tokens !== undefined) report(e.name, session, tokens, at);
      } catch {}
    }
  };
  const poller = setInterval(poll, pollMs);
  poller.unref();

  return {
    report,
    poll,
    /**
     * The notices waiting for `name`, as one line; they are handed over once. Dropped when the
     * agent is no longer this workspace's: they are about a session that is over.
     */
    takeNotice(name: string): string | undefined {
      const s = states.get(name);
      if (!s || s.pending.length === 0) return undefined;
      const text = s.pending.join(" ");
      s.pending = [];
      const e = readEntry(name);
      return e && isOwn(workspace, e) ? text : undefined;
    },
    close() {
      clearInterval(poller);
      for (const s of states.values()) if (s.timer) clearTimeout(s.timer);
    },
  };
}
