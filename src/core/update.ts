import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  askedForOf,
  checkAskedFor,
  checkAssigneeName,
  clearLoan,
  endLoan,
  holdTask,
  ownerOf,
  refuseOtherProject,
} from "./assignee.ts";
import { writeFile } from "./change.ts";
import { checkProject } from "./check.ts";
import { headings } from "./headings.ts";
import { validProjectName } from "./projects.ts";
import { type MayRewrite, type Renamed, settle } from "./rename.ts";
import {
  ANSWERS,
  type Answer,
  aboutText,
  fileHash,
  findHeading,
  isAnswer,
  lentText,
  requestOf,
  type TaskRequest,
} from "./requests.ts";
import { areaError, slugError } from "./slug.ts";
import { chosenOf, hasStarted, recordStart, type Start, startOf } from "./steps.ts";
import {
  COMMENTS_MD,
  listTaskFiles,
  parseOrThrow,
  resolveRef,
  retitleBody,
  TASK_YAML,
  type TaskEntry,
} from "./store.ts";
import { deleteField, fields, KINDS, serializeTaskYaml, setField } from "./taskfile.ts";

/** Fields `updateTask` may set. A null clears project, parent, blocked_by or related. */
export interface TaskPatch {
  title?: string;
  kind?: string;
  area?: string;
  slug?: string;
  project?: string | null;
  parent?: string | null;
  blocked_by?: string[] | null;
  related?: string[] | null;
}

export const PATCH_FIELDS = [
  ...["title", "kind", "area", "slug", "project"],
  ...["parent", "blocked_by", "related"],
] as readonly (keyof TaskPatch)[];
/** The fields that a folder's name and place are made of. */
const NAME_FIELDS = ["kind", "area", "slug", "project", "parent"] as const;

export interface Update {
  entry: TaskEntry;
  /** Every path that changed, for the commit. */
  paths: string[];
  /** The folders that have a new name. */
  renamed: Renamed[];
}

function load(root: string, ref: string): TaskEntry {
  const e = resolveRef(listTaskFiles(root), ref);
  if (!e) throw new Error(`no task '${ref}'`);
  return e;
}

/**
 * Apply every field or none. The file is rewritten, the project is checked, and the original text
 * is put back; when the change adds a problem it is refused. Then, when the patch has a field the
 * folder's name is made of (also with the value it has), the folder gets the name and place of its
 * fields, and an epic's tasks theirs (rename.ts).
 */
export function updateTask(
  root: string,
  ref: string,
  patch: TaskPatch,
  mayRewrite: MayRewrite = (files) => files,
): Update {
  const e = load(root, ref);
  const entries = listTaskFiles(root);
  const bare = (r: string) => resolveRef(entries, r)?.nameId ?? r;
  const file = parseOrThrow(e);
  const oldTitle = fields(file).title;
  if (patch.title !== undefined) {
    if (typeof patch.title !== "string" || patch.title.trim() === "")
      throw new Error("title must be a non-empty string");
    setField(file, "title", patch.title);
  }
  if (patch.kind !== undefined) {
    if (!(KINDS as readonly string[]).includes(patch.kind))
      throw new Error(`unknown kind '${patch.kind}': allowed kinds are ${KINDS.join(", ")}`);
    const now = fields(file);
    if (patch.kind === "epic" && now.kind !== "epic" && hasStarted(now))
      throw new Error(
        `task ${e.nameId} has started on workflow ${now.workflow}, so it cannot become an epic: an epic has no workflow. Make a new epic instead: flume task new "TITLE" -k epic --area AREA. If this task is no longer needed: flume task close ${e.nameId} --dropped "REASON"`,
      );
    setField(file, "kind", patch.kind);
  }
  if (patch.area !== undefined) {
    const wrong = areaError(patch.area);
    if (wrong !== undefined) throw new Error(wrong);
    setField(file, "area", patch.area);
  }
  if (patch.slug !== undefined) {
    const wrong = slugError(patch.slug, fields(file).kind);
    if (wrong !== undefined) throw new Error(wrong);
    setField(file, "slug", patch.slug);
  }
  if (patch.project === null || patch.project === "") deleteField(file, "project");
  else if (patch.project !== undefined) {
    if (typeof patch.project !== "string" || !validProjectName(patch.project))
      throw new Error("project must be a plain name");
    setField(file, "project", patch.project);
  }
  for (const k of ["parent", "blocked_by", "related"] as const) {
    const v = patch[k];
    if (v === undefined) continue;
    if (v === null || (Array.isArray(v) && v.length === 0 && k !== "parent")) {
      deleteField(file, k);
    } else if (k === "parent") {
      if (typeof v !== "string") throw new Error("parent must be a task ID or null");
      setField(file, k, bare(v));
    } else {
      if (!Array.isArray(v) || v.some((x) => typeof x !== "string"))
        throw new Error(`${k} must be a list of task IDs or null`);
      setField(file, k, v.map(bare));
    }
  }
  // The name problems are left out: the paths would change, and the rename below corrects them.
  const problems = () =>
    checkProject(root, { headings: false, names: false }).map((p) => ({
      ...p,
      key: `${p.path}: ${p.message}`,
    }));
  const before = new Set(problems().map((p) => p.key));
  const yamlPath = join(root, e.path, TASK_YAML);
  writeFile(yamlPath, serializeTaskYaml(file));
  const added = problems().filter((p) => !before.has(p.key));
  writeFile(yamlPath, e.yaml ?? "");
  if (added.length > 0) throw new Error(added[0]?.message ?? "the change breaks a rule");

  const named = NAME_FIELDS.some((k) => patch[k] !== undefined)
    ? settle(root, entries, e, file, patch.area, mayRewrite)
    : undefined;
  if (!named && (patch.slug !== undefined || patch.project !== undefined))
    if (areaError(fields(file).area) !== undefined)
      throw new Error(
        `task ${e.nameId} has no area yet. Set it first: flume task update ${e.nameId} area AREA`,
      );
  if (named) named.apply();
  else writeFile(yamlPath, serializeTaskYaml(file));
  const reload = () =>
    listTaskFiles(root).find((x) => x.path === (named?.path ?? e.path)) as TaskEntry;
  if (patch.title !== undefined) retitleBody(root, reload(), oldTitle, patch.title);
  return {
    entry: reload(),
    paths: named?.paths ?? [e.path],
    renamed: named?.renamed ?? [],
  };
}

