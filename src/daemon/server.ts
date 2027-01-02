import { existsSync, rmdirSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { hostname, userInfo } from "node:os";
import { dirname, isAbsolute, join, relative } from "node:path";
import {
  type Entry,
  entryFile,
  listEntries,
  liveness,
  livenessOf,
  readEntry,
  removeEntry,
  touchSeen,
  writeEntry,
} from "../core/agents.ts";
import { keep, NotPutBack, whole } from "../core/change.ts";
import { cleanResult, saveResult } from "../core/doctor.ts";
import { commitPaths, git, gitError, inRepo, rewritable } from "../core/git.ts";
import {
  type About,
  AGENT_NAME_RE,
  ANSWERS,
  addComment,
  appendHistory,
  askTask,
  assignTask,
  BrokenLayers,
  checkProject,
  closeComment,
  completeStep,
  createTask,
  formatGroup,
  type Given,
  goStep,
  groupGuides,
  type Handover,
  type HistoryData,
  handoverPath,
  historyIn,
  isAnswer,
  isCurrent,
  listTaskFiles,
  markPlan,
  nextGroup,
  openChildren,
  openDependents,
  ownerName,
  PATCH_FIELDS,
  planAssign,
  readGuide,
  readHandover,
  readHistory,
  readNotifications,
  readPart,
  readRoadmap,
  removePart,
  reopenTask,
  requestOf,
  resolvedAmong,
  resolveRef,
  resolveTask,
  returnTask,
  roadmapPath,
  roadmapView,
  SEGMENT_RE,
  type StepMove,
  StepsLeft,
  sendBack,
  setWorkflow,
  stepNow,
  type TaskEntry,
  taskFollows,
  taskObject,
  taskStep,
  templateFor,
  unblockTask,
  updateTask,
  withTitle,
  writeHandover,
  writePart,
} from "../core/index.ts";
import { listRepos, type Repo } from "../core/showable.ts";
import { gitCommit, packageVersion, version } from "../core/version.ts";
import { requireCurrentForm } from "../migrations/format.ts";
import { answeredTask, takeAnswer } from "./answer.ts";
import { type Clock, realClock } from "./clock.ts";
import { createContext } from "./context.ts";
import { answerRead, type DocumentReply, readRoute, UI_DIR } from "./documents.ts";
import { type Caller, callerOf } from "./host.ts";
import { createLogin, fromOwnPage } from "./login.ts";
import { type AgentState, createNotify } from "./notify.ts";
import { NoRole, primeAnswer } from "./prime.ts";
import { pushFacts, startPusher } from "./push.ts";
import {
  agentsManaged,
  agentsMax,
  foreignRefusal,
  isOwn,
  real,
  uiAddress,
  uiHost,
} from "./record.ts";
import {
  doneAgent,
  forgetHolds,
  restartAgent,
  SessionError,
  startAgent,
  stopAgent,
} from "./sessions.ts";
import { type Change, type Held, taskEvents } from "./task-events.ts";
import { createWaiting } from "./waiting.ts";
import { createWatch } from "./watch.ts";
import { createWholeRepo } from "./whole-repo.ts";

/**
 * Who made a request, for the task history: the X-Flume-Agent header every command sends from
 * AGENT_NAME, else "human". Clients decide it with actorName (src/daemon/actor.ts); this is the one place the daemon reads it.
 */
const actorOf = (req: IncomingMessage): string => {
  const who = req.headers["x-flume-agent"];
  return typeof who === "string" && who.trim() !== "" ? who.trim() : "human";
};

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string, options?: ErrorOptions) {
    super(message, options);
    this.status = status;
  }
}

/** How the error of a change that was not recorded begins: with everything put back, and with not. */
interface Says {
  none: string;
  some: string;
}
const TASK_SAYS: Says = { none: "nothing was changed", some: "the change was not recorded" };
const ANSWER_SAYS: Says = {
  none: "the answer was not recorded, nothing was changed",
  some: "the answer was not recorded",
};

/** A change that could not be recorded (`cause`), with words of its own for it. */
class Unrecorded extends Error {
  readonly says: Says;
  constructor(says: Says, cause: unknown) {
    super(says.some, { cause });
    this.says = says;
  }
}

/**
 * The failure of the file system or of git that is `e` or caused it; undefined for a refusal. Not
 * known by `code`, which the errors of the YAML library have too.
 */
const failureIn = (e: unknown): Error | undefined => {
  if (!(e instanceof Error)) return undefined;
  const failed = !(e instanceof HttpError) && ("syscall" in e || "status" in e);
  return failed ? e : failureIn(e.cause);
};

export interface Daemon {
  server: Server;
  url: string;
  /** Stop listening and drop every connection. */
  close(): Promise<void>;
}

type Json = Record<string, unknown>;

/** Who hears of an answer of the human: the task's owner, and how it stands with telling it. */
export interface Told {
  /** "" for nobody. */
  agent: string;
  state: AgentState | "itself" | "nobody" | "not notified" | "no agent";
}

/** The inbox and the process of the caller's Claude Code (4e5c), as its entry keeps them; only what can be one. */
function sessionOf(req: IncomingMessage): Pick<Entry, "claude_inbox" | "claude_pid"> {
  const of = (header: string) => {
    const v = req.headers[header];
    try {
      return typeof v === "string" ? decodeURIComponent(v) : "";
    } catch {
      return "";
    }
  };
  const inbox = of("x-flume-inbox");
  const pid = of("x-flume-claude-pid");
  return {
    ...(isAbsolute(inbox) && !/\p{Cc}/u.test(inbox) ? { claude_inbox: inbox } : {}),
    ...(/^[1-9]\d{0,9}$/.test(pid) ? { claude_pid: pid } : {}),
  };
}

/** The most that a request from the host of ui_url may send: a login is far smaller. */
const ELSEWHERE_BODY_BYTES = 8 * 1024;
/** And an answer to a request, which has the human's comments. */
const ANSWER_BODY_BYTES = 64 * 1024;

/**
 * Start the daemon for the task root `root` on 127.0.0.1. Every handler that writes is
 * synchronous from reading the files to making the commit, and the event loop runs one handler
 * at a time, so writes are serialized without a lock.
 */
