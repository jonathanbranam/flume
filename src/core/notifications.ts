// What flume told an agent (4e5c): .flume/notifications/NAME.yaml in the workspace folder, not in
// git, a list with the oldest first. Only the daemon writes it (src/daemon/notify.ts); the CLI reads
// it too, so that an agent hears of what waits on any command, also one that asks no daemon.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";
import type { Entry } from "./agents.ts";

export type NotificationKind =
  | "assigned"
  | "asked"
  | "returned"
  | "answered"
  | "comment"
  | "unblocked"
  | "not-started"
  | "ended"
  | "idle"
  | "context"
  | "handover";

export interface Notification {
  id: number;
  /** ISO 8601 UTC, as `read`. */
  at: string;
  kind: NotificationKind;
  /** The task's ID, when it is about one. */
  task?: string;
  /** Who caused it: an agent, human or flume. */
  by: string;
  text: string;
  /** "" until the agent has read it, then the time. */
  read: string;
  /** Only on one that is about the agent's session: its last_launch then. */
  launch?: string;
  /** When flume took it back unread. Such a one counts as not there. */
  dropped?: string;
}

export const notificationsFile = (ws: string, name: string) =>
  join(ws, ".flume", "notifications", `${name}.yaml`);

function entryIn(v: unknown): Notification | undefined {
  if (!v || typeof v !== "object") return undefined;
  const n = v as Record<string, unknown>;
  const id = Number(n.id);
  if (!Number.isInteger(id) || id < 1 || typeof n.at !== "string" || typeof n.text !== "string")
    return undefined;
  return {
    id,
    at: n.at,
    kind: n.kind as NotificationKind,
    ...(typeof n.task === "string" ? { task: n.task } : {}),
    by: String(n.by ?? ""),
    text: n.text,
    read: typeof n.read === "string" ? n.read : "",
    ...(typeof n.launch === "string" ? { launch: n.launch } : {}),
    ...(typeof n.dropped === "string" ? { dropped: n.dropped } : {}),
  };
}

/**
 * All that the agent's file holds, for whoever writes it anew: throws when it is there and cannot be
 * read or is no list, so that nothing in it is lost. A missing or empty one is an empty list.
 */
export function loadNotifications(ws: string, name: string): Notification[] {
  const file = notificationsFile(ws, name);
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (err) {
    const { code } = err as NodeJS.ErrnoException;
    if (code === "ENOENT") return [];
    throw new Error(`${file} cannot be read (${code})`);
  }
  const list = parseNotifications(text);
  if (!list) throw new Error(`${file} is not a YAML list; mend it or delete it`);
  return list;
}

/** What the text of an agent's file holds; undefined when it is no list. */
export function parseNotifications(text: string): Notification[] | undefined {
  // Failsafe schema: a text that looks like a number or a time stays as it is.
  const doc = parseDocument(text, { schema: "failsafe" });
  const list = doc.errors.length > 0 ? undefined : (doc.toJS() ?? []);
  return Array.isArray(list) ? list.map(entryIn).filter((n) => n !== undefined) : undefined;
}

/** The same for whoever only looks: a file that cannot be read is an empty list. */
export function readNotifications(ws: string, name: string): Notification[] {
  try {
    return loadNotifications(ws, name);
  } catch {
    return [];
  }
}

/** Whether it still counts: one that nobody read and that was taken back, or is about a session that is over, does not. */
export const isCurrent = (n: Notification, e: Entry): boolean =>
  n.read !== "" ||
  (n.dropped === undefined && (n.launch === undefined || n.launch === e.last_launch));

export const isUnread = (n: Notification, e: Entry): boolean => n.read === "" && isCurrent(n, e);

/** The agent's unread notifications in the workspace `ws`, oldest first. */
export const unreadOf = (ws: string, e: Entry): Notification[] =>
  unreadIn(readNotifications(ws, e.name), e);
export const unreadIn = (list: Notification[], e: Entry): Notification[] =>
  list.filter((n) => isUnread(n, e));

/** Those of `list` that came more than `minutes` before `now`. */
export const overdueIn = (list: Notification[], minutes: number, now: number): Notification[] =>
  list.filter((n) => now - Date.parse(n.at) > minutes * 60_000);
