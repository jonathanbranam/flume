// What waits on the human (umn9), worked out from the tasks at each look: design/specs/documents.md,
// "What waits on the human". A look starts no process; only the texts ask git.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readEntry } from "../core/agents.ts";
import { historyIn } from "../core/history.ts";
import {
  notificationsFile,
  overdueIn,
  parseNotifications,
  unreadIn,
} from "../core/notifications.ts";
import {
  type Lines,
  requestPath,
  sectionsOf,
  type WaitingRequest,
  waitingRequests,
} from "../core/requests.ts";
import { filesAt, type Repo, readText } from "../core/showable.ts";
import { openTasksWith, parseOrThrow } from "../core/store.ts";
import { fields } from "../core/taskfile.ts";
import { requireCurrentForm } from "../migrations/format.ts";
import { version } from "./changes.ts";
import type { AgentState } from "./notify.ts";
import { notificationOverdueMinutes } from "./record.ts";

/** How long a look is used again for the number, however many pages ask. */
const KEPT_MS = 1000;

/** What is said when this flume cannot read the files; the reason would name a folder. */
export const OTHER_FORM =
  "the tasks are in another form than the running flume reads: restart flume serve, which says what to do";

/** An agent that has not read the human's answer to what it asked (ze2a). */
export interface Untold {
  id: string;
  title: string;
  /** Where the UI opens the task's folder, from /docs on. */
  folder: string;
  agent: string;
  /** When the answer was given, and which it was; "" for a request that asked for no approval. */
  at: string;
  answer: string;
  state: AgentState;
}

interface Look {
  requests: WaitingRequest[];
  untold: Untold[];
}

export interface ShownRequest extends WaitingRequest {
  repo: string;
  /** Left out when there is no document, or when it cannot be shown. */
  text?: string;
  truncated: boolean;
  /** Empty for the whole document. */
  sections: Lines[];
}

/**
 * `number` and `all` give undefined when the files are in another form than this flume reads.
 * `canAnswer` is whether whoever asks may answer; it counts in the version.
 */
export interface Waiting {
  /** How many requests wait, and the version that `all` would give. */
  number(canAnswer: boolean): { waiting: number; waiting_version: string } | undefined;
  /** Every request with its text, and the agents that do not know an answer yet; `repo` is the flume root. */
  all(
    repo: Repo,
    canAnswer: boolean,
  ):
    | { version: string; can_answer: boolean; requests: ShownRequest[]; untold: Untold[] }
    | undefined;
  /** The request that waits on the task `id`, as `all` shows it, looked up anew. */
  one(repo: Repo, id: string): ShownRequest | undefined;
  /** Look anew at the next question. */
  forget(): void;
}

/** Each request with the text that the page shows of it: one look at git for all of them. */
function shown(repo: Repo, requests: WaitingRequest[]): ShownRequest[] {
  const files = filesAt(repo.dir, [...new Set(requests.map((r) => r.path))]);
  return requests.map((r) => {
    // Without a hash it is gone or cannot be read.
    const file = r.sha256 === "" ? undefined : files.get(r.path);
    const more = { ...r, repo: repo.name };
    if (!file) return { ...more, truncated: false, sections: [], sha256: "" };
    const { text, truncated } = readText(file);
    return { ...more, text, truncated, sections: sectionsOf(text, r.request.headings) };
  });
}

/** `stateOf` says how it stands with an agent, `now` gives the time (ms) as the notifications have it. */
export function createWaiting(
  root: string,
  workspace: string | undefined,
  stateOf: (agent: string) => AgentState | undefined,
  now: () => number,
): Waiting {
  let kept: { at: number; look: Look } | undefined;

  /** The unread answers, by agent: only files that can hold one are parsed. */
  const unreadAnswers = (ws: string) => {
    const dir = dirname(notificationsFile(ws, "x"));
    let names: string[] = [];
    try {
      names = readdirSync(dir).filter((f) => /^[a-z0-9][a-z0-9-]*\.yaml$/.test(f));
    } catch {}
    return names.sort().flatMap((f) => {
      const agent = f.slice(0, -5);
      try {
        const text = readFileSync(join(dir, f), "utf8");
        const e = text.includes("answered") ? readEntry(agent) : undefined;
        const unread = e ? unreadIn(parseNotifications(text) ?? [], e) : [];
        return unread.filter((n) => n.kind === "answered").map((n) => ({ agent, n }));
      } catch {
        return [];
      }
    });
  };

  /** The answers that the agent who has the task now does not know, the oldest first. */
  const untoldNow = (ws: string): Untold[] => {
    const unread = unreadAnswers(ws);
    if (unread.length === 0) return [];
    const minutes = notificationOverdueMinutes(ws);
    const tasks = new Map([...openTasksWith(root, "assignee:")].map((e) => [e.nameId, e]));
    const found = new Map<string, Untold>();
    for (const { agent, n } of unread) {
      const e = tasks.get(n.task ?? "");
      if (!e) continue;
      try {
        const { assignee, title } = fields(parseOrThrow(e));
        const state = assignee === agent ? stateOf(agent) : undefined;
        if (!state) continue;
        if (state === "can be woken" && overdueIn([n], minutes, now()).length === 0) continue;
        const last = historyIn(root, e.path).findLast((h) => h.action === "return");
        // The newest answer on a task is the one that counts.
        found.set(e.nameId, {
          id: e.nameId,
          title: typeof title === "string" ? title : "",
          folder: requestPath(root, e, ""),
          agent,
          at: n.at,
          answer: last?.answer ?? "",
          state,
        });
      } catch {}
    }
    return [...found.values()].sort((a, b) => (`${a.at} ${a.id}` < `${b.at} ${b.id}` ? -1 : 1));
  };

  const look = (): Look | undefined => {
    kept = undefined;
    try {
      requireCurrentForm(root, { daemon: true });
    } catch {
      return undefined;
    }
    const found = {
      requests: waitingRequests(root),
      untold: workspace === undefined ? [] : untoldNow(workspace),
    };
    kept = { at: performance.now(), look: found };
    return found;
  };
  const versionOf = (l: Look, canAnswer: boolean) =>
    version("waiting", l.requests, l.untold, canAnswer);

  return {
    number(canAnswer) {
      const last = kept && performance.now() - kept.at < KEPT_MS ? kept.look : look();
      return last && { waiting: last.requests.length, waiting_version: versionOf(last, canAnswer) };
    },
    all(repo, canAnswer) {
      // Before the texts are read, so that a change meanwhile shows at the next question.
      const last = look();
      if (!last) return undefined;
      return {
        version: versionOf(last, canAnswer),
        can_answer: canAnswer,
        requests: shown(repo, last.requests),
        untold: last.untold,
      };
    },
    one: (repo, id) => shown(repo, look()?.requests.filter((r) => r.id === id) ?? [])[0],
    forget() {
      kept = undefined;
    },
  };
}
