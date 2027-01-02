import { readFileSync } from "node:fs";
import { Command } from "@commander-js/extra-typings";
import { historyColumns } from "../core/history.ts";
import { guideBlocks } from "../core/plan-guides.ts";
import { xmlBlock } from "../core/prime.ts";
import { ANSWERS, headingList, isAnswer, type TaskRequest } from "../core/requests.ts";
import type { Follows, StepView, TaskWorkflow } from "../core/task-steps.ts";
import { withoutFields } from "../core/taskfile.ts";
import { commentTime } from "../core/update.ts";
import { actorName, isAgent } from "../daemon/actor.ts";
import { daemonUrl, findWorkspace, noDaemon, request } from "../daemon/index.ts";
import { act, Usage } from "./program.ts";
import { currentProject, defaultHelp, notBoth, WORKSPACE_OPTION } from "./project-scope.ts";
import { showLayers } from "./show-layers.ts";
import { readStdin } from "./stdin.ts";
import { NO_HEADER, printTable } from "./table.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

function readText(path: string): string {
  if (path === "-") return readStdin();
  try {
    return readFileSync(path, "utf8");
  } catch (e) {
    throw new Usage(`cannot read ${path}: ${(e as Error).message}`);
  }
}

const ids = (v: string) =>
  v
    .split(",")
    .map((x) => x.trim())
    .filter((x) => x !== "");

/** Task fields as the CLI names them; the API uses underscores. */
const FIELDS: Record<string, string> = {
  title: "title",
  kind: "kind",
  area: "area",
  slug: "slug",
  project: "project",
  parent: "parent",
  "blocked-by": "blocked_by",
  related: "related",
  workflow: "workflow",
};

/** The fields with one value that an empty value clears. */
const CLEARED = ["parent", "project", "workflow"];

// biome-ignore lint/suspicious/noExplicitAny: JSON from the daemon
type Task = any;

interface Opts {
  kind?: string;
  area?: string;
  slug?: string;
  project?: string;
  workspace?: boolean;
  parent?: string;
  blockedBy?: string;
  related?: string;
  body?: string;
  bodyFile?: string;
  file?: string;
  remove?: boolean;
  reason?: string;
  dropped?: string;
  closed?: boolean;
  all?: boolean;
  allProjects?: boolean;
  assignee?: string;
  text?: string;
  force?: boolean;
  for?: string;
  document?: string;
  heading?: string[];
  standalone?: boolean;
  comment?: string;
  next?: string;
  workflow?: string;
  consent?: string;
  answer?: string;
  unblock?: boolean;
  layers?: boolean;
  json?: boolean;
  header?: boolean;
}