export function startDaemon(opts: {
  root: string;
  /** The workspace folder (its .flume/config.yaml says whether agents are managed). */
  workspace?: string;
  port?: number;
  /** How often to read running agents' transcripts, in ms (default 30000; fl-2b5x). */
  contextPollMs?: number;
  /** The UI's folder, with its build in dist/ (default: ui/ in the flume repo). */
  uiDir?: string;
  /** How long a wrong password holds up the next one, in ms (default 1000; for tests). */
  wrongPasswordWaitMs?: number;
  /** The time for notifications (default: the real one; for tests). */
  clock?: Clock;
  onStop?: () => void;
}): Promise<Daemon> {
  const { root } = opts;
  // Recorded at start: the code this daemon runs, even if the checkout is updated afterwards.
  const startCommit = gitCommit();
  const startVersion = `${packageVersion()} (${startCommit})`;
  const commits = inRepo(root);
  /** Is the change that is under way committed? Nothing undoes it then. */
  let recorded = false;
  const record = (message: string, paths: string[]) => {
    if (commits) commitPaths(root, paths, message);
    keep();
    recorded = true;
  };
  /** Commit a change to the task `id`. When it fails, recording() puts back what was written. */
  const commit = (id: string, change: string, paths: string[]) =>
    record(`task ${id}: ${change}`, paths);
  /** Commit something else than a task: it stays in the files when this fails. */
  const commitAs = (message: string, paths: string[]) => {
    try {
      record(message, paths);
    } catch (e) {
      throw new HttpError(
        500,
        `the file was written but the commit failed: ${(e as Error).message}`,
      );
    }
  };

  /** As commit; a failure undoes nothing and names the paths, which flume does not commit later (fl-rpz9). */
  const commitRename = (id: string, change: string, paths: string[]) => {
    try {
      commit(id, change, paths);
    } catch (e) {
      keep();
      throw new HttpError(
        500,
        `the folder was renamed but the commit failed: ${gitError(e)}\nThese paths have changes that are not committed. Commit them by hand:\n  ${paths.join("\n  ")}`,
      );
    }
  };

  /**
   * Do `change`, a request's whole work: what it writes of a task is recorded, or put back
   * (i-2902). `ofTask`: the request is about a task, so that its failure can say so.
   */
  const recording = <T>(ofTask: boolean, change: () => T): T => {
    recorded = false;
    try {
      return whole(change);
    } catch (e) {
      const left = e instanceof NotPutBack ? e.files : [];
      const thrown = e instanceof NotPutBack ? e.cause : e;
      const own = thrown instanceof Unrecorded ? thrown.says : undefined;
      const why = thrown instanceof Unrecorded ? thrown.cause : thrown;
      const failure = failureIn(why);
      const reason = gitError(failure ?? why);
      if (left.length > 0) {
        const { some } = own ?? TASK_SAYS;
        const paths = left.map((f) => relative(root, f)).join("\n  ");
        throw new HttpError(
          500,
          `${some}, and these files could not be put back. Mend them by hand:\n  ${paths}\nThe reason: ${reason}`,
        );
      }
      if (own) throw new HttpError(500, `${own.none}: ${reason}`);
      // A refusal has its own words, and what fails after the commit has changed something.
      if (!failure || !ofTask || recorded) throw why;
      throw new HttpError(500, `${TASK_SAYS.none}: ${reason}`);
    }
  };

  /** The history line of a task that got its first step. */
  const logStart = (e: TaskEntry, by: string, step: string) =>
    appendHistory(root, e.path, by, "step_start", { field: "step", from: "", to: step });

  const notify = createNotify(opts.workspace, opts.clock);
  const context = createContext(opts.workspace, root, notify, opts.contextPollMs);
  const watch = createWatch(opts.workspace, root, notify, opts.clock, opts.contextPollMs);

  /** Notify the agents that a change to a task concerns (4e5c); after its commit. */
  const tell = (c: Change): Set<string> => {
    const kept = new Set<string>();
    for (const { to, ...note } of taskEvents(c))
      if (notify.notify(to, note) !== undefined) kept.add(to);
    return kept;
  };
  /** The open blockers of an open task, by the files as they are now. */
  const openBlockers = (entries: TaskEntry[], e: TaskEntry): TaskEntry[] =>
    e.state !== "open"
      ? []
      : taskObject(e)
          .blocked_by.map((ref) => resolveRef(entries, ref))
          .filter((b): b is TaskEntry => b?.state === "open");
  /**
   * `done` is resolved now: tell those who have one of `dependents`, tasks that it blocked, when no
   * other blocker is open. Before the change each had one, as `done` was open.
   */
  const tellUnblocked = (done: TaskEntry, dependents: TaskEntry[], by: string) => {
    if (dependents.length === 0) return;
    const { id, title } = taskObject(done);
    const entries = listTaskFiles(root);
    for (const d of dependents) {
      if (openBlockers(entries, d).some((b) => b.nameId !== done.nameId)) continue;
      const t = taskObject(d);
      tell({ before: t, after: t, by, unblockedBy: [{ id, title, resolved: true }] });
    }
  };

  /** POST /api/agents/{name}/context (fl-22rj): the agent's context use, from `flume statusline`. */
  const contextReport = (method: string, name: string, body: Json): [number, unknown] => {
    if (!AGENT_NAME_RE.test(name)) throw new HttpError(400, `agent name '${name}' is not allowed`);
    if (method !== "POST") throw new HttpError(405, `${method} not allowed here`);
    const { tokens, session } = body;
    if (typeof tokens !== "number" || !Number.isInteger(tokens) || tokens < 0)
      throw new HttpError(400, "tokens must be a non-negative integer");
    if (session !== undefined && typeof session !== "string")
      throw new HttpError(400, "session must be a string");
    const reported = context.report(name, session ?? "", tokens);
    if (reported === "unknown") throw new HttpError(404, `no agent '${name}'`);
    if (reported === "foreign")
      throw new HttpError(
        409,
        `agent '${name}' is not known to belong to this workspace (${opts.workspace ?? "none"}); its context was not recorded`,
      );
    // Only flume statusline calls this endpoint: record that it has run for this session (fl-hjfb).
    const e = readEntry(name);
    if (e && session) writeEntry({ ...e, statusline_session: session });
    return [200, { name, tokens }];
  };

  /** Refuse a command on an agent that is known to belong to another workspace (jvx5). */
  const refuseForeign = (e: Entry | undefined) => {
    const why = opts.workspace && foreignRefusal(opts.workspace, e);
    if (why) throw new HttpError(409, why);
  };

  /** start, stop and restart (fl-kwv4); only when the workspace says agents are managed. */
  const session = (
    name: string,
    what: "start" | "stop" | "restart" | "done",
    body: Json,
    by: string,
  ): [number, unknown] => {
    const newWindow = body.new_window === true;
    const noHandover = body.no_handover === true;
    if (!AGENT_NAME_RE.test(name)) throw new HttpError(400, `agent name '${name}' is not allowed`);
    refuseForeign(readEntry(name));
    const ws = opts.workspace;
    if (!ws || !agentsManaged(ws))
      throw new HttpError(409, "agent session management is not enabled in this workspace");
    try {
      if (what === "start") {
        const { task, epic: epicRef, ask_pane: askPane } = body;
        for (const [k, v] of [
          ["task", task],
          ["epic", epicRef],
          ["ask_pane", askPane],
        ] as const)
          if (v !== undefined && typeof v !== "string")
            throw new HttpError(400, `${k} must be a string`);
        if (task !== undefined && epicRef !== undefined)
          throw new HttpError(400, "give task or epic, not both");
        let epic = "";
        // fl-jde4: the task's assignment is checked before launch (a refusal starts nothing) and
        // made after it succeeds. An agent that already owns the task changes nothing.
        let assignTo: TaskEntry | undefined;
        if (epicRef !== undefined || task !== undefined) {
          const entries = listTaskFiles(root);
          const t = resolveRef(entries, (epicRef ?? task) as string);
          if (!t) throw new HttpError(404, `no task ${epicRef ?? task}`);
          const obj = taskObject(t);
          if (epicRef !== undefined) {
            if (obj.kind !== "epic") throw new HttpError(400, `${epicRef} is not an epic`);
            epic = obj.id;
          } else {
            const actor = by === "human" ? undefined : by;
            if (ownerName(t) !== name) {
              bad(() => planAssign(root, obj.id, name, actor, false));
              assignTo = t;
            }
          }
          if (epicRef === undefined && obj.parent) {
            const par = resolveRef(entries, obj.parent);
            epic = par ? taskObject(par).id : "";
          }
        }
        const started = startAgent(name, ws, root, {
          newWindow,
          epic,
          askPane: askPane as string | undefined,
          max: agentsMax(ws),
          by,
        });
        if (assignTo) {
          const t = assignTo;
          const was = taskObject(t);
          const from = was.assignee;
          const assign = () => {
            const r = assignTask(root, t.stem, name, by === "human" ? undefined : by, false);
            if (r.changed)
              appendHistory(root, r.entry.path, by, "assign", {
                field: "assignee",
                from,
                to: name,
              });
            if (r.start?.step) logStart(r.entry, by, r.start.step);
            if (r.changed || r.start) commit(t.nameId, `assign to ${name}`, [t.path]);
            return r;
          };
          let r: ReturnType<typeof assign>;
          try {
            r = assign();
          } catch (e) {
            // The agent runs already, and that cannot be undone.
            const says = `agent ${name} was started, but task ${t.nameId} was not assigned to it`;
            throw new Unrecorded({ none: says, some: says }, e);
          }
          tell({ before: was, after: taskObject(r.entry), by });
        }
        return [200, started];
      }
      if (what === "stop") return [200, stopAgent(name, ws, root, { by })];
      if (what === "done") {
        const { handover = false } = body;
        if (typeof handover !== "boolean") throw new HttpError(400, "handover must be a boolean");
        return [200, doneAgent(name, ws, root, { handover, by })];
      }
      const o = { newWindow, noHandover, max: agentsMax(ws), by };
      return [200, restartAgent(name, ws, root, o)];
    } catch (e) {
      if (e instanceof SessionError) throw new HttpError(e.status, e.message);
      throw e;
    }
  };

  /** Names of agents holding or owning an open task (assignee or owner, task not resolved). */
  const busyNames = (): Set<string> =>
    new Set(
      listTaskFiles(root)
        .filter((e) => e.state === "open")
        .flatMap((e) => {
          const t = taskObject(e);
          return [t.assignee ?? "", t.owner ?? ""];
        }),
    );

  /**
   * For agents by name: the open task an agent has held, by the tasks' histories, when it has a
   * handover note (ypqk): it may come back to that task with the note. Each history is read once.
   */
  const noteTasks = () => {
    let held: Map<string, string> | undefined;
    const read = () => {
      const found = new Map<string, string>();
      for (const e of listTaskFiles(root)) {
        if (e.state !== "open") continue;
        for (const h of historyIn(root, e.path))
          if (h.field === "assignee")
            for (const who of [h.from, h.to])
              if (typeof who === "string" && !found.has(who)) found.set(who, taskObject(e).id);
      }
      return found;
    };
    return (name: string): string | undefined => {
      if (!existsSync(join(root, handoverPath(root, name)))) return undefined;
      held ??= read();
      return held.get(name);
    };
  };

  /** Delete an agent's entry and handover note; any failure is an HttpError naming the path. */
  const dropAgent = (name: string) => {
    handover("DELETE", name, undefined, {});
    try {
      notify.remove(name);
      removeEntry(name);
    } catch (e) {
      throw new HttpError(500, (e as Error).message);
    }
  };

  /** DELETE /api/agents/{name}[?force=1] (fl-6wzr): remove an agent; refused when live, unknown or busy. */
  const agentRemove = (method: string, name: string, force: boolean): [number, unknown] => {
    if (!AGENT_NAME_RE.test(name)) throw new HttpError(400, `agent name '${name}' is not allowed`);
    if (method !== "DELETE") throw new HttpError(405, `${method} not allowed here`);
    const e = readEntry(name);
    if (!e) throw new HttpError(404, `no agent '${name}'`);
    // Not in dropAgent, which prune uses too; force does not skip it.
    refuseForeign(e);
    if (!force) {
      const live = liveness(e);
      const noteOf = noteTasks()(name);
      const why =
        live === "yes"
          ? "is live"
          : live === "unknown"
            ? "may be live (its process could not be checked)"
            : busyNames().has(name)
              ? "holds an open task"
              : noteOf
                ? `has the handover note of open task ${noteOf}`
                : "";
      if (why) throw new HttpError(409, `agent '${name}' ${why}; use --force to remove it anyway`);
    }
    dropAgent(name);
    return [200, { removed: name }];
  };

  /** An agent of this workspace, or one not known to be another's, for its notifications. */
  const notifiable = (name: string): Entry => {
    if (!AGENT_NAME_RE.test(name)) throw new HttpError(400, `agent name '${name}' is not allowed`);
    const e = readEntry(name);
    if (!e) throw new HttpError(404, `no agent '${name}'`);
    refuseForeign(e);
    return e;
  };

  /** GET /api/agents/{name}/notifications and POST .../read (4e5c). Only the agent itself reads. */
  const notifications = (
    method: string,
    name: string,
    what: string | undefined,
    body: Json,
    by: string,
  ): [number, unknown] => {
    if (what !== undefined && what !== "read" && what !== "wait")
      throw new HttpError(404, "no such path");
    // A GET of the wait is answered by openWait.
    if (method !== (what === "read" ? "POST" : "GET"))
      throw new HttpError(405, `${method} not allowed here`);
    const e = notifiable(name);
    if (!what) {
      const start_wait = notify.startWait(name);
      const all = opts.workspace ? readNotifications(opts.workspace, name) : [];
      return [200, { name, notifications: all.filter((n) => isCurrent(n, e)), start_wait }];
    }
    if (by !== name) throw new HttpError(403, `only ${name} itself can read its notifications`);
    const { ids } = body;
    if (!Array.isArray(ids) || ids.some((i) => !Number.isInteger(i)))
      throw new HttpError(400, "ids must be a list of whole numbers");
    return [200, { read: notify.markRead(name, ids), start_wait: notify.startWait(name) }];
  };

  /** GET /api/agents/{name}/notifications/wait (4e5c): the answer stays open until the agent is woken. */
  const openWait = (req: IncomingMessage, res: ServerResponse, name: string, query: string) => {
    const e = notifiable(name);
    if (actorOf(req) !== name)
      throw new HttpError(403, `only ${name} itself can wait for its notifications`);
    const q = new URLSearchParams(query);
    const id = q.get("id") ?? "";
    const started = Number(q.get("started") ?? "x");
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || !Number.isInteger(started))
      throw new HttpError(400, "id and started are required");
    const session = req.headers["x-flume-session"];
    res.writeHead(200, {
      "x-flume-version": startVersion,
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    });
    res.flushHeaders();
    const closed = notify.wait(
      e,
      { id, started, session: typeof session === "string" ? session : "" },
      {
        beat: () => void res.write("\n"),
        finish: (line) => void res.end(line === undefined ? "" : `${line}\n`),
      },
    );
    res.on("close", closed);
  };

  /**
   * POST /api/agents/{name}/stage (fl-dbja): create or update the agent's entry without launching
   * it, and store or clear its staged prompt. A live agent, or one whose liveness is unknown, is refused.
   */
  const agentStage = (method: string, name: string, body: Json): [number, unknown] => {
    if (!AGENT_NAME_RE.test(name)) throw new HttpError(400, `agent name '${name}' is not allowed`);
    if (method !== "POST") throw new HttpError(405, `${method} not allowed here`);
    const { project, role, model, prompt, clear, flexible } = body;
    for (const [k, v] of [
      ["project", project],
      ["role", role],
      ["model", model],
      ["prompt", prompt],
    ] as const)
      if (v !== undefined && typeof v !== "string")
        throw new HttpError(400, `${k} must be a string`);
    for (const [k, v] of [
      ["clear", clear],
      ["flexible", flexible],
    ] as const)
      if (v !== undefined && typeof v !== "boolean")
        throw new HttpError(400, `${k} must be a boolean`);
    if (prompt !== undefined && (prompt as string).trim() === "")
      throw new HttpError(400, "prompt must not be empty");
    if (prompt === undefined && clear !== true)
      throw new HttpError(400, "a prompt or clear true is required");
    if (prompt !== undefined && clear === true)
      throw new HttpError(400, "give a prompt or clear, not both");
    const old = readEntry(name);
    refuseForeign(old);
    const live = liveness(old);
    if (live !== "no")
      throw new HttpError(
        409,
        `agent '${name}' ${live === "yes" ? "is live" : "may be live (its process could not be checked)"}; it cannot be staged while it runs`,
      );
    const now = new Date().toISOString();
    const { staged_prompt: _gone, done: _done, ...rest } = old ?? ({} as Partial<Entry>);
    const entry: Entry = {
      pane: "",
      ...rest,
      name,
      project: (project as string | undefined) ?? old?.project ?? "",
      role: (role as string | undefined) ?? old?.role ?? "",
      created: old?.created ?? now,
      last_launch: old?.last_launch ?? now,
    };
    const m = (model as string | undefined) ?? old?.model;
    if (m) entry.model = m;
    if (flexible === true) entry.flexible = "true";
    else if (flexible === false) delete entry.flexible;
    if (clear !== true) entry.staged_prompt = prompt as string;
    // Never launched, so it has no folder that tells its workspace (jvx5).
    if (!entry.folder && opts.workspace) entry.workspace = real(opts.workspace);
    try {
      writeEntry(entry);
    } catch (e) {
      throw new HttpError(
        500,
        `cannot write ${entryFile(name)}: ${(e as NodeJS.ErrnoException).code ?? (e as Error).message}`,
      );
    }
    return [200, { name, project: entry.project, role: entry.role, staged: clear !== true }];
  };

  /** POST /api/agents/prune (fl-6wzr): remove this workspace's idle agents (ascq); unknown liveness is skipped and counted. */
  const agentPrune = (method: string, body: Json): [number, unknown] => {
    if (method !== "POST") throw new HttpError(405, `${method} not allowed here`);
    const { project, older_than_ms: age, dry_run: dry } = body;
    if (project !== undefined && typeof project !== "string")
      throw new HttpError(400, "project must be a string");
    if (age !== undefined && (typeof age !== "number" || !(age >= 0)))
      throw new HttpError(400, "older_than_ms must be a non-negative number");
    const cutoff = age === undefined ? undefined : Date.now() - (age as number);
    const busy = busyNames();
    const noteTask = noteTasks();
    const names: string[] = [];
    const skipped: string[] = [];
    const own = listEntries().filter(
      (e) => isOwn(opts.workspace, e) && (!project || e.project === project),
    );
    for (const [e, live] of livenessOf(own)) {
      if (live === "yes" || busy.has(e.name)) continue;
      const seen = Date.parse(e.last_seen ?? e.last_launch);
      if (cutoff !== undefined && !(seen < cutoff)) continue;
      if (noteTask(e.name)) continue;
      if (live === "unknown") skipped.push(e.name);
      else names.push(e.name);
    }
    if (dry !== true) for (const n of names) dropAgent(n);
    return [200, { dry_run: dry === true, names, skipped_unknown: skipped }];
  };

  const find = (ref: string): TaskEntry => {
    const e = resolveRef(listTaskFiles(root), ref);
    if (!e) throw new HttpError(404, `no task ${ref}`);
    return e;
  };
  /** Where the human opens the UI: `ui_url`, else this daemon's own address. */
  const address = () =>
    uiAddress(opts.workspace) ?? `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  /** The task object as the list carries it: also which blockers are resolved, and the request. */
  const listed = (e: TaskEntry, entries: TaskEntry[]) => {
    const t = taskObject(e);
    return {
      ...t,
      blocked_by_resolved: resolvedAmong(entries, t.blocked_by),
      request: t.asked_for === "" ? null : requestOf(root, e, address()),
    };
  };
  /** The task object as a reply about one task carries it: also the workflow it follows. */
  const view = (e: TaskEntry) => ({
    ...listed(e, listTaskFiles(root)),
    follows: taskFollows(root, e),
  });
  const bad = <T>(f: () => T): T => {
    try {
      return f();
    } catch (e) {
      if (e instanceof HttpError) throw e;
      if (e instanceof NoRole) throw new HttpError(404, e.message);
      // 422: a layered file has an error; clients print it and exit 1.
      if (e instanceof BrokenLayers) throw new HttpError(422, e.message);
      throw new HttpError(400, (e as Error).message, { cause: e });
    }
  };

  /** Whether the owner hears of an answer of the human (ze2a), just after it was notified. */
  const toldOf = (agent: string, by: string, notified: Set<string>): Told => {
    if (agent === "" || agent === "human") return { agent: "", state: "nobody" };
    if (agent === by) return { agent, state: "itself" };
    if (!readEntry(agent)) return { agent, state: "no agent" };
    const state = notified.has(agent) ? notify.stateOf(agent) : undefined;
    return { agent, state: state ?? "not notified" };
  };

  /**
   * Return a lent task: every file, one commit, and then the owner is told. A human's answer that
   * cannot be recorded has words of its own. `who` is the agent that returns it, undefined for the
   * human.
   */
  const giveBack = (e: TaskEntry, given: Given, who: string | undefined, by: string) => {
    const was = taskObject(e);
    const give = () => {
      const r = returnTask(root, e.nameId, given, who);
      const { path } = r.entry;
      appendHistory(root, path, by, "return", {
        field: "assignee",
        from: r.from,
        to: r.to,
        ...(r.answer ? { answer: r.answer } : {}),
        ...(given.via ? { via: given.via } : {}),
        ...(r.document !== "" ? { document: r.document } : {}),
        ...(r.headings.length > 0 ? { headings: r.headings } : {}),
      });
      const entry = addComment(root, e.nameId, r.comment, who ?? userInfo().username);
      appendHistory(root, path, by, "comment");
      commit(e.nameId, `return to ${r.to === "" ? "nobody" : r.to}`, [path]);
      return { ...r, entry };
    };
    let r: ReturnType<typeof give>;
    try {
      r = bad(give);
    } catch (err) {
      throw was.assignee === "human" && failureIn(err) ? new Unrecorded(ANSWER_SAYS, err) : err;
    }
    const notified = tell({
      before: was,
      after: taskObject(r.entry),
      by,
      how: was.assignee === "human" ? "answered" : "returned",
      answer: r.answer,
      commented: "returned it, with a comment",
    });
    return { ...r, told: was.assignee === "human" ? toldOf(r.to, by, notified) : undefined };
  };

  /** The handover note requests: GET and PUT the note, POST .../read and POST .../mark. */
  const handover = (
    method: string,
    name: string,
    what: string | undefined,
    body: Json,
  ): [number, unknown] => {
    if (!AGENT_NAME_RE.test(name)) throw new HttpError(400, `agent name '${name}' is not allowed`);
    if (what !== undefined && what !== "read" && what !== "mark")
      throw new HttpError(404, "no such path");
    if (what ? method !== "POST" : method !== "PUT" && method !== "GET" && method !== "DELETE")
      throw new HttpError(405, `${method} not allowed here`);
    // DELETE (fl-fcut): remove the note, if any; used by `flume agent remove` and `prune`.
    if (method === "DELETE") {
      const path = handoverPath(root, name);
      const had = existsSync(join(root, path));
      if (had) {
        rmSync(join(root, path), { force: true });
        try {
          rmdirSync(dirname(join(root, path)));
        } catch {}
        commitAs(`agent ${name}: remove handover note`, [path]);
      }
      return [200, { removed: had }];
    }
    const save = (note: Handover, change: string) => {
      writeHandover(root, note);
      commitAs(`agent ${name}: ${change}`, [handoverPath(root, name)]);
    };
    const current = (): Handover | undefined => {
      try {
        return readHandover(root, name);
      } catch (e) {
        throw new HttpError(422, (e as Error).message);
      }
    };
    const now = new Date().toISOString();
    // Reading the note changes nothing (fl-c64j): only a launch or mark read sets read.
    if (method === "GET") {
      const note = current();
      if (!note) throw new HttpError(404, `no handover note for ${name}`);
      return [200, { note }];
    }
    if (!what) {
      const text = body.body;
      if (typeof text !== "string" || text.trim() === "")
        throw new HttpError(400, "body is required");
      const old = body.force === true ? undefined : current();
      if (old && old.read === "")
        throw new HttpError(
          409,
          `the previous handover note for ${name} (written ${old.written}) was never read.\nRead it (flume agent handover show), then mark it read before replacing it (flume agent handover mark read).`,
        );
      const note = {
        agent: name,
        written: now,
        machine: hostname(),
        read: "",
        body: withTitle(`Handover for ${name}`, text.endsWith("\n") ? text : `${text}\n`),
      };
      save(note, "write handover note");
      // What asked for it has been done.
      notify.drop(name, "handover");
      return [200, { note }];
    }
    const old = current();
    if (!old) throw new HttpError(404, `no handover note for ${name}`);
    if (what === "read") {
      // unread_only (a launch): a note already read is left as it is.
      if (body.unread_only === true && old.read !== "")
        return [200, { note: old, previous_read: old.read }];
      const note = { ...old, read: now };
      save(note, "read handover note");
      return [200, { note, previous_read: old.read }];
    }
    if (typeof body.read !== "boolean") throw new HttpError(400, "read must be true or false");
    if (!body.read && old.read === "") return [200, { changed: false, note: old }];
    const note = { ...old, read: body.read ? now : "" };
    save(note, `mark handover note ${body.read ? "read" : "unread"}`);
    return [200, { changed: true, note }];
  };

  /**
   * Requests that neither read nor write the task files are answered in every form (fl-n7wu). For
   * the others each request asks, as a branch switch can change the files under a running daemon.
   */
  const ANY_FORM =
    /^\/api\/(status|stop|environment|agents\/[^/]+\/(context|notifications(\/[^/]+)?))\/?$/;

  const handle = (method: string, url: URL, body: Json, by: string): [number, unknown] => {
    if (!ANY_FORM.test(url.pathname)) {
      try {
        requireCurrentForm(root, { daemon: true });
      } catch (e) {
        throw new HttpError(409, (e as Error).message);
      }
    }
    const log = (e: TaskEntry, action: string, data: HistoryData = {}) =>
      appendHistory(root, e.path, by, action, data);
    /** PATCH with workflow: the choice of a task that has not started, or a started one's change. */
    const changeWorkflow = (e: TaskEntry, { workflow, consent, ...rest }: Json) => {
      const other = Object.keys(rest)[0];
      if (other !== undefined)
        throw new HttpError(400, `workflow and consent go in a request of their own, not ${other}`);
      if (workflow === undefined) throw new HttpError(400, "consent is only for workflow");
      if (workflow !== null && typeof workflow !== "string")
        throw new HttpError(400, "workflow must be a string or null");
      if (consent !== undefined && typeof consent !== "string")
        throw new HttpError(400, "consent must be a string");
      const actor = by === "human" ? undefined : by;
      const author = actor ?? userInfo().username;
      const was = taskObject(e);
      const r = bad(() => setWorkflow(root, e.nameId, workflow ?? "", { consent, actor, author }));
      if (r.changed) {
        log(r.entry, "update", { field: "workflow", from: r.from, to: r.to });
        if (r.commented) log(r.entry, "comment");
        if (r.step !== "") logStart(r.entry, by, r.step);
        commit(e.nameId, "update workflow", [r.entry.path]);
        if (r.commented)
          tell({
            before: was,
            after: taskObject(r.entry),
            by,
            commented: "changed its workflow, with a comment",
          });
      }
      return view(r.entry);
    };
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] !== "api") throw new HttpError(404, `no such path ${url.pathname}`);
    const [, a, id, c] = parts;
    const allow = (...ms: string[]) => {
      if (!ms.includes(method)) throw new HttpError(405, `${method} not allowed here`);
    };
    if (a === "status" && parts.length === 2) {
      allow("GET");
      const push = opts.workspace ? pushFacts(opts.workspace, root) : undefined;
      return [200, { version: packageVersion(), commit: startCommit, root, push }];
    }
    if (a === "environment" && parts.length === 2) {
      // POST /api/environment (fl-hjfb): save and commit one `flume doctor` result.
      allow("POST");
      const r = cleanResult(body);
      if (!r) throw new HttpError(400, "the body is not a flume doctor result");
      const file = saveResult(root, r);
      commitAs(`environment: ${r.kind} result`, [file]);
      return [200, { file }];
    }
    if (a === "check" && parts.length === 2) {
      allow("GET");
      const problems = checkProject(root);
      return [200, { ok: problems.length === 0, problems }];
    }
    if (a === "roadmap" && parts.length === 2) {
      allow("GET");
      const text = readRoadmap(root);
      if (text === undefined) throw new HttpError(404, `there is no ${roadmapPath(root)}`);
      return [200, { sections: roadmapView(root, text) }];
    }
    if (a === "prime" && parts.length === 2) {
      allow("GET");
      const project = url.searchParams.get("project") ?? "";
      const role = url.searchParams.get("role") ?? "";
      return [200, bad(() => primeAnswer(root, project, role))];
    }
    if (a === "guides" && parts.length === 3) {
      allow("GET");
      const name = decodeURIComponent(parts[2] as string);
      const project = url.searchParams.get("project") ?? "";
      const r = bad(() => readGuide(root, project, name));
      if (!r)
        throw new HttpError(404, `no guide named '${name}' (flume guide list shows the guides)`);
      if (!r.ok) throw new HttpError(r.layers ? 422 : 400, r.error);
      return [200, r.guide];
    }
    if (a === "templates" && parts.length === 3) {
      allow("GET");
      const part = decodeURIComponent(parts[2] as string);
      const project = url.searchParams.get("project") ?? "";
      return [200, { part, text: bad(() => templateFor(root, project, part)) }];
    }
    if (a === "agents" && id === "prune" && parts.length === 3) return agentPrune(method, body);
    if (a === "agents" && c === "stage" && parts.length === 4)
      return agentStage(method, id as string, body);
    if (a === "agents" && c === undefined && parts.length === 3)
      return agentRemove(method, id as string, url.searchParams.get("force") === "1");
    if (a === "agents" && c === "handover" && parts.length <= 5)
      return handover(method, id as string, parts[4], body);
    if (a === "agents" && c === "notifications" && parts.length <= 5)
      return notifications(method, id as string, parts[4], body, by);
    if (a === "agents" && c === "context" && parts.length === 4)
      return contextReport(method, id as string, body);
    if (
      a === "agents" &&
      (c === "start" || c === "stop" || c === "restart" || c === "done") &&
      parts.length === 4
    ) {
      allow("POST");
      return session(id as string, c, body, by);
    }
    if (a === "stop" && parts.length === 2) {
      allow("POST");
      return [200, { ok: true }];
    }
    if (a !== "tasks") throw new HttpError(404, `no such path ${url.pathname}`);
    if (parts.length === 2) {
      allow("GET", "POST");
      if (method === "POST") {
        const {
          title,
          kind,
          parent,
          project,
          area,
          slug,
          body: text,
          blocked_by,
          related,
          assignee: assignTo,
          workflow,
          actor,
          ...rest
        } = body;
        const unknown = Object.keys(rest);
        if (unknown.length) throw new HttpError(400, `unknown field ${unknown[0]}`);
        if (typeof title !== "string" || title.trim() === "")
          throw new HttpError(400, "title is required");
        if (kind !== undefined && typeof kind !== "string")
          throw new HttpError(400, "kind must be a string");
        if (parent !== undefined && parent !== null && typeof parent !== "string")
          throw new HttpError(400, "parent must be a task ID");
        if (project !== undefined && (typeof project !== "string" || !SEGMENT_RE.test(project)))
          throw new HttpError(400, "project must be a plain name");
        for (const [k, v] of [
          ["area", area],
          ["slug", slug],
        ] as const)
          if (v !== undefined && typeof v !== "string")
            throw new HttpError(400, `${k} must be a string`);
        if (text !== undefined && typeof text !== "string")
          throw new HttpError(400, "body must be a string");
        for (const [k, v] of [
          ["blocked_by", blocked_by],
          ["related", related],
        ] as const)
          if (v !== undefined && (!Array.isArray(v) || v.some((x) => typeof x !== "string")))
            throw new HttpError(400, `${k} must be a list of task IDs`);
        if (assignTo !== undefined && typeof assignTo !== "string")
          throw new HttpError(400, "assignee must be a string");
        if (workflow !== undefined && typeof workflow !== "string")
          throw new HttpError(400, "workflow must be a string");
        if (actor !== undefined && typeof actor !== "string")
          throw new HttpError(400, "actor must be a string");
        const e = bad(() =>
          createTask(root, {
            title,
            kind: (kind as string | undefined) ?? "feature",
            parent: (parent as string | null | undefined) ?? undefined,
            project: project as string | undefined,
            area: area as string | undefined,
            slug: slug as string | undefined,
            body: text as string | undefined,
            blockedBy: blocked_by as string[] | undefined,
            related: related as string[] | undefined,
            assignee: assignTo as string | undefined,
            workflow: workflow as string | undefined,
            actor: actor as string | undefined,
          }),
        );
        log(e, "create", { title, kind: taskObject(e).kind });
        // Held from the start: the history reads as create, then assign from nobody.
        if (assignTo !== undefined)
          log(e, "assign", { field: "assignee", from: "", to: assignTo as string });
        const { step } = taskObject(e);
        if (step !== "") logStart(e, by, step);
        commit(e.nameId, `create ${title}`, [e.path]);
        tell({ after: taskObject(e), by });
        return [201, view(e)];
      }
      const state = url.searchParams.get("state") ?? "open";
      if (!["open", "resolved", "all"].includes(state))
        throw new HttpError(400, "state must be open, resolved or all");
      const kind = url.searchParams.get("kind");
      const area = url.searchParams.get("area");
      const parent = url.searchParams.get("parent");
      const assignee = url.searchParams.get("assignee");
      const blockedBy = url.searchParams.get("blocked_by");
      const entries = listTaskFiles(root);
      const blocked =
        blockedBy === null ? null : (resolveRef(entries, blockedBy)?.nameId ?? blockedBy);
      const parentId = parent === null ? null : (resolveRef(entries, parent)?.nameId ?? parent);
      const tasks = entries
        .filter((e) => state === "all" || e.state === state)
        .flatMap((e) => {
          try {
            const { body: _body, comments: _comments, fields: _fields, ...t } = listed(e, entries);
            return [t];
          } catch {
            return [];
          }
        })
        .filter(
          (t) =>
            (kind === null || t.kind === kind) &&
            (area === null || t.area === area) &&
            (parentId === null || t.parent === parentId) &&
            (assignee === null || t.assignee === assignee) &&
            (blocked === null ||
              t.blocked_by.some((r) => (resolveRef(entries, r)?.nameId ?? r) === blocked)),
        )
        .sort((x, y) => x.created.localeCompare(y.created) || x.id.localeCompare(y.id));
      return [200, tasks];
    }
    if (parts.length === 4 && c === "history") {
      allow("GET");
      const e = find(id as string);
      return [200, bad(() => readHistory(root, e.nameId))];
    }
    if (parts.length === 4 && c === "step") {
      allow("GET");
      const e = find(id as string);
      return [200, bad(() => taskStep(root, e.nameId))];
    }
    if (parts.length === 5 && c === "step") {
      const what = parts[4];
      if (what !== "complete" && what !== "back" && what !== "go")
        throw new HttpError(404, `no such path ${url.pathname}`);
      allow("POST");
      const e = find(id as string);
      const { comment, next, step, consent } = body;
      for (const [k, v] of [
        ["comment", comment],
        ["next", next],
        ["step", step],
        ["consent", consent],
      ] as const)
        if (v !== undefined && typeof v !== "string")
          throw new HttpError(400, `${k} must be a string`);
      if (what !== "complete" && step === undefined) throw new HttpError(400, "step is required");
      const actor = by === "human" ? undefined : by;
      const was = taskObject(e);
      const o = { comment, actor, author: actor ?? userInfo().username };
      const move: StepMove = bad(() =>
        what === "complete"
          ? completeStep(root, e.nameId, { ...o, next: next as string | undefined })
          : what === "back"
            ? sendBack(root, e.nameId, step as string, o)
            : goStep(root, e.nameId, step as string, {
                ...o,
                consent: consent as string | undefined,
              }),
      );
      const u = move.entry;
      const done = u.state === "resolved";
      log(u, `step_${what}`, { field: "step", from: move.from, to: move.to });
      if (move.holder) {
        const { field, from, to } = move.holder;
        log(u, "assign", { field, from, to });
      }
      if (move.commented) log(u, "comment");
      if (done) log(u, "close", { resolution: "done" });
      commit(
        u.nameId,
        `step ${what} ${what === "complete" ? move.from : move.to}`,
        done ? [e.path, u.path] : [u.path],
      );
      const did = {
        complete: done ? "completed its last step" : `completed the step ${move.from}`,
        back: `sent it back to the step ${move.to}`,
        go: `put it at the step ${move.to}`,
      }[what];
      tell({
        before: was,
        after: taskObject(u),
        by,
        commented: move.commented ? `${did}, with a comment` : undefined,
      });
      const dependents = done ? openDependents(listTaskFiles(root), u.nameId) : [];
      tellUnblocked(u, dependents, by);
      const blocks = dependents.map((d) => d.nameId);
      // The change is made: a step that cannot be read now is reported by GET, not here.
      const reply = done
        ? {
            id: u.nameId,
            state: u.state,
            workflow: taskObject(u).workflow,
            step: "",
            complete: taskObject(u).complete,
            instructions: "",
            documents: [],
          }
        : bad(() => stepNow(root, u.nameId));
      const holder = what === "back" ? { holder: move.holder?.text ?? "" } : {};
      return [200, { ...reply, ended: move.from, blocks, ...holder }];
    }
    if (parts.length === 5 && c === "plan") {
      const e = find(id as string);
      const what = parts[4];
      if (what === "next") {
        allow("GET");
        const next = bad(() => nextGroup(root, e.nameId));
        const group = next?.group;
        const opening = next?.opening ?? "";
        return [
          200,
          {
            complete: group === undefined,
            group: group ?? null,
            text: group ? (opening && `${opening}\n\n`) + formatGroup(group) : "",
            opening,
            guides: group ? bad(() => groupGuides(root, e.nameId, group)) : [],
          },
        ];
      }
      if (what === "done" || what === "skip") {
        allow("POST");
        const items = body.items;
        if (!Array.isArray(items)) throw new HttpError(400, "items must be a list");
        const to = what === "done" ? "done" : "skipped";
        const reason = typeof body.reason === "string" ? body.reason : undefined;
        const u = bad(() => markPlan(root, e.nameId, items as string[], to, reason));
        log(u, `plan_${what}`, { items: items as string[], ...(reason ? { reason } : {}) });
        commit(e.nameId, `plan ${what} ${items.join(" ")}`, [u.path]);
        return [200, view(u)];
      }
      throw new HttpError(404, `no such path ${url.pathname}`);
    }
    if (parts.length === 5 && c === "parts") {
      allow("GET", "PUT", "DELETE");
      const e = find(id as string);
      const part = decodeURIComponent(parts[4] as string);
      if (method === "GET") {
        const text = bad(() => readPart(root, e.nameId, part));
        if (text === undefined)
          throw new HttpError(
            404,
            `task ${e.nameId} has no ${part} yet; start from the template: flume task template ${part}`,
          );
        return [200, { part, text }];
      }
      if (method === "PUT") {
        if (typeof body.text !== "string") throw new HttpError(400, "text is required");
        const u = bad(() => writePart(root, e.nameId, part, body.text as string));
        log(u, "write", { part });
        commit(e.nameId, `write ${part}`, [u.path]);
        return [200, view(u)];
      }
      const u = bad(() => removePart(root, e.nameId, part));
      log(u, "remove", { part });
      commit(e.nameId, `remove ${part}`, [u.path]);
      return [200, view(u)];
    }
    if (parts.length === 3 || (parts.length === 4 && c !== undefined)) {
      const ref = id as string;
      if (parts.length === 3) {
        allow("GET", "PATCH");
        const e = find(ref);
        if (method === "GET") return [200, view(e)];
        if (body.workflow !== undefined || body.consent !== undefined)
          return [200, changeWorkflow(e, body)];
        const unknown = Object.keys(body).filter(
          (k) => !(PATCH_FIELDS as readonly string[]).includes(k),
        );
        if (unknown.length) throw new HttpError(400, `unknown field ${unknown[0]}`);
        const was = taskObject(e) as Json;
        const blockers = "blocked_by" in body ? openBlockers(listTaskFiles(root), e) : [];
        const r = bad(() =>
          updateTask(root, ref, body, commits ? (files) => rewritable(root, files) : undefined),
        );
        const u = r.entry;
        const now = taskObject(u) as Json;
        for (const k of Object.keys(body))
          if (JSON.stringify(was[k]) !== JSON.stringify(now[k]))
            log(u, "update", { field: k, from: was[k], to: now[k] });
        for (const n of r.renamed)
          appendHistory(root, n.path, by, "rename", { from: n.from, to: n.to });
        const change = `update ${Object.keys(body).join(", ")}`;
        (r.renamed.length > 0 ? commitRename : commit)(u.nameId, change, r.paths);
        if (blockers.length > 0 && openBlockers(listTaskFiles(root), u).length === 0) {
          const unblockedBy = blockers.map((b) => ({
            ...(taskObject(b) as Held),
            resolved: false,
          }));
          tell({ before: was as unknown as Held, after: taskObject(u), by, unblockedBy });
        }
        return [200, view(u)];
      }
      if (c === "comments") {
        allow("POST");
        const e = find(ref);
        const author =
          typeof body.author === "string" && body.author.trim() !== ""
            ? body.author.trim()
            : userInfo().username;
        const u = bad(() => addComment(root, ref, body.text as string, author));
        log(u, "comment");
        commit(e.nameId, "add a comment", [u.path]);
        tell({ before: taskObject(e), after: taskObject(u), by, commented: "commented on it" });
        return [200, view(u)];
      }
      if (c === "assign") {
        allow("POST");
        const e = find(ref);
        const { assignee, actor, force } = body;
        if (typeof assignee !== "string") throw new HttpError(400, "assignee is required");
        if (actor !== undefined && typeof actor !== "string")
          throw new HttpError(400, "actor must be a string");
        const was = taskObject(e);
        const r = bad(() => assignTask(root, ref, assignee, actor, force === true));
        if (r.changed)
          log(r.entry, "assign", {
            field: "assignee",
            from: was.assignee,
            to: assignee,
          });
        if (r.start?.step) logStart(r.entry, by, r.start.step);
        if (r.changed || r.start) commit(e.nameId, `assign to ${assignee}`, [e.path]);
        tell({ before: was, after: taskObject(r.entry), by });
        return [200, view(r.entry)];
      }
      if (c === "ask" || c === "return") {
        allow("POST");
        const e = find(ref);
        const { actor, details, result, consent, answer: given } = body;
        if (actor !== undefined && typeof actor !== "string")
          throw new HttpError(400, "actor must be a string");
        const who = actor === undefined ? undefined : (actor as string);
        const author = who ?? userInfo().username;
        const was = taskObject(e);
        if (c === "ask") {
          const { assignee, for: forWhat, document, headings, standalone } = body;
          if (typeof assignee !== "string") throw new HttpError(400, "assignee is required");
          if (typeof forWhat !== "string") throw new HttpError(400, "for is required");
          if (details !== undefined && typeof details !== "string")
            throw new HttpError(400, "details must be a string");
          if (document !== undefined && (typeof document !== "string" || document === ""))
            throw new HttpError(400, "document must be the name of a part");
          if (
            headings !== undefined &&
            (!Array.isArray(headings) || headings.some((h) => typeof h !== "string"))
          )
            throw new HttpError(400, "headings must be a list of strings");
          if (standalone !== undefined && typeof standalone !== "boolean")
            throw new HttpError(400, "standalone must be true or false");
          const about = { question: details, document, headings, standalone } as About;
          const r = bad(() => askTask(root, ref, assignee, forWhat, who, about));
          let u = r.entry;
          const text = r.comment === "" ? undefined : r.comment;
          log(u, "ask", {
            field: "assignee",
            from: was.assignee,
            to: assignee,
            asked_for: r.askedFor,
            ...(r.document !== "" ? { document: r.document } : {}),
            ...(r.headings.length > 0 ? { headings: r.headings } : {}),
          });
          if (text !== undefined) {
            u = bad(() => addComment(root, ref, text, author));
            log(u, "comment");
          }
          commit(e.nameId, `ask ${assignee} for ${r.askedFor}`, [u.path]);
          const commented =
            text === undefined ? undefined : `lent it to ${assignee}, with a question`;
          tell({ before: was, after: taskObject(u), by, how: "asked", commented });
          return [200, view(u)];
        }
        if (given !== undefined && !isAnswer(given))
          throw new HttpError(400, `answer must be one of ${Object.keys(ANSWERS).join(", ")}`);
        // The human may approve without a word; returnTask refuses an agent that gives none.
        const alone = given === "approved" && result === undefined && consent === undefined;
        if (!alone && (result === undefined) === (consent === undefined))
          throw new HttpError(400, "give either result or consent");
        if (result !== undefined && typeof result !== "string")
          throw new HttpError(400, "result must be a string");
        if (consent !== undefined && typeof consent !== "string")
          throw new HttpError(400, "consent must be a string");
        const r = giveBack(e, { result, consent, answer: given }, who, by);
        return [200, { ...view(r.entry), ...(r.told ? { told: r.told } : {}) }];
      }
      if (c === "close" || c === "reopen") {
        allow("POST");
        const e = find(ref);
        if (c === "close" && e.state === "resolved")
          throw new HttpError(409, `task ${ref} is already resolved`);
        if (c === "reopen" && e.state === "open")
          throw new HttpError(409, `task ${ref} is already open`);
        if (c === "close" && taskObject(e).kind === "epic") {
          const open = openChildren(root, e.nameId);
          if (open.length > 0)
            throw new HttpError(
              409,
              `epic ${e.nameId} has open children: ${open.join(", ")}; close each one first`,
            );
        }
        const was = taskObject(e);
        let commented = false;
        let dropped: string | undefined;
        if (c === "close" && body.dropped !== undefined) {
          if (typeof body.dropped !== "string" || body.dropped.trim() === "")
            throw new HttpError(400, "dropped needs a reason");
          dropped = body.dropped.trim();
        }
        if (c === "close" && body.unblock !== undefined && typeof body.unblock !== "boolean")
          throw new HttpError(400, "unblock must be true or false");
        if (c === "close" && body.consent !== undefined) {
          if (typeof body.consent !== "string")
            throw new HttpError(400, "consent must be a string");
          if (dropped !== undefined)
            throw new HttpError(400, "consent is only for closing as done, not with dropped");
        }
        if (c === "close" && dropped === undefined) {
          const actor = by === "human" ? undefined : by;
          const text = bad(() => {
            try {
              return closeComment(root, e, { consent: body.consent as string | undefined, actor });
            } catch (err) {
              if (err instanceof StepsLeft) throw new HttpError(409, err.message);
              throw err;
            }
          });
          if (text !== "") {
            bad(() => addComment(root, ref, text, actor ?? userInfo().username));
            log(e, "comment");
            commented = true;
          }
        }
        if (dropped !== undefined) {
          const author =
            typeof body.author === "string" && body.author.trim() !== ""
              ? body.author.trim()
              : userInfo().username;
          bad(() => addComment(root, ref, dropped as string, author));
          commented = true;
        }
        const u =
          c === "close"
            ? bad(() =>
                resolveTask(root, ref, new Date(), dropped === undefined ? "done" : "dropped"),
              )
            : reopenTask(root, ref);
        log(u, c, c === "close" ? { resolution: dropped === undefined ? "done" : "dropped" } : {});
        if (c === "reopen") {
          commit(e.nameId, "reopen", [e.path, u.path]);
          return [200, view(u)];
        }
        // blocked_by is a record, not a gate: closing only reports the dependents, or clears them.
        const dependents = openDependents(listTaskFiles(root), e.nameId);
        const unblock = body.unblock === true;
        if (unblock)
          for (const d of dependents) {
            const next = bad(() => unblockTask(root, d.stem, e.nameId));
            log(next, "update", {
              field: "blocked_by",
              from: taskObject(d).blocked_by,
              to: taskObject(next).blocked_by,
            });
          }
        commit(e.nameId, "close", [
          e.path,
          u.path,
          ...(unblock ? dependents.map((d) => d.path) : []),
        ]);
        tell({
          before: was,
          after: taskObject(u),
          by,
          commented: commented
            ? `${dropped === undefined ? "closed" : "dropped"} it, with a comment`
            : undefined,
        });
        tellUnblocked(u, dependents, by);
        const ids = dependents.map((d) => d.nameId);
        return [200, { ...view(u), blocks: unblock ? [] : ids, unblocked: unblock ? ids : [] }];
      }
    }
    throw new HttpError(404, `no such path ${url.pathname}`);
  };

  const send = (
    res: ServerResponse,
    status: number,
    payload: unknown,
    more: Record<string, string> = {},
  ) => {
    const text = JSON.stringify(payload);
    res.writeHead(status, {
      ...more,
      "x-flume-version": startVersion,
      "content-type": "application/json; charset=utf-8",
      "content-length": Buffer.byteLength(text),
    });
    res.end(text);
  };

  // Browser attacks: DNS rebinding (foreign Host) and cross-site writes (foreign Origin).
  const guard = (req: IncomingMessage): Caller => {
    const { port } = server.address() as AddressInfo;
    const caller = callerOf(req, port, () => uiHost(opts.workspace));
    if (!caller) throw new HttpError(403, "foreign Host header");
    // For the host of ui_url, answer() looks at the Origin of the few requests it takes.
    const origin = caller === "local" ? req.headers.origin : undefined;
    if (origin !== undefined && req.method !== "GET" && req.method !== "HEAD") {
      const own = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
      if (!own.includes(origin)) throw new HttpError(403, "foreign Origin header");
    }
    return caller;
  };

  const say = (line: string) => process.stderr.write(`flume: ${line}\n`);
  const wholeRepo = createWholeRepo();
  const documents = {
    root,
    workspace: opts.workspace,
    uiDir: opts.uiDir ?? UI_DIR,
    wholeRepo,
    waiting: createWaiting(root, opts.workspace, notify.stateOf, (opts.clock ?? realClock).now),
  };
  const login = createLogin(opts.workspace, say, opts.wrongPasswordWaitMs);

  const sendReply = (res: ServerResponse, r: DocumentReply, more: Record<string, string> = {}) => {
    res.writeHead(r.status, {
      ...r.headers,
      ...more,
      "content-length": Buffer.byteLength(r.body),
    });
    res.end(r.body);
  };

  /**
   * POST /api/waiting/{id}/answer (ze2a): the one change that a page can make, for the task `id`. Who
   * asks is settled before anything of the tasks is read; what an agent's headers say counts for nothing.
   */
  const answerRequest = (
    req: IncomingMessage,
    res: ServerResponse,
    caller: Caller,
    id: string,
    raw: string,
  ) => {
    if (!fromOwnPage(req))
      throw new HttpError(403, "an answer is taken only from flume's own page");
    if (!/^application\/json\s*(;|$)/i.test(req.headers["content-type"] ?? ""))
      throw new HttpError(415, "the answer must be application/json");
    const gate = caller === "local" ? { headers: {} } : login.answer(req);
    if ("reply" in gate) {
      sendReply(res, gate.reply);
      return;
    }
    const repo = listRepos(root, undefined)[0] as Repo;
    const on = { root, repo, waiting: documents.waiting };
    try {
      const r = recording(false, () =>
        takeAnswer(on, id, raw, (given) => ({
          told: giveBack(find(id), given, undefined, "human").told,
        })),
      );
      send(res, r.status, r.body, gate.headers);
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      send(res, e.status, { error: withoutFolder(e.message) }, gate.headers);
    }
  };
  /** A reason for another device: it names no folder of this computer above the tasks repo. */
  const withoutFolder = (text: string) => {
    let top = root;
    try {
      top = git(root, ["rev-parse", "--show-toplevel"]).trim();
    } catch {}
    return [root, real(root), top]
      .sort((a, b) => b.length - a.length)
      .reduce((t, dir) => t.replaceAll(`${dir}/`, "").replaceAll(dir, "the tasks repo"), text);
  };

  /**
   * Answer a request that has arrived whole. Everything is done before it returns, so writes stay
   * serialized, but for a login (checking a password takes a while) and a read of whole repos: these
   * give a promise.
   */
  const answer = (
    req: IncomingMessage,
    res: ServerResponse,
    caller: Caller,
    raw: string,
  ): Promise<void> | undefined => {
    const method = req.method ?? "GET";
    // The path as sent, never cleaned up: the reading addresses are matched against it.
    const target = req.url ?? "/";
    const cut = target.indexOf("?");
    const path = cut < 0 ? target : target.slice(0, cut);
    const route = readRoute(path);
    const reading = method === "GET" || method === "HEAD";
    const answered = answeredTask(method, target);
    if (answered !== undefined) {
      answerRequest(req, res, caller, answered, raw);
      return;
    }
    let more: Record<string, string> = {};
    // The host of ui_url gets the reading addresses, after the login if there is one, and nothing
    // else; it never reaches handle.
    if (caller !== "local") {
      const page = ["home", "docs", "waiting"].includes(route?.at ?? "");
      const asked = `${method} ${path}`;
      const own =
        asked === "GET /api/login"
          ? login.status(req)
          : asked === "POST /api/logout"
            ? login.logOut(req)
            : undefined;
      if (own) {
        sendReply(res, own);
        return;
      }
      const posted = page && method === "POST" ? login.post(req, target, raw) : undefined;
      if (posted) return posted.then((r) => sendReply(res, r));
      if (!(route && reading))
        throw new HttpError(403, "only reading the documents is allowed from this address");
      const gate = login.read(req, page);
      if ("reply" in gate) {
        sendReply(res, gate.reply);
        return;
      }
      more = gate.headers;
    }
    const who = caller === "local" ? req.headers["x-flume-agent"] : undefined;
    if (typeof who === "string" && who) {
      try {
        const sess = req.headers["x-flume-session"];
        const its = sessionOf(req);
        const was = touchSeen(who, typeof sess === "string" ? sess : undefined, (e) =>
          isOwn(opts.workspace, e) ? its : {},
        );
        if (its.claude_inbox && its.claude_inbox !== was?.claude_inbox) notify.inboxKnown(who);
      } catch {}
    }
    // This computer has no login (documents spec). Answered whatever the tasks repo's form is.
    const only = path === "/api/login" ? "GET" : path === "/api/logout" ? "POST" : undefined;
    if (only) {
      if (method !== only) throw new HttpError(405, `${method} not allowed here`);
      send(res, 200, { logged_in: false });
      return;
    }
    if (route) {
      if (!reading) throw new HttpError(405, `${method} not allowed here`);
      const query = new URLSearchParams(cut < 0 ? "" : target.slice(cut + 1));
      const canAnswer = () => caller === "local" || !("reply" in login.answer(req));
      const r = answerRead(documents, route, query, canAnswer);
      const headers = { ...more, "x-flume-version": startVersion };
      if (r instanceof Promise) return r.then((late) => sendReply(res, late, headers));
      sendReply(res, r, headers);
      return;
    }
    const waiting = /^\/api\/agents\/([^/]+)\/notifications\/wait\/?$/.exec(path);
    if (waiting && method === "GET") {
      openWait(req, res, waiting[1] as string, cut < 0 ? "" : target.slice(cut + 1));
      return;
    }
    const url = new URL(target, "http://127.0.0.1");
    let body: Json = {};
    if (raw.trim() !== "") {
      try {
        const j = JSON.parse(raw);
        if (j === null || typeof j !== "object" || Array.isArray(j)) throw new Error();
        body = j as Json;
      } catch {
        throw new HttpError(400, "the request body is not a JSON object");
      }
    }
    const run = () => handle(method, url, body, actorOf(req));
    const ofTask = url.pathname.startsWith("/api/tasks");
    const [status, payload] = method === "GET" ? run() : recording(ofTask, run);
    if (url.pathname === "/api/stop") {
      res.on("finish", () => opts.onStop?.());
    }
    send(res, status, payload);
  };

  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    let caller: Caller | undefined;
    const fail = (e: unknown) => {
      if (e instanceof HttpError) send(res, e.status, { error: e.message });
      // What went wrong inside (it can name folders) is for this computer only.
      else if (caller === "local") send(res, 500, { error: (e as Error).message });
      else send(res, 500, { error: "the daemon could not read that" });
    };
    try {
      // First: who asks. Nothing of the request is read or acted on before this.
      caller = guard(req);
    } catch (e) {
      fail(e);
      return;
    }
    const from = caller;
    const elsewhere =
      answeredTask(req.method, req.url ?? "") === undefined
        ? ELSEWHERE_BODY_BYTES
        : ANSWER_BODY_BYTES;
    const most = from === "local" ? Number.POSITIVE_INFINITY : elsewhere;
    const tooLarge = () =>
      send(res, 413, { error: "the request is too large" }, { connection: "close" });
    if (Number(req.headers["content-length"] ?? 0) > most) {
      tooLarge();
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (d: Buffer) => {
      if (size > most) return;
      size += d.length;
      if (size > most) tooLarge();
      else chunks.push(d);
    });
    req.on("end", () => {
      if (size > most) return;
      try {
        answer(req, res, from, Buffer.concat(chunks).toString("utf8"))?.catch(fail);
      } catch (e) {
        fail(e);
      }
    });
  });
  // No limit on the number of headers, only Node's on their size: Node 22 drops those over the
  // limit without a word, and a proxy's header among them would make its request a local one.
  server.maxHeadersCount = 0;

  return new Promise((resolveStart, reject) => {
    server.once("error", reject);
    server.listen(opts.port ?? 0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      // Only now: a second `flume serve` that cannot start leaves what the first one holds alone.
      if (opts.workspace) forgetHolds(opts.workspace);
      const pusher = commits && opts.workspace ? startPusher(opts.workspace, root, say) : undefined;
      resolveStart({
        server,
        url: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise<void>((done) => {
            context.close();
            watch.close();
            notify.close();
            pusher?.close();
            wholeRepo.close();
            server.close(() => done());
            server.closeAllConnections();
          }),
      });
    });
  });
}
