// What a change to a task tells the agents that have it (4e5c): who is notified, and the text. The
// text points to the task and never holds the words of a comment or a question (i-dbb9).
import { ANSWERS, type Answer, listTaskFiles, taskObject } from "../core/index.ts";
import type { Note } from "./notify.ts";

/** The fields of a task that say who has it. */
export interface Held {
  id: string;
  title: string;
  assignee: string;
  owner: string;
}

export interface Change {
  /** The task before the change; absent when it is new. */
  before?: Held;
  after: Held;
  by: string;
  /** What a new assignee got it by. */
  how?: "assigned" | "asked" | "returned" | "answered";
  /** Which answer the human gave, when it was asked for approval. */
  answer?: Answer;
  /** A comment was added: what was done with it, as in "commented on it". */
  commented?: string;
  /** The blockers that were open before and hold the task up no more, when none is left. */
  unblockedBy?: { id: string; title: string; resolved: boolean }[];
}

export type Told = Note & { to: string };

const TITLE_MAX = 60;
/** A task's title for one line of text. */
function short(title: string): string {
  const line = title.replace(/[\s\p{Cc}]+/gu, " ").trim();
  return line.length <= TITLE_MAX ? line : `${line.slice(0, TITLE_MAX - 4).trimEnd()} ...`;
}
/** How a text names a task. */
export const taskName = (t: { id: string; title: string }) => `${t.id} "${short(t.title)}"`;

/** How a text names an agent, with the task it has. */
export const agentName = (name: string, task?: { id: string; title: string }) =>
  task ? `${name}, which has ${taskName(task)},` : name;

/** The open tasks the agent has, those it is the assignee of first, each with its folder. */
export function tasksInHand(root: string, name: string) {
  const has = listTaskFiles(root)
    .filter((e) => e.state === "open")
    .map((e) => ({ ...taskObject(e), path: e.path }))
    .filter((t) => t.assignee === name || t.owner === name);
  return has.sort((a, b) => Number(b.assignee === name) - Number(a.assignee === name));
}

/** The notifications for one change, at most one for each agent: the first that fits. */
export function taskEvents(c: Change): Told[] {
  const { before, after, by } = c;
  const told = new Map<string, Told>();
  const tell = (to: string, kind: Note["kind"], text: string) => {
    if (to !== "" && to !== "human" && to !== by && !told.has(to))
      told.set(to, { to, kind, task: after.id, by, text });
  };
  const name = taskName(after);
  const comments = `See: flume task show ${after.id} comments`;
  const has = new Set([after.assignee, after.owner]);
  /** What a comment's text adds for one who had the task in hand and has not any more. */
  const gone = (to: string) =>
    !has.has(to)
      ? " It is no longer yours."
      : to === before?.assignee && to !== after.assignee
        ? ` ${after.assignee || "Nobody"} has it now.`
        : "";

  const which = c.answer === undefined ? "" : `: ${ANSWERS[c.answer]}`;
  if (after.assignee !== (before?.assignee ?? "")) {
    const how = c.how ?? "assigned";
    const text = {
      assigned: `${by} assigned it to you. See: flume task show ${after.id}`,
      asked: `${by} lent it to you and asks for something. ${comments}`,
      returned: `${by} returned it to you. ${comments}`,
      answered: `${by === "human" ? "human answered" : `${by} recorded the human's answer`}${which}. ${comments}`,
    }[how];
    tell(after.assignee, how, `${name}: ${text}`);
  }
  if (c.commented)
    for (const to of [after.assignee, after.owner, before?.assignee ?? "", before?.owner ?? ""])
      tell(to, "comment", `${name}: ${by} ${c.commented}.${gone(to)} ${comments}`);
  if (c.unblockedBy && c.unblockedBy.length > 0) {
    const free = c.unblockedBy
      .map((b) => `${taskName(b)} ${b.resolved ? "is resolved" : "does not block it any more"}`)
      .join(", ");
    for (const to of has)
      tell(
        to,
        "unblocked",
        `${name} is no longer blocked: ${free}. See: flume task show ${after.id}`,
      );
  }
  return [...told.values()];
}