/** One `flume task <sub>`: `pos` are the declared arguments, `o` the declared options. */
export async function task(cwd: string, sub: string, pos: string[], o: Opts): Promise<number> {
  const json = o.json === true;
  try {
    if (o.body !== undefined && o.bodyFile !== undefined)
      throw new Usage("use --body or --body-file, not both");
    if (o.text !== undefined && o.bodyFile !== undefined)
      throw new Usage("use --text or --body-file, not both");
    if (o.closed && o.all) throw new Usage("use --closed or --all, not both");
    notBoth(o);
    if (sub === "skip" && (o.reason ?? "").trim() === "")
      throw new Usage("skip needs --reason TEXT");
    if (sub === "close" && o.dropped !== undefined && o.dropped.trim() === "")
      throw new Usage("--dropped needs a REASON");
    if (sub === "close" && o.dropped !== undefined && o.consent !== undefined)
      throw new Usage("use --dropped or --consent, not both: dropping a task needs no consent");
    if (sub === "write" && o.remove && o.file !== undefined)
      throw new Usage("use --file or --remove, not both");
    if (sub === "comment" && o.text === undefined && o.bodyFile === undefined)
      throw new Usage("comment needs --text or --body-file");
    if (sub === "update" && o.consent !== undefined && pos[1] !== "workflow")
      throw new Usage("--consent is only for the field workflow");
    if (sub === "return" && o.answer !== undefined && !isAnswer(o.answer))
      throw new Usage(`--answer is one of: ${Object.keys(ANSWERS).join(", ")}`);
    if (sub === "return" && (pos[1] === undefined) === (o.consent === undefined))
      if (pos[1] !== undefined || o.answer !== "approved")
        throw new Usage("return needs either RESULT or --consent TEXT");
    if (sub === "ask" && o.for === undefined) throw new Usage("ask needs --for WHAT");
    if (o.heading !== undefined && o.document === undefined)
      throw new Usage("--heading needs --document NAME, the document it is in");
    if (o.standalone && o.document !== undefined)
      throw new Usage("use --document or --standalone, not both");
    if (sub === "new" && (pos[0] as string).trim() === "") throw new Usage("the title is empty");

    // Read any input before talking to the daemon.
    let body: string | undefined = o.body;
    if (sub === "new" && o.bodyFile !== undefined) body = readText(o.bodyFile);

    const text = sub === "write" && !o.remove ? readText(o.file ?? "-") : undefined;
    if (sub === "update" && !((pos[1] as string) in FIELDS))
      throw new Failure(
        `flume: unknown field '${pos[1]}'; fields: ${Object.keys(FIELDS).join(", ")}`,
      );
    const url = daemonUrl(cwd);
    const call = async (method: string, path: string, payload?: unknown) => {
      const r = url ? await request(url, method, path, payload) : undefined;
      if (!r) throw new Failure(noDaemon(cwd).trimEnd());
      if (r.status >= 400)
        throw new Failure(`flume: ${r.body?.error ?? `request failed (${r.status})`}`);
      return r.body;
    };
    const show = (t: Task, text: string) => out(json ? JSON.stringify(t) : text);
    const enc = encodeURIComponent;
    // With FLUME_URL set and no workspace here, the daemon says where its flume.yaml is.
    const scope = async (project = o.project, changes?: "--workspace") => {
      const root = findWorkspace(cwd) ? undefined : (await call("GET", "/api/status")).root;
      return currentProject(cwd, { project, workspace: o.workspace, root, changes });
    };
    /** The project whose tasks a list shows, "" for every task. */
    const listedProject = async () => (o.allProjects ? "" : await scope());

    if (sub === "new") {
      const payload: Record<string, unknown> = {
        title: pos[0],
        kind: o.kind ?? "feature",
      };
      if (o.area !== undefined) payload.area = o.area;
      if (o.slug !== undefined) payload.slug = o.slug;
      if (o.parent !== undefined) payload.parent = o.parent;
      const project = await scope(o.project, "--workspace");
      if (project) payload.project = project;
      if (body !== undefined) payload.body = body;
      if (o.blockedBy !== undefined) payload.blocked_by = ids(o.blockedBy);
      if (o.related !== undefined) payload.related = ids(o.related);
      if (o.workflow !== undefined) payload.workflow = o.workflow;
      if (o.assignee !== undefined) {
        payload.assignee = o.assignee;
        if (isAgent()) payload.actor = actorName();
      }
      const t = await call("POST", "/api/tasks", payload);
      show(t, t.id);
    } else if (sub === "show" && pos[1] !== undefined) {
      const r = await call("GET", `/api/tasks/${enc(pos[0] as string)}/parts/${enc(pos[1])}`);
      if (json) out(JSON.stringify(r));
      else process.stdout.write(r.text);
    } else if (sub === "show") {
      const t = await call("GET", `/api/tasks/${enc(pos[0] as string)}`);
      if (json) out(JSON.stringify(t));
      else {
        const stored = t.request ? withoutFields(t.fields, SHOWN_BELOW) : t.fields;
        process.stdout.write(`${stored}\nparts: ${t.parts.join(", ")}\n`);
        if (t.follows) out(`follows: ${followsText(t.follows)}`);
        if (t.blocked_by_resolved?.length > 0) out(`blocked-by: ${blockedByText(t)}`);
        if (t.request) out(requestText(t));
      }
    } else if (sub === "write") {
      const base = `/api/tasks/${enc(pos[0] as string)}/parts/${enc(pos[1] as string)}`;
      const t = o.remove ? await call("DELETE", base) : await call("PUT", base, { text });
      if (json) out(JSON.stringify(t));
    } else if (sub === "next") {
      const r = await call("GET", `/api/tasks/${enc(pos[0] as string)}/plan/next`);
      if (json) out(JSON.stringify(r));
      else if (r.complete) out("The plan is complete: every item is done or skipped.");
      else {
        process.stdout.write(r.text);
        if (r.guides.length > 0) process.stdout.write(`\n${guideBlocks(r.guides).join("\n")}`);
      }
    } else if (sub === "done" || sub === "skip") {
      const t = await call("POST", `/api/tasks/${enc(pos[0] as string)}/plan/${sub}`, {
        items: pos.slice(1),
        ...(sub === "skip" ? { reason: o.reason } : {}),
      });
      if (json) out(JSON.stringify(t));
    } else if (sub === "template" && o.layers) {
      const code = showLayers([{ key: "template", target: "template", arg: pos[0] }], {
        project: currentProject(cwd, { project: o.project }),
        json,
      });
      if (code !== 0) return code;
    } else if (sub === "template") {
      const project = await scope();
      const q = project ? `?project=${enc(project)}` : "";
      const r = await call("GET", `/api/templates/${enc(pos[0] as string)}${q}`);
      if (json) out(JSON.stringify(r));
      else process.stdout.write(r.text);
    } else if (sub === "list") {
      const q = new URLSearchParams({
        state: o.all ? "all" : o.closed ? "resolved" : "open",
      });
      if (o.kind !== undefined) q.set("kind", o.kind);
      if (o.area !== undefined) q.set("area", o.area);
      if (o.parent !== undefined) q.set("parent", o.parent);
      if (o.assignee !== undefined) q.set("assignee", o.assignee);
      if (o.blockedBy !== undefined) q.set("blocked_by", o.blockedBy);
      let list: Task[] = await call("GET", `/api/tasks?${q}`);
      const only = await listedProject();
      if (only) list = list.filter((t) => t.project === only);
      if (json) out(JSON.stringify(list));
      else {
        // The column is there only when a listed task has a blocker.
        const blocked = list.some((t) => t.blocked_by.length > 0);
        // The OWNER column is there only when a listed task is lent (fl-jde4).
        const lent = list.some((t) => t.asked_for);
        // The STEP column is there only when a listed task is at a step (fl-whhc).
        const stepped = list.some((t) => t.step);
        printTable(
          [
            "ID",
            "KIND",
            "AREA",
            "PROJECT",
            "STATE",
            ...(stepped ? ["STEP"] : []),
            ...(lent ? ["OWNER"] : []),
            "ASSIGNEE",
            "TITLE",
            ...(blocked ? ["BLOCKED-BY"] : []),
          ],
          list.map((t) => [
            t.id,
            t.kind,
            t.area,
            t.project ?? "",
            t.state,
            ...(stepped ? [t.step] : []),
            ...(lent ? [t.owner] : []),
            waitingText(t),
            t.title,
            ...(blocked ? [blockedByText(t)] : []),
          ]),
          o.header,
        );
      }
    } else if (sub === "requests") {
      const all: Task[] = await call("GET", "/api/tasks?assignee=human");
      const only = await listedProject();
      // A request with no recorded time is older than every other: "" sorts first.
      const key = (t: Task) => `${t.request.since} ${t.id}`;
      const list = all
        .filter((t) => t.request && (!only || t.project === only))
        .sort((a, b) => (key(a) < key(b) ? -1 : 1));
      if (json) out(JSON.stringify(list));
      else if (list.length === 0)
        out(`No request waits on the human${only ? ` in project ${only}` : ""}.`);
      else out(list.map((t) => `${t.id}  ${t.title}\n${requestText(t)}`).join("\n\n"));
    } else if (sub === "history") {
      const list: Task[] = await call("GET", `/api/tasks/${enc(pos[0] as string)}/history`);
      if (json) out(JSON.stringify(list));
      else printTable(["TIME", "BY", "ACTION", "DETAILS"], list.map(historyColumns), o.header);
    } else if (sub === "assign" || sub === "claim") {
      const who = pos[1] ?? process.env.AGENT_NAME;
      if (!who)
        throw new Usage(
          '$AGENT_NAME is not set, so there is no "yourself" to assign to: name who to assign the task to, or launch the agent with flume agent',
        );
      const t = await call("POST", `/api/tasks/${enc(pos[0] as string)}/assign`, {
        assignee: who,
        force: o.force,
        ...(isAgent() ? { actor: actorName() } : {}),
      });
      warnBlocked(t);
      if (json) out(JSON.stringify(t));
      // Claiming prints the workflow and step too (fl-whhc). The task is taken even if they cannot be read.
      else if (t.workflow && (sub === "claim" || pos[1] === undefined)) {
        const r = await request(url as string, "GET", `/api/tasks/${enc(t.id)}/step`);
        if (r?.status === 200) out(workflowText(r.body as TaskWorkflow));
        const problem = r?.status === 200 ? r.body.problem : r?.body?.error;
        if (r?.status !== 200 || problem)
          err(`warning: ${problem ?? "the workflow could not be read"}`);
      }
    } else if (sub === "step") {
      const r: TaskWorkflow = await call("GET", `/api/tasks/${enc(pos[0] as string)}/step`);
      show(r, workflowText(r));
      if (r.problem) throw new Failure(`flume: ${r.problem}`);
    } else if (sub.startsWith("step ")) {
      const what = sub.slice(5);
      const r = await call("POST", `/api/tasks/${enc(pos[0] as string)}/step/${what}`, {
        ...(pos[1] !== undefined ? { step: pos[1] } : {}),
        ...(o.comment !== undefined ? { comment: o.comment } : {}),
        ...(o.next !== undefined ? { next: o.next } : {}),
        ...(o.consent !== undefined ? { consent: o.consent } : {}),
      });
      if (r.blocks.length > 0) err(dependentsText(r.id, r.blocks));
      const text = r.state === "resolved" ? `task ${r.id} is done` : stepText(r);
      show(r, r.holder ? `${text}\n\n${r.holder}` : text);
    } else if (sub === "ask") {
      const t = await call("POST", `/api/tasks/${enc(pos[0] as string)}/ask`, {
        assignee: pos[1],
        for: o.for,
        ...(pos[2] !== undefined ? { details: pos[2] } : {}),
        ...(o.document !== undefined ? { document: o.document } : {}),
        ...(o.heading !== undefined ? { headings: o.heading } : {}),
        ...(o.standalone ? { standalone: true } : {}),
        ...(isAgent() ? { actor: actorName() } : {}),
      });
      if (json) out(JSON.stringify(t));
    } else if (sub === "return") {
      const t = await call("POST", `/api/tasks/${enc(pos[0] as string)}/return`, {
        ...(o.answer !== undefined ? { answer: o.answer } : {}),
        ...(o.consent !== undefined ? { consent: o.consent } : {}),
        ...(pos[1] !== undefined ? { result: pos[1] } : {}),
        ...(isAgent() ? { actor: actorName() } : {}),
      });
      const line = json ? "" : untoldText(t);
      if (line !== "") err(`flume: ${line}`);
      if (json) out(JSON.stringify(t));
    } else if (sub === "update") {
      const key = FIELDS[pos[1] as string] as string;
      const v = pos[2] as string;
      if (key === "project" && v !== "") await scope(v); // as --project: one that flume.yaml names
      const value = key === "blocked_by" || key === "related" ? ids(v) : v;
      const t = await call("PATCH", `/api/tasks/${enc(pos[0] as string)}`, {
        [key]: v === "" && (CLEARED.includes(key) || Array.isArray(value)) ? null : value,
        ...(o.consent !== undefined ? { consent: o.consent } : {}),
      });
      if (json) out(JSON.stringify(t));
    } else if (sub === "comment") {
      const text = o.text ?? readText(o.bodyFile as string);
      const t = await call("POST", `/api/tasks/${enc(pos[0] as string)}/comments`, {
        text,
        ...(isAgent() ? { author: actorName() } : {}),
      });
      if (json) out(JSON.stringify(t));
    } else {
      const payload =
        sub === "close"
          ? {
              ...(o.dropped !== undefined
                ? { dropped: o.dropped, ...(isAgent() ? { author: actorName() } : {}) }
                : {}),
              ...(o.consent !== undefined ? { consent: o.consent } : {}),
              ...(o.unblock ? { unblock: true } : {}),
            }
          : undefined;
      const t = await call("POST", `/api/tasks/${enc(pos[0] as string)}/${sub}`, payload);
      if (t.blocks?.length > 0) err(dependentsText(t.id, t.blocks));
      if (t.unblocked?.length > 0)
        err(`removed ${t.id} from blocked-by of: ${t.unblocked.join(", ")}`);
      if (json) out(JSON.stringify(t));
    }
    return 0;
  } catch (e) {
    if (e instanceof Usage) {
      throw e;
    }
    if (e instanceof Failure) {
      err(e.message);
      return 1;
    }
    throw e;
  }
}