/** Write task.yaml after `edit` changed the parsed file; returns the reloaded entry. */
function editYaml(
  root: string,
  ref: string,
  edit: (file: ReturnType<typeof parseOrThrow>) => void,
) {
  const e = load(root, ref);
  const file = parseOrThrow(e);
  edit(file);
  writeFile(join(root, e.path, TASK_YAML), serializeTaskYaml(file));
  return load(root, e.stem);
}

/** Remove the blocker `id` from the task's blocked_by; the field goes when nothing is left. */
export function unblockTask(root: string, ref: string, id: string): TaskEntry {
  const entries = listTaskFiles(root);
  return editYaml(root, ref, (file) => {
    const left = (fields(file).blocked_by as unknown[])
      .map(String)
      .filter((r) => (resolveRef(entries, r)?.nameId ?? r) !== id);
    if (left.length > 0) setField(file, "blocked_by", left);
    else deleteField(file, "blocked_by");
  });
}

/** Who holds the task now: an agent name, "human", or "" when nobody. */
export function assigneeOf(e: TaskEntry): string {
  const a = fields(parseOrThrow(e)).assignee;
  return typeof a === "string" ? a : "";
}

/** The task's project, or "" when it has none. */
function projectOf(e: TaskEntry): string {
  const f = fields(parseOrThrow(e));
  return typeof f.project === "string" ? f.project : "";
}

/** Who owns the task (see ownerOf): "" when nobody. */
export function ownerName(e: TaskEntry): string {
  return ownerOf(fields(parseOrThrow(e)));
}

/** What the assignee is asked for: "" when the task is not lent. */
export function askedForName(e: TaskEntry): string {
  return askedForOf(fields(parseOrThrow(e)));
}

/** How an agent that the human has answered returns a task lent to them, as the refusals say it. */
const returnForHuman = (root: string, e: TaskEntry): string => {
  const approval = requestOf(root, e, "")?.approval === true;
  const command = `flume task return ${e.nameId} ${approval ? "--answer ANSWER " : ""}--consent "TEXT"`;
  return `Once they have answered you, return it for them with their words: ${command}${approval ? `, where ANSWER is ${anyAnswer()}` : ""}`;
};
const anyAnswer = () =>
  Object.keys(ANSWERS)
    .join(", ")
    .replace(/, (?=[^,]*$)/, " or ");

/**
 * The checks of assignTask, with no write: throws when the assignment is refused, else says
 * whether it would change anything. `actor` is the agent running the command, or undefined for
 * the human. An agent taking a task that someone else holds, or any agent on a lent task (also the
 * one who has it), needs `force`; an agent handing on a task it holds itself does not, and
 * assigning to the current holder of a task that is not lent changes nothing.
 */
