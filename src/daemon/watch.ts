// The daemon's look at its agents (4e5c). Of those that another agent started: whoever started one hears when it did not
// start, and when it ended or stopped with its step unfinished. It starts no process (r-420c), and reads
// tasks only when there is something to decide. And of all: what stays unread for long is told to the
// human in the pane of flume serve.
import { type Entry, lastStart, listEntries, readEntry, writeEntry } from "../core/agents.ts";
import { claudeStateOf } from "../core/claude-session.ts";
import { type HistoryEntry, historyIn } from "../core/index.ts";
import { type Notification, overdueIn, unreadOf } from "../core/notifications.ts";
import { type Clock, realClock } from "./clock.ts";
import type { Notify } from "./notify.ts";
import { isOwn, notificationOverdueMinutes } from "./record.ts";
import { inHand } from "./sessions.ts";
import { agentName, tasksInHand } from "./task-events.ts";

/** Nothing is told of a start or a launch that is younger. */
const YOUNG_MS = 60_000;
/** How long a turn has to be over. In the state "shell" a command still runs in the background. */
const IDLE_MS = { idle: 10 * 60_000, shell: 30 * 60_000 };

/** Whether process `pid` is there; no process is started to learn it. EPERM: it is somebody else's. */
function alive(pid: string): boolean {
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

export function createWatch(
  workspace: string | undefined,
  root: string,
  notify: Notify,
  clock: Clock = realClock,
  pollMs = 30_000,
) {
  /** For an idle agent of which nothing was told: the state that was looked at, and when to look again. */
  const later = new Map<string, { since: number; at: number }>();

  /** Save `more` on the entry, when the agent was not started or launched again meanwhile. */
  const save = (was: Entry, more: Partial<Entry>): boolean => {
    const e = readEntry(was.name);
    if (!e || e.started_by !== was.started_by || lastStart(e).at !== lastStart(was).at)
      return false;
    writeEntry({ ...e, ...more });
    return true;
  };

  /** The agent's tasks whose step it has not ended since its last launch, each with its history. */
  const unfinished = (e: Entry) => {
    // The times of a history are whole seconds.
    const since = Math.floor(Date.parse(e.last_launch) / 1000) * 1000;
    const endedStep = (h: HistoryEntry) =>
      h.by === e.name &&
      (h.action === "step_complete" || h.action === "step_back") &&
      Date.parse(h.time) >= since;
    return tasksInHand(root, e.name)
      .filter((t) => t.step)
      .map((task) => ({ task, history: historyIn(root, task.path) }))
      .filter(({ history }) => !history.some(endedStep));
  };

  /** The agent did not start, or its session is over: decide once whether that is told. */
  const over = (e: Entry, starter: string, at: string, launched: boolean) => {
    if (e.end_seen === at) return;
    const task = launched ? unfinished(e)[0]?.task : tasksInHand(root, e.name)[0];
    if (!save(e, { end_seen: at })) return;
    if (!launched && e.done !== "true")
      notify.notify(starter, {
        kind: "not-started",
        task: task?.id,
        by: "flume",
        text: `${agentName(e.name, task)} did not start. See: flume agent list`,
      });
    else if (launched && task)
      notify.notify(starter, {
        kind: "ended",
        task: task.id,
        by: "flume",
        text: `${agentName(e.name, task)} has ended, and its step ${task.step} is not ended. See: flume task show ${task.id}`,
      });
  };

  /** Its session goes on: tell, once for each time it stops, when its turn has been over for long. */
  const idle = (e: Entry, starter: string) => {
    const state = claudeStateOf(e.claude_pid ?? "", e.launcher_start ?? "");
    if (state?.since === undefined || !(state.status === "idle" || state.status === "shell"))
      return;
    const { since } = state;
    const limit = IDLE_MS[state.status];
    const now = clock.now();
    if (now - since < limit || e.idle_told === String(since)) return;
    const before = later.get(e.name);
    if (before?.since === since && now < before.at) return;
    // What happened to the task last has woken the agent, or will: count from then.
    const found = unfinished(e)
      .filter(({ task }) => task.assignee === e.name)
      .map(({ task, history }) => ({
        task,
        due: Math.max(since, Date.parse(history.at(-1)?.time ?? "") || 0) + limit,
      }))
      .sort((a, b) => a.due - b.due)[0];
    if (!found || now < found.due) {
      later.set(e.name, { since, at: found?.due ?? now + IDLE_MS.idle });
      return;
    }
    const { task } = found;
    if (!save(e, { idle_told: String(since) })) return;
    const clockTime = new Date(since).toTimeString().slice(0, 5);
    notify.notify(starter, {
      kind: "idle",
      task: task.id,
      by: "flume",
      text: `${agentName(e.name, task)} has been idle since ${clockTime}: its turn is over, and its step ${task.step} is not ended. See: flume task show ${task.id}`,
    });
  };

  /** The overdue notifications that the last look saw; undefined before the first look. */
  let known: Set<string> | undefined;
  /** Say which of the agents' notifications have become overdue since the last look. */
  const sayOverdue = (ws: string, own: Entry[]) => {
    const minutes = notificationOverdueMinutes(ws);
    const late = own.flatMap((e) =>
      overdueIn(unreadOf(ws, e), minutes, clock.now()).map((n) => ({ name: e.name, n })),
    );
    const id = ({ name, n }: { name: string; n: Notification }) => `${name} ${n.id} ${n.at}`;
    const fresh = late.filter((l) => !known?.has(id(l)));
    const first = known === undefined;
    known = new Set(late.map(id));
    const say = (line: string) => process.stderr.write(`flume: ${line}\n`);
    if (first && fresh.length > 1) {
      const names = [...new Set(fresh.map((l) => l.name))].join(", ");
      say(
        `${fresh.length} notifications are unread for more than ${minutes} minutes: ${names}. See: flume agent notifications list --unread`,
      );
    } else
      for (const { name, n } of fresh) {
        const came = new Date(n.at).toTimeString().slice(0, 5);
        say(`${name} has not read a notification that came at ${came}: ${n.text}`);
      }
  };

  const look = () => {
    if (!workspace) return;
    const ws = workspace;
    const own = listEntries().filter((e) => isOwn(ws, e));
    sayOverdue(ws, own);
    for (const e of own)
      try {
        if (!e.started_by || inHand(ws, e.name)) continue;
        const { at, launched } = lastStart(e);
        if (clock.now() - Date.parse(at) < YOUNG_MS) continue;
        if (launched && e.launcher_pid && alive(e.launcher_pid)) idle(e, e.started_by);
        else over(e, e.started_by, at, launched);
      } catch {
        // A file that cannot be read now: the next look tries again.
      }
  };
  const stop = clock.every(pollMs, look);

  return { look, close: stop };
}