class Failure extends Error {}

const dependentsText = (id: string, blocks: string[]): string =>
  `${blocks.length} open ${blocks.length === 1 ? "task lists" : "tasks list"} ${id} as blocked-by: ${blocks.join(", ")}`;

/** A step as an agent reads it: instructions, what to write with its template, how to end it. */
function stepText(s: StepView): string {
  const documents = s.documents.map(
    ({ part, template }) =>
      `Document to write: ${part} (flume task write ${s.id} ${part} --file PATH)\n${
        template === ""
          ? "It has no template."
          : `<template part="${part}">\n${template.trimEnd()}\n</template>`
      }`,
  );
  return [
    `Task ${s.id} is at step ${s.step} (workflow ${s.workflow}).`,
    s.instructions.trimEnd(),
    ...documents,
    `To end the step: flume task step complete ${s.id} --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back ${s.id} STEP --comment TEXT.`,
  ]
    .filter((x) => x !== "")
    .join("\n\n");
}

/** A task's workflow and then its step, as whoever takes the task reads them. */
function workflowText(s: TaskWorkflow): string {
  const text = xmlBlock("workflow", { name: s.workflow }, s.workflow_text);
  if (s.problem) return text.trimEnd();
  const step =
    s.step === ""
      ? `Task ${s.id} follows workflow ${s.workflow}, which has no steps.`
      : stepText(s);
  return `${text}\n${step}`;
}