export function planAssign(
  root: string,
  ref: string,
  assignee: string,
  actor: string | undefined,
  force: boolean,
): { entry: TaskEntry; changed: boolean; start?: Start } {
  checkAssigneeName(assignee);
  const e = load(root, ref);
  if (actor !== undefined && assignee === actor)
    refuseOtherProject(projectOf(e), `task ${e.nameId}`, actor);
  const holder = assigneeOf(e);
  const lent = askedForName(e) !== "";
  if (actor !== undefined && lent && !force) {
    const owner = ownerName(e);
    const by = owner === "" ? "" : ` by ${owner}`;
    if (holder === "human")
      throw new Error(
        `task ${e.nameId} is lent${by} to the human for ${askedForName(e)}. ${returnForHuman(root, e)}; --force takes it from its owner`,
      );
    throw new Error(
      `task ${e.nameId} is lent${by} to ${holder} for ${askedForName(e)}; the one who has it gives it back with flume task return ${e.nameId} "<result>"; --force takes it from its owner`,
    );
  }
  // A task with no workflow recorded gets one when it is claimed or assigned, also by its holder.
  const f = fields(parseOrThrow(e));
  const start =
    e.state === "open" && !hasStarted(f)
      ? startOf(root, {
          id: e.nameId,
          project: projectOf(e),
          kind: String(f.kind),
          chosen: chosenOf(f),
        })
      : undefined;
  if (!lent && holder === assignee) return { entry: e, changed: false, start };
  if (actor !== undefined && holder !== "" && holder !== actor && !force)
    throw new Error(`task ${e.nameId} is held by ${holder}; use --force to take it over`);
  return { entry: e, changed: true, start };
}

/**
 * Set owner and assignee (and agent, when the assignee is an agent) and clear asked_for; the
 * rules are planAssign's.
 */
export function assignTask(
  root: string,
  ref: string,
  assignee: string,
  actor: string | undefined,
  force: boolean,
): { entry: TaskEntry; changed: boolean; start?: Start } {
  const p = planAssign(root, ref, assignee, actor, force);
  if (!p.changed && !p.start) return p;
  const entry = editYaml(root, ref, (file) => {
    if (p.changed) holdTask(file, assignee);
    if (p.start) recordStart(file, p.start);
  });
  return { ...p, entry };
}

/** What an ask may say beside what is asked for: the question, and what to look at. */
export interface About {
  question?: string;
  document?: string;
  headings?: string[];
  standalone?: boolean;
}

/** The headings as they stand in the document: refuses a document or a heading that is not there. */
function checkAbout(root: string, e: TaskEntry, document: string, wanted: string[]): string[] {
  if (document === "comments")
    throw new Error(
      "comments cannot be the document of a request, as every new comment changes them: put what matters in the question",
    );
  if (!e.parts.includes(document))
    throw new Error(
      `task ${e.nameId} has no document '${document}'; it has: ${e.parts.filter((p) => p !== "comments").join(", ")}`,
    );
  const text = readFileSync(join(root, e.path, `${document}.md`), "utf8");
  const found = wanted.map((words) => {
    const r = findHeading(text, words);
    if ("heading" in r) return r.heading;
    if (r.problem === "several")
      throw new Error(
        `the heading '${words}' stands in ${document} more than once: name the one above it`,
      );
    const all = headings(text)
      .filter((h) => h.words !== "")
      .map((h) => `\n  ${h.words}`);
    throw new Error(
      `${document} has no heading '${words}'; ${all.length > 0 ? `its headings are:${all.join("")}` : "it has no headings: leave --heading out"}`,
    );
  });
  return [...new Set(found)];
}

/**
 * Lend the task (fl-jde4): the assignee becomes `to`, the owner stays, asked_for and the request
 * are set. Every check runs before anything is written. An agent may lend only a task it owns that
 * is not lent, or a task with no owner; it cannot ask the owner or itself; and when it asks the
 * human it gives a question, and a document or that the question stands by itself. The human is
 * never refused for these. `comment` is the text of the comment, added by the caller in the same change.
 */
