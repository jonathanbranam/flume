// Telling an agent something (4e5c): the daemon keeps each notification until the agent has read it.
// Only this file writes them. What is kept and how it is read: src/core/notifications.ts. It also
// wakes an idle agent, once, when there is something to read; what it knows of that is in memory only.
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { stringify } from "yaml";
import {
  type Entry,
  launcherThere,
  listEntries,
  liveness,
  readEntry,
  writeEntry,
} from "../core/agents.ts";
import { AGENT_NAME_RE } from "../core/handover.ts";
import {
  isCurrent,
  isUnread,
  loadNotifications,
  type Notification,
  type NotificationKind,
  notificationsFile,
  unreadOf,
} from "../core/notifications.ts";
import { type Clock, realClock } from "./clock.ts";
import { sendToInbox } from "./inbox.ts";
import { isOwn, notifyThroughInbox, real } from "./record.ts";

/** How long one that was read is kept. */
const KEEP_READ_MS = 7 * 86_400_000;
/** From a notification to the wake, so that those that come together are one. */
const WAKE_MS = 3_000;
/** After a wake that the agent has not answered by reading, a new notification wakes it again only later. */
const WAKE_AGAIN_MS = 10 * 60_000;
/** How often a line is sent on an open wait, so that a connection that broke without a word is noticed. */
const BEAT_MS = 60_000;
/** How long a wait that is gone may take to connect again before it counts as lost. */
const LOST_MS = 60_000;

/** What to tell an agent. */
export interface Note {
  kind: NotificationKind;
  task?: string;
  by: string;
  text: string;
}

/** A wait as its command describes itself: the same each time it connects. */
export interface WaitId {
  id: string;
  /** When the command began, in ms since 1970. */
  started: number;
  /** The agent's Claude Code session, "" when not known. */
  session: string;
}

/** The open answer to a wait. */
export interface WaitAnswer {
  beat(): void;
  /** End it, with a line for the agent or, as the command is to connect again, with none. */
  finish(line?: string): void;
}

interface Wait extends WaitId {
  /** The agent's last_launch when it connected. */
  launch: string;
  /** End it; the daemon wants it so. */
  end(line?: string): void;
}

/** What is known of waking an agent, for one launch of it. */
interface Wake {
  launch: string;
  /** Takes back the wake that is due. */
  cancel?: () => void;
  /** When the last wake was made that the agent has not answered by reading. */
  madeAt?: number;
  /** The highest ID that was unread then. */
  upTo?: number;
  /** The ID of the wait that it ended. */
  ended?: string;
}

/**
 * How it stands with telling an agent (ze2a). "can be woken" does not say that a line reached it, as
 * an inbox that refuses one gives no error: only what the human is shown may rest on this.
 */
export type AgentState = "not running" | "can be woken" | "no way";

export interface Notify {
  /**
   * Keep `note` for the agent. Nothing is done for the human, for an agent that is not known to be
   * this workspace's, and for whoever caused it. Never throws: what happened must not fail for it.
   * The ID it is kept under; undefined when nothing was done.
   */
  notify(name: string, note: Note): number | undefined;
  /** Mark those of the agent's unread ones read; which of `ids` were. */
  markRead(name: string, ids: number[]): number[];
  /** Take back the agent's unread ones of a kind, or only the one with `id`, as they no longer hold. */
  drop(name: string, kind: NotificationKind, id?: number): void;
  /** Hold an agent's wait open; what it returns is called when the connection is gone. */
  wait(e: Entry, who: WaitId, answer: WaitAnswer): () => void;
  /** The address of the agent's inbox is known now, or is another one. */
  inboxKnown(name: string): void;
  /** Whether the agent should start its wait: it has none open, and flume cannot use its inbox. */
  startWait(name: string): boolean;
  /** How it stands with an agent of this workspace; undefined for any other name. Starts no process. */
  stateOf(name: string): AgentState | undefined;
  /** Delete all of a removed agent's. */
  remove(name: string): void;
  /** Nothing is written or sent after this. */
  close(): void;
}

/** These are about the agent's own session: a new one takes the place of an unread one. */
const aboutSession = (kind: NotificationKind) => kind === "context" || kind === "handover";

const highest = (list: Notification[]) => Math.max(0, ...list.map((n) => n.id));

/** The open one of each workspace, by its real path: for what the daemon does in the background (sessions.ts). */
const open = new Map<string, Notify>();
export const notifyOf = (workspace: string): Notify | undefined => open.get(real(workspace));