/** The workflow a task follows and what it came from, or why that cannot be worked out. */
function followsText(f: Follows): string {
  if (f.problem !== undefined) return `cannot be worked out: ${f.problem}`;
  const from = {
    task: "chosen for this task",
    kind: "from its kind",
    default: "the default",
    "": "",
  };
  return `${f.workflow} (${from[f.from]}${f.started ? "" : ", once it starts"})`;
}

/** What to know when the task's owner was not told of the human's answer, or "". */
function untoldText({ id, told }: Task): string {
  switch (told?.state) {
    case "not running":
      return `${told.agent} is not running. It gets the answer when it is started.`;
    case "no way":
      return `${told.agent} runs, but flume cannot wake it. It gets the answer with its next flume command. To tell it now, give it this line: flume agent notifications read`;
    case "not notified":
      return `flume could not notify ${told.agent}. Tell it yourself: flume task show ${id} comments`;
    case "no agent":
      return `there is no agent ${told.agent}, so nobody is told. Give the task to another agent: flume task assign ${id} NAME`;
    default:
      return "";
  }
}

/** Who has the task, and what they are asked for when it is lent: "human, for decision". */
const waitingText = (t: Task): string =>
  t.asked_for ? `${t.assignee}, for ${t.asked_for}` : t.assignee;