export function askTask(
  root: string,
  ref: string,
  to: string,
  askedFor: string,
  actor: string | undefined,
  about: About = {},
): {
  entry: TaskEntry;
  from: string;
  askedFor: string;
  document: string;
  headings: string[];
  comment: string;
} {
  checkAssigneeName(to);
  const what = checkAskedFor(askedFor);
  const e = load(root, ref);
  const owner = ownerName(e);
  const from = assigneeOf(e);
  if (actor !== undefined) {
    if (askedForName(e) !== "" && from === "human")
      throw new Error(
        `task ${e.nameId} is lent to the human for ${askedForName(e)}: a lent task cannot be lent on. ${returnForHuman(root, e)}; then its owner asks the next one`,
      );
    if (askedForName(e) !== "")
      throw new Error(
        `task ${e.nameId} is lent to ${from}: whoever has a lent task cannot lend it on. Give it back with flume task return ${e.nameId} "<result>" and its owner asks the next one`,
      );
    if (owner !== "" && owner !== actor)
      throw new Error(`task ${e.nameId} is owned by ${owner}: only its owner can lend it`);
    if (to === actor) throw new Error(`you cannot ask yourself: use flume task claim ${e.nameId}`);
  }
  const { document = "", standalone = false } = about;
  const question = (about.question ?? "").trim() === "" ? "" : (about.question as string);
  if (document !== "" && standalone) throw new Error("give a document or standalone, not both");
  if (document === "" && (about.headings ?? []).length > 0)
    throw new Error("a heading needs the document it is in");
  if (actor !== undefined && to === "human") {
    const ask = `flume task ask ${e.nameId} human --for "${what}"`;
    if (document === "" && !standalone)
      throw new Error(
        `a request to the human names what to look at: ${ask} --document NAME --heading "TEXT" "QUESTION"; or, when the question stands by itself, --standalone in place of both`,
      );
    if (question === "")
      throw new Error(
        `a request to the human needs a question: ${ask} ${standalone ? "--standalone" : `--document ${document}`} "QUESTION"`,
      );
  }
  const wanted = document === "" ? [] : checkAbout(root, e, document, about.headings ?? []);
  const entry = editYaml(root, ref, (file) => {
    clearLoan(file); // the human may lend a lent task again
    if (owner !== "") setField(file, "owner", owner);
    setField(file, "assignee", to);
    setField(file, "asked_for", what);
    setField(file, "asked_by", actor ?? "human");
    setField(file, "asked_at", `${new Date().toISOString().slice(0, 19)}Z`);
    if (question !== "") setField(file, "asked_question", question);
    if (document === "") return;
    setField(file, "asked_document", document);
    if (wanted.length > 0) setField(file, "asked_headings", wanted);
    setField(file, "asked_sha256", fileHash(join(root, e.path, `${document}.md`)));
  });
  const line = `Asked ${to} for ${what}${aboutText(document, wanted)}.`;
  const comment = [document === "" ? "" : line, question].filter((x) => x !== "").join("\n\n");
  return { entry, from, askedFor: what, document, headings: wanted, comment };
}

/** What is given back: a result, or the human's words as the consent; and the answer where approval was asked. */
export interface Given {
  result?: string;
  consent?: string;
  answer?: string;
  /** The human gives it in the web UI; `shownNew`: after they saw the document as it is now. */
  via?: "ui";
  shownNew?: boolean;
}

/** Refuses an answer that is missing or that the request does not ask for. */
function checkAnswer(
  id: string,
  request: TaskRequest,
  toHuman: boolean,
  { answer, consent }: Given,
  actor: string | undefined,
): Answer | undefined {
  if (answer !== undefined && !isAnswer(answer))
    throw new Error(`unknown answer '${answer}': it is ${anyAnswer()}`);
  if (toHuman && request.approval) {
    if (answer !== undefined) return answer;
    const words = actor !== undefined || consent !== undefined ? ' --consent "TEXT"' : ' "RESULT"';
    const form = (a: Answer, what: string) =>
      `\n  flume task return ${id} --answer ${a}${words}   ${what}`;
    throw new Error(
      `task ${id} asks the human for approval (${request.asked_for}), so say which answer it is:${form("approved", "approved as it stands")}${form("approved-with-comments", "approved; the comments are taken into account without asking again")}${form("comments", "not approved: comments only, and then it is asked again")}`,
    );
  }
  if (answer !== undefined)
    throw new Error(
      toHuman
        ? `task ${id} asks the human for ${request.asked_for}, which is no approval: leave out --answer`
        : `--answer is only for a request to the human that asks for approval; task ${id} is lent to an agent: leave it out`,
    );
  return undefined;
}

/**
 * Give a lent task back to its owner (the assignee is removed when it has none) and clear
 * asked_for. The one it is lent to gives a result, and so may the human always; for a task lent to
 * the human any agent may give their words as the consent instead. Where approval was asked of the
 * human the answer says which it is, and only then may they leave out a result, with "approved".
 * Every check runs before anything is written. `comment` is the text of the comment, added by the
 * caller in the same change.
 */