export function createNotify(workspace: string | undefined, clock: Clock = realClock): Notify {
  let closed = false;
  const time = () => `${new Date(clock.now()).toISOString().slice(0, 19)}Z`;
  const own = (name: string) => {
    const e = AGENT_NAME_RE.test(name) ? readEntry(name) : undefined;
    return e && isOwn(workspace, e) ? e : undefined;
  };

  /**
   * Write the agent's list whole and in one move, without what nobody needs any more. The one with the
   * highest ID always stays: the next ID is counted from it, and none may be given twice.
   */
  const save = (ws: string, name: string, list: Notification[]) => {
    const e = readEntry(name);
    const oldest = clock.now() - KEEP_READ_MS;
    const last = highest(list);
    const kept = list.filter(
      (n) =>
        n.id === last || (n.read === "" ? !e || isCurrent(n, e) : !(Date.parse(n.read) < oldest)),
    );
    const file = notificationsFile(ws, name);
    const part = join(dirname(file), `.${name}.tmp`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(part, stringify(kept));
    renameSync(part, file);
  };

  const wakes = new Map<string, Wake>();
  const waits = new Map<string, Wait>();
  /** The waits that are gone and may connect again, by ID. */
  const gone = new Map<string, () => void>();

  const wakeOf = (e: Entry): Wake => {
    const was = wakes.get(e.name);
    if (was?.launch === e.last_launch) return was;
    was?.cancel?.();
    const now: Wake = { launch: e.last_launch };
    wakes.set(e.name, now);
    return now;
  };

  /** The line that wakes an agent. Its time keeps two from being the same, as Claude Code drops a repeated one. */
  const wakeLine = (name: string) => {
    const at = new Date(clock.now()).toTimeString().slice(0, 8);
    return `flume: a notification waits for ${name} (${at}). Read it: flume agent notifications read`;
  };

  /** The address of the agent's inbox, when flume may use it. */
  const inboxOf = (e: Entry | undefined) =>
    workspace && e?.claude_inbox && notifyThroughInbox(workspace) ? e.claude_inbox : undefined;
  const stop = new AbortController();
  /** The addresses of inboxes that did not answer. */
  const silent = new Set<string>();
  /** By agent, the address at which the last line to it could not be sent. */
  const failed = new Map<string, string>();

  /** A wake is due: make it, when there still is something to read and a way to the agent. */
  const makeWake = (name: string) => {
    const e = own(name);
    if (closed || !workspace || !e) return;
    const unread = unreadOf(workspace, e);
    if (unread.length === 0) return;
    const held = waits.get(name);
    const inbox = held ? undefined : inboxOf(e);
    // The address on the entry of an agent that has ended leads nowhere.
    if (!held && (!inbox || liveness(e) === "no")) return;
    const w = wakeOf(e);
    const madeAt = clock.now();
    w.madeAt = madeAt;
    w.upTo = highest(unread);
    w.ended = held?.id;
    held?.end(wakeLine(name));
    if (!inbox) return;
    const sent = () => void failed.delete(name);
    sendToInbox(inbox, wakeLine(name), stop.signal).then(sent, (err: NodeJS.ErrnoException) => {
      if (closed) return;
      failed.set(name, inbox);
      // Nobody was woken: the next way to the agent that opens is used.
      if (w.madeAt === madeAt) w.madeAt = undefined;
      if (waits.has(name)) wakeSoon(e);
      if (silent.has(inbox)) return;
      silent.add(inbox);
      // Not the message: it holds the address.
      const why = err.code ?? err.name;
      process.stderr.write(
        `flume: ${name} could not be woken through its inbox (${why}); it hears on its next flume command\n`,
      );
    });
  };

  /** Wake the agent in a moment, unless that is due already or it was woken and has not read since. */
  const wakeSoon = (e: Entry, again = false) => {
    const w = wakeOf(e);
    if (w.cancel) return;
    if (w.madeAt !== undefined && !(again && clock.now() - w.madeAt > WAKE_AGAIN_MS)) return;
    w.cancel = clock.after(WAKE_MS, () => {
      w.cancel = undefined;
      makeWake(e.name);
    });
  };
  /** Something changed in how the agent can be reached: a wake that found no way may go out now. */
  const reachable = (e: Entry) => {
    if (workspace && unreadOf(workspace, e).length > 0) wakeSoon(e);
  };

  /** A wait has been gone for a minute, and flume did not end it: count it, if its session goes on. */
  const countLost = ({ launch }: Wait, name: string, at: string) => {
    const e = own(name);
    if (!e || e.last_launch !== launch || liveness(e) !== "yes") return;
    const lost = (Number(e.waits_lost) || 0) + 1;
    writeEntry({ ...e, waits_lost: String(lost), wait_lost_at: at });
  };

  // Those who were not woken, or did not read, before the daemon was stopped.
  if (workspace) for (const e of listEntries()) if (isOwn(workspace, e)) reachable(e);

  const notify: Notify = {
    notify(name, { kind, task, by, text }) {
      if (closed || !workspace || (by === name && !aboutSession(kind))) return undefined;
      try {
        const e = own(name);
        if (!e) return undefined;
        const was = loadNotifications(workspace, name);
        const id = highest(was) + 1;
        const list = aboutSession(kind) ? was.filter((n) => n.read !== "" || n.kind !== kind) : was;
        const next: Notification = {
          id,
          at: time(),
          kind,
          ...(task === undefined ? {} : { task }),
          by,
          text,
          read: "",
          ...(aboutSession(kind) ? { launch: e.last_launch } : {}),
        };
        save(workspace, name, [...list, next]);
        wakeSoon(e, true);
        return id;
      } catch (err) {
        process.stderr.write(`flume: ${name} was not notified: ${(err as Error).message}\n`);
        return undefined;
      }
    },
    markRead(name, ids) {
      const e = own(name);
      if (closed || !workspace || !e) return [];
      const list = loadNotifications(workspace, name);
      const marked = list.filter((n) => isUnread(n, e) && ids.includes(n.id));
      if (marked.length > 0) {
        for (const n of marked) n.read = time();
        save(workspace, name, list);
        // It has heard: what came while it was reading may wake it again.
        wakeOf(e).madeAt = undefined;
        reachable(e);
      }
      return marked.map((n) => n.id);
    },
    drop(name, kind, id) {
      if (closed || !workspace) return;
      try {
        const list = loadNotifications(workspace, name);
        const back = list.filter(
          (n) =>
            n.read === "" &&
            n.dropped === undefined &&
            n.kind === kind &&
            (id === undefined || n.id === id),
        );
        if (back.length === 0) return;
        for (const n of back) n.dropped = time();
        save(workspace, name, list);
        // A wake counts only while something it was made for is there to read.
        const e = own(name);
        const w = e && wakeOf(e);
        if (!w || w.madeAt === undefined) return;
        if (list.some((n) => isUnread(n, e) && n.id <= (w.upTo ?? 0))) return;
        w.madeAt = undefined;
        reachable(e);
      } catch (err) {
        process.stderr.write(
          `flume: a notification of ${name} was not taken back: ${(err as Error).message}\n`,
        );
      }
    },
    wait(e, who, answer) {
      const { name } = e;
      const cur = waits.get(name);
      if (cur && cur.id !== who.id) {
        if (cur.session === who.session || who.started < cur.started) {
          answer.finish(
            `flume: a wait for the notifications of ${name} runs already; this one is not needed`,
          );
          return () => {};
        }
        cur.end(`flume: this wait has ended, as a newer session of ${name} waits now`);
      } else cur?.end();
      gone.get(who.id)?.();
      const stopBeat = clock.every(BEAT_MS, () => answer.beat());
      let ended = false;
      const over = () => {
        ended = true;
        stopBeat();
        if (waits.get(name) === wait) waits.delete(name);
      };
      const wait: Wait = {
        ...who,
        launch: e.last_launch,
        end(line) {
          if (ended) return;
          over();
          answer.finish(line);
        },
      };
      waits.set(name, wait);
      // It was ended with a wake and is back, so the line did not arrive.
      const w = wakeOf(e);
      if (w.ended === who.id) w.madeAt = undefined;
      reachable(e);
      return () => {
        if (ended || closed) return;
        over();
        const at = time();
        const cancel = clock.after(LOST_MS, () => {
          gone.delete(who.id);
          countLost(wait, name, at);
        });
        gone.set(who.id, () => {
          gone.delete(who.id);
          cancel();
        });
      };
    },
    inboxKnown(name) {
      const e = own(name);
      if (!closed && inboxOf(e)) reachable(e as Entry);
    },
    startWait: (name) => !waits.has(name) && !inboxOf(own(name)),
    stateOf(name) {
      const e = own(name);
      if (!e) return undefined;
      if (!launcherThere(e)) return "not running";
      // First the wake that it has not answered: that ended its wait.
      const w = wakes.get(name);
      if (w?.launch === e.last_launch && w.madeAt !== undefined) return "can be woken";
      const inbox = inboxOf(e);
      const way = waits.has(name) || (inbox !== undefined && failed.get(name) !== inbox);
      return way ? "can be woken" : "no way";
    },
    remove(name) {
      failed.delete(name);
      wakes.get(name)?.cancel?.();
      wakes.delete(name);
      if (workspace) rmSync(notificationsFile(workspace, name), { force: true });
    },
    close() {
      closed = true;
      if (workspace && notifyOf(workspace) === notify) open.delete(real(workspace));
      stop.abort();
      for (const w of wakes.values()) w.cancel?.();
      for (const cancel of [...gone.values()]) cancel();
      for (const w of [...waits.values()]) w.end();
    },
  };
  if (workspace) open.set(real(workspace), notify);
  return notify;
}