/** The fields of task.yaml that requestText says in words: task show leaves them out above it. */
const SHOWN_BELOW = [
  "asked_by",
  "asked_at",
  "asked_question",
  "asked_document",
  "asked_headings",
  "asked_sha256",
];

/** The whole request of a lent task, for people. A line with nothing to say is left out. */
function requestText(t: Task): string {
  const r: TaskRequest = t.request;
  const at = new Date(r.since);
  const since = Number.isNaN(at.getTime()) ? r.since : commentTime(at);
  const named = r.headings.length > 0 ? `, ${headingList(r.headings)}` : "";
  const change = { "": "", changed: " (changed since it was asked)", removed: GONE }[r.change];
  const gone = r.change === "removed" ? [] : r.missing_headings;
  return [
    `waiting-on: ${waitingText(t)} (owner: ${t.owner || "none"})`,
    ...(r.by || since ? [`asked by: ${[r.by, since].filter(Boolean).join(", ")}`] : []),
    ...(r.document ? [`about: ${r.document}${named}${change}`] : []),
    ...gone.map((h) => `no longer in ${r.document}: "${h}"`),
    ...(r.since ? [] : [`question: in the task's comments (flume task show ${t.id} comments)`]),
    `open: ${r.url}`,
    ...(r.question ? ["", ...r.question.trimEnd().split(/\r?\n/).map(indented)] : []),
  ].join("\n");
}
const GONE = " (gone since it was asked)";
const indented = (line: string): string => (line === "" ? "" : `  ${line}`);

/** A task's blockers for people: each ID, marked when that task is resolved. */
const blockedByText = (t: Task): string =>
  (t.blocked_by as string[])
    .map((id) => (t.blocked_by_resolved?.includes(id) ? `${id} (resolved)` : id))
    .join(", ");

/** Warn, without stopping the claim, when a task just taken still has open blockers (fl-rb2j). */
function warnBlocked(t: Task): void {
  const open = (t.blocked_by as string[]).filter((id) => !t.blocked_by_resolved?.includes(id));
  if (open.length === 0) return;
  const [tasks, them] = open.length === 1 ? ["task", "it"] : ["tasks", "them"];
  err(
    `warning: ${t.id} is blocked by open ${tasks}: ${open.join(", ")}; finish ${them} before starting on it`,
  );
}

const RELATIONS =
  "\nblocked-by and related are plain records. flume does not stop anyone claiming or closing a\nblocked task, and does not clear blocked-by when the blocker resolves (unless it is closed\nwith: task close <id> --unblock).\ntask claim and assign warn about open blockers, but do not stop the claim.";

const NAMES = `
The folder is named AREA-SLUG-ID, or AREA-EPIC-SLUG-ID in an epic (--parent), whose area it gets.
Area: one lowercase word of at most 10 letters and digits; reuse one in use (flume task list).
Slug: at most 20 characters (10 for an epic), words joined by hyphens; give a short one.
`;

const ASK_HELP = `
A task has an owner (responsible for it) and an assignee (who has it now), usually the same
name. ask lends it: the assignee becomes NAME, the owner stays, and the task is waiting on NAME
until NAME runs: flume task return ID "<result>". When the human has answered an agent, that agent
returns it for them, with their words: flume task return ID --answer ANSWER --consent "TEXT".
--answer says whether they approved (see below); leave it out for input and action. Never more than two:
a task that is lent cannot be lent on; it is returned and its owner asks the next one. A task with
no owner can be lent too (to human: "needs the human's go"). An agent can lend only a task it owns,
and cannot ask itself. The human is never refused.

An agent that asks the human gives a question in [details], and says what to look at:
  flume task ask ID human --for decision --document design --heading "Decisions" "Do you agree?"
  flume task ask ID human --for action --standalone "Please run npm login on this computer."
--document is a part of the task (flume task show ID lists them; not comments), and --heading a
heading of it, as it stands there; with none the whole document is meant. --standalone says that
the question stands by itself and nothing has to be read. One request is about one document and
gets one answer; it can name several headings. Another document is another request. When the human
has answered, return the task before you write anything into the document, such as that it was
approved: a change before that is recorded as made while they were asked.

The human answers by telling an agent, or in the web UI. The answer is the comment on the task: read
it, whatever a notification said. It begins with one of these, except for input and action:
  Approved.                     Go on.
  Approved with comments.       Take the comments into account and go on, without asking again.
  Not approved, comments only.  Deal with the comments and ask again.
Never send an answer to the web UI's address yourself.
flume task requests prints every request that waits on the human.

Ask the human once, on the task, and not in your own session as well.

--for common words: input (a fact, thoughts, or a pick between options), decision (a go or no-go),
review (findings; the comment says on what), validation (does it do what was asked),
action (a step only they can do: a login, a permission, a command outside the sandbox). Of the human
all but input and action ask for approval. Any other short text is accepted: use review, or <kind>-review (security-review) when the kind matters.
Anything longer than 40 characters, or on more than one line, goes in [details].`;