export function returnTask(
  root: string,
  ref: string,
  given: Given,
  actor: string | undefined,
): {
  entry: TaskEntry;
  from: string;
  to: string;
  comment: string;
  answer?: Answer;
  document: string;
  headings: string[];
} {
  const e = load(root, ref);
  const id = e.nameId;
  const from = assigneeOf(e);
  const request = requestOf(root, e, "");
  if (request === null) throw new Error(`task ${id} is not lent: there is nothing to return`);
  const consent = given.consent !== undefined;
  const text = (given.consent ?? given.result ?? "").trimEnd();
  if (from === "human") {
    if (actor !== undefined && (!consent || text === ""))
      throw new Error(
        `task ${id} is lent to the human for ${request.asked_for}. ${returnForHuman(root, e)}`,
      );
  } else if (consent) {
    const only = "--consent is only for a task lent to the human";
    throw new Error(
      actor === undefined
        ? `task ${id} is lent to ${from}: give a RESULT instead, as in flume task return ${id} "RESULT"; ${only}`
        : `task ${id} is lent to ${from}: only ${from} can return it, and ${only}`,
    );
  } else if (actor !== undefined && from !== actor)
    throw new Error(`task ${id} is lent to ${from}: only ${from} can return it`);
  const answer = checkAnswer(id, request, from === "human", given, actor);
  if (text === "" && !(answer === "approved" && !consent))
    throw new Error(
      consent
        ? "the text of --consent must not be empty: give the human's words"
        : "the result must not be empty: say what you are giving back",
    );
  const owner = ownerName(e);
  const { document, headings: wanted } = request;
  const ui = given.via === "ui";
  const lent = lentText(root, e, given.shownNew);
  const entry = editYaml(root, ref, endLoan);
  const words = answer === undefined ? "" : ANSWERS[answer];
  const first = words === "" ? "" : `${words.charAt(0).toUpperCase()}${words.slice(1)}. `;
  const how = ui ? ", by the human in the web UI" : consent ? ", with the human's consent" : "";
  const line = `${first}Returned${owner === "" ? "" : ` to ${owner}`}${how}. ${lent}`;
  const full = consent || ui || answer !== undefined || document !== "";
  const comment = full ? [line, text].filter((x) => x !== "").join("\n\n") : text;
  return { entry, from, to: owner, comment, answer, document, headings: wanted };
}

/** Local time with its UTC offset, minutes precision: 2026-11-17 14:05 -05:00. */
export function commentTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  const off = -d.getTimezoneOffset();
  const a = Math.abs(off);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())} ${off < 0 ? "-" : "+"}${p(Math.floor(a / 60))}:${p(a % 60)}`;
}

/** Append a comment to comments.md (created with its H1 when missing), after one blank line. */
export function addComment(
  root: string,
  ref: string,
  text: string,
  author: string,
  now: Date = new Date(),
): TaskEntry {
  if (typeof text !== "string" || text.trim() === "") throw new Error("text must not be empty");
  const e = load(root, ref);
  const old = e.comments.trimEnd();
  const next = `${old === "" ? "# Comments" : old}\n\n## ${commentTime(now)}, ${author}\n\n${text.trimEnd()}\n`;
  writeFile(join(root, e.path, COMMENTS_MD), next);
  return load(root, e.stem);
}

/** The task object the API returns (body and comments included). */
export function taskObject(e: TaskEntry) {
  const f = fields(parseOrThrow(e));
  const list = (k: string) => (Array.isArray(f[k]) ? (f[k] as unknown[]).map(String) : []);
  return {
    id: String(f.id ?? e.nameId),
    title: String(f.title ?? ""),
    kind: String(f.kind ?? ""),
    area: typeof f.area === "string" ? f.area : "",
    slug: typeof f.slug === "string" ? f.slug : "",
    state: e.state,
    project: typeof f.project === "string" ? f.project : null,
    created: String(f.created ?? ""),
    resolved: typeof f.resolved === "string" ? f.resolved : null,
    resolution: typeof f.resolution === "string" ? f.resolution : null,
    assignee: typeof f.assignee === "string" ? f.assignee : "",
    owner: ownerOf(f),
    asked_for: askedForOf(f),
    agent: typeof f.agent === "string" ? f.agent : "",
    workflow: typeof f.workflow === "string" ? f.workflow : "",
    step: typeof f.step === "string" ? f.step : "",
    complete: list("complete"),
    parent: typeof f.parent === "string" ? f.parent : null,
    blocked_by: list("blocked_by"),
    related: list("related"),
    name: e.stem,
    path: e.path,
    parts: e.parts,
    body: e.body ?? "",
    comments: e.comments,
    fields: e.yaml ?? "",
  };
}
