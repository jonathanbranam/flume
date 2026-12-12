import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  askedForOf,
  checkAskedFor,
  checkAssigneeName,
  holdTask,
  ownerOf,
  refuseOtherProject,
} from "./assignee.ts";
import { checkProject } from "./check.ts";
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

/** Fields `updateTask` may set. A null clears parent, blocked_by or related. */
export interface TaskPatch {
  title?: string;
  kind?: string;
  parent?: string | null;
  blocked_by?: string[] | null;
  related?: string[] | null;
}

export const PATCH_FIELDS = ["title", "kind", "parent", "blocked_by", "related"] as const;

function load(root: string, ref: string): TaskEntry {
  const e = resolveRef(listTaskFiles(root), ref);
  if (!e) throw new Error(`no task '${ref}'`);
  return e;
}

/**
 * Apply every field or none. The file is rewritten, the project is checked, and when the change
 * adds a problem the original text is put back and the change is refused.
 */
export function updateTask(root: string, ref: string, patch: TaskPatch): TaskEntry {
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
    setField(file, "kind", patch.kind);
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
  const before = new Set(
    checkProject(root, { headings: false }).map((p) => `${p.path}: ${p.message}`),
  );
  const yamlPath = join(root, e.path, TASK_YAML);
  writeFileSync(yamlPath, serializeTaskYaml(file));
  const added = checkProject(root, { headings: false }).filter(
    (p) => !before.has(`${p.path}: ${p.message}`),
  );
  if (added.length > 0) {
    writeFileSync(yamlPath, e.yaml ?? "");
    throw new Error(added[0]?.message ?? "the change breaks a rule");
  }
  if (patch.title !== undefined) retitleBody(root, e, oldTitle, patch.title);
  return load(root, e.stem);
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
  writeFileSync(join(root, e.path, TASK_YAML), serializeTaskYaml(file));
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
): { entry: TaskEntry; changed: boolean } {
  checkAssigneeName(assignee);
  const e = load(root, ref);
  if (actor !== undefined && assignee === actor)
    refuseOtherProject(projectOf(e), `task ${e.nameId}`, actor);
  const holder = assigneeOf(e);
  const lent = askedForName(e) !== "";
  if (actor !== undefined && lent && !force) {
    const owner = ownerName(e);
    throw new Error(
      `task ${e.nameId} is lent${owner === "" ? "" : ` by ${owner}`} to ${holder} for ${askedForName(e)}; the one who has it gives it back with flume task return ${e.nameId} "<result>"; --force takes it from its owner`,
    );
  }
  if (!lent && holder === assignee) return { entry: e, changed: false };
  if (actor !== undefined && holder !== "" && holder !== actor && !force)
    throw new Error(`task ${e.nameId} is held by ${holder}; use --force to take it over`);
  return { entry: e, changed: true };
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
): { entry: TaskEntry; changed: boolean } {
  const p = planAssign(root, ref, assignee, actor, force);
  if (!p.changed) return p;
  const entry = editYaml(root, ref, (file) => holdTask(file, assignee));
  return { entry, changed: true };
}

/**
 * Lend the task (fl-jde4): the assignee becomes `to`, the owner stays, asked_for is set. Every
 * check runs before anything is written. An agent may lend only a task it owns that is not lent,
 * or a task with no owner; it cannot ask the owner or itself. The human is never refused.
 */
export function askTask(
  root: string,
  ref: string,
  to: string,
  askedFor: string,
  actor: string | undefined,
): { entry: TaskEntry; from: string; askedFor: string } {
  checkAssigneeName(to);
  const what = checkAskedFor(askedFor);
  const e = load(root, ref);
  const owner = ownerName(e);
  const from = assigneeOf(e);
  if (actor !== undefined) {
    if (askedForName(e) !== "")
      throw new Error(
        `task ${e.nameId} is lent to ${from}: whoever has a lent task cannot lend it on. Give it back with flume task return ${e.nameId} "<result>" and its owner asks the next one`,
      );
    if (owner !== "" && owner !== actor)
      throw new Error(`task ${e.nameId} is owned by ${owner}: only its owner can lend it`);
    if (to === actor) throw new Error(`you cannot ask yourself: use flume task claim ${e.nameId}`);
  }
  const entry = editYaml(root, ref, (file) => {
    if (owner !== "") setField(file, "owner", owner);
    setField(file, "assignee", to);
    setField(file, "asked_for", what);
  });
  return { entry, from, askedFor: what };
}

/**
 * Give a lent task back to its owner (the assignee is removed when it has none) and clear
 * asked_for. An agent may return only a task lent to it. The result text is a comment, added by
 * the caller in the same change.
 */
export function returnTask(
  root: string,
  ref: string,
  result: unknown,
  actor: string | undefined,
): { entry: TaskEntry; from: string; to: string } {
  if (typeof result !== "string" || result.trim() === "")
    throw new Error("the result must not be empty: say what you are giving back");
  const e = load(root, ref);
  const from = assigneeOf(e);
  if (askedForName(e) === "")
    throw new Error(`task ${e.nameId} is not lent: there is nothing to return`);
  if (actor !== undefined && from !== actor)
    throw new Error(`task ${e.nameId} is lent to ${from}: only ${from} can return it`);
  const owner = ownerName(e);
  const entry = editYaml(root, ref, (file) => {
    if (owner !== "") setField(file, "assignee", owner);
    else deleteField(file, "assignee");
    deleteField(file, "asked_for");
  });
  return { entry, from, to: owner };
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
  writeFileSync(join(root, e.path, COMMENTS_MD), next);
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
    state: e.state,
    project: typeof f.project === "string" ? f.project : null,
    created: String(f.created ?? ""),
    resolved: typeof f.resolved === "string" ? f.resolved : null,
    resolution: typeof f.resolution === "string" ? f.resolution : null,
    assignee: typeof f.assignee === "string" ? f.assignee : "",
    owner: ownerOf(f),
    asked_for: askedForOf(f),
    agent: typeof f.agent === "string" ? f.agent : "",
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