/** What an agent gives as --consent, for the help of the commands that need the human's approval. */
const CONSENT = `An agent gives the human's words: what they told you, or what another agent recorded on the task,
and then say who recorded them. The words become a comment under your name.`;

/** `flume task step`: the current step, and the commands that end it. */
function stepCommand() {
  const step = new Command("step")
    .description(
      "the task's workflow and current step; complete it, send it back, or put it at any step",
    )
    .argument("<id>")
    .argument("[more...]")
    .usage("[options] ID | complete ID | back ID STEP | go ID STEP")
    .option("--json", "print the daemon's JSON")
    .action(function (id, more, o) {
      return act(this, () => {
        if (more.length > 0)
          throw new Usage(
            "a step ends in one of two ways: flume task step complete ID, or flume task step back ID STEP",
          );
        return task(process.cwd(), "step", [id], o);
      });
    });
  const end = (name: string, description: string) => {
    const c = new Command(name).description(description).argument("<id>");
    step.addCommand(c);
    return c.option("--json", "print the daemon's JSON");
  };
  // --json given to `step` itself is read by it, so the subcommands take the options of both.
  const run = (c: Command, name: string, pos: string[]) =>
    act(c, () => task(process.cwd(), `step ${name}`, pos, c.optsWithGlobals() as Opts));
  end("complete", "end the current step; the last one closes the task as done")
    .option("--comment <text>", "what you did (an agent must give it)")
    .option("--next <step>", "the step to do next (default: the first in the file that can start)")
    .action(function (id) {
      return run(this as unknown as Command, "complete", [id]);
    });
  end("back", "send the task back to a complete step")
    .argument("<step>")
    .option("--comment <text>", "why it goes back (an agent must give it)")
    .addHelpText(
      "after",
      "\nAn agent that sends back a task another agent holds has it from then on, and assigns it on with\nflume task assign ID NAME, without --force. A task that is the human's stays as it is,\nalso when they have lent it.",
    )
    .action(function (id, to) {
      return run(this as unknown as Command, "back", [id, to]);
    });
  end("go", "put the task at any step, with the human's approval")
    .argument("<step>")
    .option("--consent <text>", "the human's words that approve it (an agent must give them)")
    .addHelpText(
      "after",
      `
STEP and every step that needs it are then to be done; the steps it needs count as complete.
The human can leave out --consent.
${CONSENT}`,
    )
    .action(function (id, to) {
      return run(this as unknown as Command, "go", [id, to]);
    });
  return step;
}

