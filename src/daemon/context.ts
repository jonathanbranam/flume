// Context tracking (fl-22rj): what each agent reports through `flume statusline`, the notices it
// is owed at the thresholds, and the restart after the final notice.
import { type Entry, readEntry, writeEntry } from "../core/agents.ts";
import { agentsManaged, contextSettings } from "./record.ts";
import { restartAgent, typeWhenIdle } from "./sessions.ts";

interface State {
  session: string;
  level: 0 | 1 | 2;
  pending: string[];
  timer?: NodeJS.Timeout;
}

const k = (n: number) => `${Math.round(n / 1000)}k`;

export function createContext(workspace: string | undefined, root: string) {
  const states = new Map<string, State>();

  const reset = (s: State) => {
    if (s.timer) clearTimeout(s.timer);
    s.timer = undefined;
    s.level = 0;
    s.pending = [];
  };

  /** Record a report; false when the agent has no entry. May queue a notice or arm the restart. */
  const report = (name: string, session: string, tokens: number): boolean => {
    const e: Entry | undefined = readEntry(name);
    if (!e) return false;
    writeEntry({
      ...e,
      context_tokens: String(tokens),
      context_updated: new Date().toISOString(),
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
      if (managed)
        void typeWhenIdle(name, text).then((typed) => {
          if (typed) s.pending = s.pending.filter((p) => p !== text);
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
            restartAgent(name, ws, root);
          } catch (err) {
            process.stderr.write(`flume: restart of ${name} failed: ${(err as Error).message}\n`);
          }
        }, cfg.restartMinutes * 60_000);
        s.timer.unref();
      }
    } else if (tokens >= cfg.notice && s.level < 1) {
      s.level = 1;
      tell(`Your context is at ${k(tokens)}. It may be time to write a handover note and restart.`);
    }
    return true;
  };

  return {
    report,
    /** The notices waiting for `name`, as one line; they are handed over once. */
    takeNotice(name: string): string | undefined {
      const s = states.get(name);
      if (!s || s.pending.length === 0) return undefined;
      const text = s.pending.join(" ");
      s.pending = [];
      return text;
    },
    close() {
      for (const s of states.values()) if (s.timer) clearTimeout(s.timer);
    },
  };
}
