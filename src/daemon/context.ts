// Context tracking (fl-22rj): what each agent reports through `flume statusline`, the notices it
// is owed at the thresholds, and the restart after the final notice.
import { statSync } from "node:fs";
import { type Entry, isRunning, listEntries, readEntry, writeEntry } from "../core/agents.ts";
import { findTranscript, transcriptTokens } from "../core/transcript.ts";
import { agentsManaged, contextSettings } from "./record.ts";
import { restartAgent, typeWhenIdle } from "./sessions.ts";

interface State {
  session: string;
  level: 0 | 1 | 2;
  pending: string[];
  timer?: NodeJS.Timeout;
}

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
   * Record a report; false when the agent has no entry. May queue a notice or arm the restart.
   * `at` is when the figure was true (now, unless it came from a transcript, fl-2b5x).
   */
  const report = (name: string, session: string, tokens: number, at = new Date()): boolean => {
    const e: Entry | undefined = readEntry(name);
    if (!e) return false;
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
            restartAgent(name, ws, root, { auto: true });
          } catch (err) {
            process.stderr.write(`flume: restart of ${name} failed: ${(err as Error).message}\n`);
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
    return true;
  };

  /**
   * Read the transcript of each running agent that has a session on record (fl-2b5x) and report
   * its figure. A figure no newer than the entry's own for the same session (a statusline report,
   * or this figure read before) is left alone, so it repeats no notice and resets no timer.
   */
  const poll = () => {
    for (const e of listEntries()) {
      try {
        const session = e.claude_session;
        if (!session || !isRunning(e)) continue;
        const path = findTranscript(session);
        if (!path) continue;
        const at = statSync(path).mtime;
        if (
          e.context_session === session &&
          e.context_updated &&
          e.context_updated >= at.toISOString()
        )
          continue;
        const tokens = transcriptTokens(path);
        if (tokens === undefined) continue;
        report(e.name, session, tokens, at);
      } catch {}
    }
  };
  const poller = setInterval(poll, pollMs);
  poller.unref();

  return {
    report,
    poll,
    /** The notices waiting for `name`, as one line; they are handed over once. */
    takeNotice(name: string): string | undefined {
      const s = states.get(name);
      if (!s || s.pending.length === 0) return undefined;
      const text = s.pending.join(" ");
      s.pending = [];
      return text;
    },
    close() {
      clearInterval(poller);
      for (const s of states.values()) if (s.timer) clearTimeout(s.timer);
    },
  };
}