/** The `flume task` group: every subcommand declares its arguments and options here. */
export function taskCommand(): Command {
  const group = new Command("task").description(
    "new, show, list, requests, update, comment, assign, claim, ask, return, write, step, ...",
  );
  group.addHelpText(
    "after",
    "\nPaths for --body-file and --file: a dash means standard input.\nclaim and assign warn about open blocked-by tasks, but do not stop the claim.",
  );
  // Each subcommand's action hands its parsed values to task(); a refused combination is a usage error.
  const sub = (name: string, description: string) => {
    const c = new Command(name).description(description);
    group.addCommand(c);
    return c;
  };
  const run = (c: Pick<Command, "error">, name: string, pos: string[], o: Opts) =>
    act(c, () => task(process.cwd(), name, pos, o));
  const J = "--json";
  const JD = "print the daemon's JSON";

  sub("new", "create a task; prints its ID")
    .argument("<title>")
    .option("-k, --kind <kind>", "task kind: feature (default), bug, chore, docs, research or epic")
    .option("--area <area>", "the part of the work it is about; required without --parent")
    .option("--slug <slug>", "short words for the folder name (default: from the title)")
    .option("--project <p>", "the task's project")
    .option(...WORKSPACE_OPTION)
    .addHelpText("after", defaultHelp("the task has none (the workspace's)", true))
    .option("--parent <id>", "parent task")
    .option("--blocked-by <ids>", "comma separated task IDs")
    .option("--related <ids>", "comma separated task IDs")
    .option("--assignee <name>", "hold the task from the start: an agent name, or human")
    .option("--workflow <name>", "the workflow for this task (default: from its kind and project)")
    .option("--body <text>", "the body text")
    .option("--body-file <path>", "the body from a file; a dash means standard input")
    .option(J, JD)
    .addHelpText(
      "after",
      `\nExample: flume task new "Ship search" --area web --slug search --blocked-by k7tm --related q3rp,m2xd${NAMES}${RELATIONS}\nWith --assignee the task is held by that name from the start, as task assign would leave it; an agent ($AGENT_NAME) names only its own project's tasks, as for assign.`,
    )
    .action(function (title, o) {
      return run(this, "new", [title], o);
    });
  sub("show", "the task's fields and parts; or one part's text")
    .argument("<id>")
    .argument("[part]", "a part name, such as body, plan or comments")
    .option(J, JD)
    .action(function (id, part, o) {
      return run(this, "show", part === undefined ? [id] : [id, part], o);
    });
  sub("write", "replace a part's text (standard input by default), or remove the part")
    .argument("<id>")
    .argument("<part>", "any plain name, such as body, design or plan")
    .option("--file <path>", "read the text from a file; a dash means standard input")
    .option("--remove", "remove the part")
    .option(J, JD)
    .action(function (id, part, o) {
      return run(this, "write", [id, part], o);
    });
  sub("next", "print the current plan group (heading and items)")
    .argument("<id>")
    .option(J, JD)
    .action(function (id, o) {
      return run(this, "next", [id], o);
    });
  sub("done", "mark plan items done, as in: done ID 1.1 1.2")
    .argument("<id>")
    .argument("<items...>")
    .option(J, JD)
    .action(function (id, items, o) {
      return run(this, "done", [id, ...items], o);
    });
  sub("skip", "mark plan items skipped, with the reason")
    .argument("<id>")
    .argument("<items...>")
    .option("--reason <text>", "why the items are skipped")
    .option(J, JD)
    .action(function (id, items, o) {
      return run(this, "skip", [id, ...items], o);
    });
  group.addCommand(stepCommand());
  sub("template", "print the template to start a part from")
    .argument("<part>")
    .option("--project <p>", "this project's template, from any folder")
    .addHelpText("after", defaultHelp())
    .option("--layers", "print the template with the file each section came from (reads the files)")
    .option(J, JD)
    .action(function (part, o) {
      return run(this, "template", [part], o);
    });
  sub("history", "print the task's change history, oldest first")
    .argument("<id>")
    .option(...NO_HEADER)
    .option(J, JD)
    .action(function (id, o) {
      return run(this, "history", [id], o);
    });
  sub("list", "list tasks: ID, kind, area, project, state, assignee, title")
    .addHelpText(
      "after",
      "\nIn a project's folder (its repository, a folder in it, or a git worktree of it) only that\nproject's tasks are listed, not those of other projects or of no project. Elsewhere in the\nworkspace a flume agent ($AGENT_NAME) with a registered project sees that project's; anyone\nelse sees every task.",
    )
    .option("--project <p>", "only this project's tasks, from any folder")
    .option("--all-projects", "every project's tasks, and those of no project, from any folder")
    .option("--closed", "resolved tasks only")
    .option("--all", "open and resolved tasks")
    .option("--kind <k>", "only this kind")
    .option("--area <a>", "only this area")
    .option("--parent <id>", "only children of this task")
    .option("--assignee <name>", "only this assignee (a name, or human)")
    .option("--blocked-by <id>", "only tasks that list this ID in blocked-by")
    .option(...NO_HEADER)
    .option(J, JD)
    .action(function (o) {
      return run(this, "list", [], o);
    });
  sub("requests", "print every request that waits on the human: what is asked, and what to look at")
    .addHelpText(
      "after",
      "\nThe one that has waited longest comes first. The projects are those of flume task list, which also\nlists the tasks the human simply holds.",
    )
    .option("--project <p>", "only this project's requests, from any folder")
    .option("--all-projects", "every project's requests, and those of no project, from any folder")
    .option(J, "print the task objects as JSON; the request of each is under request")
    .action(function (o) {
      return run(this, "requests", [], o);
    });
  sub(
    "update",
    "set a field: title, kind, area, slug, project, parent, blocked-by, related or workflow",
  )
    .argument("<id>")
    .argument("<field>")
    .argument(
      "<value>",
      "for blocked-by and related: comma separated IDs; empty clears (also project, parent and workflow)",
    )
    .option("--consent <text>", "the human's words that approve a new workflow for a started task")
    .option(J, JD)
    .addHelpText(
      "after",
      `\nUntil a task is first claimed or assigned, anyone can choose its workflow (flume workflow lists\nthem); an empty value leaves it to flume.yaml again. After that it changes only with the human's\napproval: an agent gives their words with --consent, which adds them as a comment. The task then\nbegins at the new workflow's first step, and its documents stay. A task that has started cannot\nbecome an epic, which has no workflow.\n\nSetting area, slug, project or parent renames the folder or moves it (also with the value it\nhas), and an epic's tasks follow the epic. The ID stays. [[links]] to the old name in roadmap.md\nand in the tasks' Markdown files get the new one; commit your own changes to them first.\nA new title does not rename the folder.\n${RELATIONS}`,
    )
    .action(function (id, field, value, o) {
      return run(this, "update", [id, field, value], o);
    });
  sub("comment", "add a comment to comments.md")
    .argument("<id>")
    .option("--text <text>", "the comment")
    .option("--body-file <path>", "the comment from a file; a dash means standard input")
    .option(J, JD)
    .action(function (id, o) {
      return run(this, "comment", [id], o);
    });
  sub("assign", "hold the task: NAME, or yourself ($AGENT_NAME)")
    .addHelpText(
      "after",
      "\nAn agent ($AGENT_NAME) can take only a task of its own project (flume agent --project) or a task with no project; --force does not change that.\nA blocker still open (blocked-by) is named in a warning on standard error; the task is taken anyway.",
    )
    .argument("<id>")
    .argument("[name]", "a name, or human")
    .option("--force", "take it even when someone holds it (or has it lent)")
    .option(J, JD)
    .action(function (id, name, o) {
      return run(this, "assign", name === undefined ? [id] : [id, name], o);
    });
  sub("claim", "same as: assign ID (to yourself)")
    .addHelpText(
      "after",
      "\nAn agent ($AGENT_NAME) can take only a task of its own project (flume agent --project) or a task with no project; --force does not change that.\nA blocker still open (blocked-by) is named in a warning on standard error; the task is taken anyway.",
    )
    .argument("<id>")
    .option("--force", "take it even when someone holds it")
    .option(J, JD)
    .action(function (id, o) {
      return run(this, "claim", [id], o);
    });
  sub("ask", "lend the task to NAME, asking for something (the owner stays)")
    .argument("<id>")
    .argument("<name>", "an agent name, or human")
    .argument("[details]", "the question, or more about the ask; added as a comment")
    .requiredOption("--for <what>", "what you ask for: one line, 40 characters at most")
    .option("--document <name>", "the document of the task it is about: a part, such as design")
    .option(
      "--heading <text>",
      "a heading of that document to look at; give it again for another",
      (v: string, all: string[] | undefined) => [...(all ?? []), v],
    )
    .option("--standalone", "the question stands by itself: no document has to be read")
    .option(J, JD)
    .addHelpText("after", ASK_HELP)
    .action(function (id, name, details, o) {
      return run(this, "ask", details === undefined ? [id, name] : [id, name, details], o);
    });
  sub("return", "give a lent task back to its owner, with the result as a comment")
    .usage("[options] ID [--answer ANSWER] RESULT | ID [--answer ANSWER] --consent TEXT")
    .argument("<id>")
    .argument("[result]", "what you are giving back; added as a comment")
    .option(
      "--consent <text>",
      "the human's words, when they have answered you; takes RESULT's place",
    )
    .option(
      "--answer <answer>",
      "the human's answer: approved, approved-with-comments or comments (not approved)",
    )
    .option(J, JD)
    .addHelpText(
      "after",
      `
You need not know who the owner is. Without an owner the task is left with no holder.

RESULT is for the one the task is lent to (the human can always give one). When the task is lent to
the human and they have answered you, return it for them with --consent and the human's words,
whoever owns it: do not ask them to run a command. The words become a comment under your name.

--answer is required when the human was asked for approval: for anything but input and action, where
it is left out, as it is for a task lent to an agent.
  approved                Approved as it stands. The human may leave out RESULT.
  approved-with-comments  Approved. The comments are taken into account, without asking again.
  comments                Not approved. The comments are dealt with, and then it is asked again.
When their words leave open which one it is, ask them: never take comments for an approval.`,
    )
    .action(function (id, result, o) {
      return run(this, "return", result === undefined ? [id] : [id, result], o);
    });
  sub("close", "resolve the task as done, or as dropped with --dropped REASON")
    .argument("<id>")
    .option("--dropped <reason>", "resolve as dropped (not done); REASON is added as a comment")
    .option("--consent <text>", "the human's words that approve closing it with steps left")
    .option("--unblock", "remove this task from the blocked-by of the open tasks that list it")
    .option(J, JD)
    .addHelpText(
      "after",
      `
To close a task with steps left as done, an agent needs the human's approval and --consent.
${CONSENT}
Anyone may drop a task.`,
    )
    .action(function (id, o) {
      return run(this, "close", [id], o);
    });
  sub("reopen", "reopen a resolved task")
    .argument("<id>")
    .option(J, JD)
    .action(function (id, o) {
      return run(this, "reopen", [id], o);
    });
  return group;
}
