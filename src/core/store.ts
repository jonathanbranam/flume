import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { checkAssigneeName, endLoan, holdTask, refuseOtherProject } from "./assignee.ts";
import { checkProject } from "./check.ts";
import { retitled, withTitle } from "./headings.ts";
import { isValidId, mintId } from "./ids.ts";
import { rel } from "./layout.ts";
import { listParts } from "./parts.ts";
import { areaError, folderName, slugError, slugFromTitle } from "./slug.ts";
import { recordStart, startOf } from "./steps.ts";
import {
  deleteField,
  fields,
  KINDS,
  newTaskFile,
  parseTaskYaml,
  serializeTaskYaml,
  setField,
  type TaskFile,
} from "./taskfile.ts";
import { checkWorkflowName } from "./workflows.ts";

export type State = "open" | "resolved";

export const TASK_YAML = "task.yaml";
export const BODY_MD = "body.md";
export const COMMENTS_MD = "comments.md";

export interface TaskEntry {
  state: State;
  /** The task folder, relative to the tasks repo root. */
  path: string;
  /** Folder name. */
  stem: string;
  /** The last 4 characters of the stem (empty when the stem is shorter). */
  nameId: string;
  /** task.yaml as stored; undefined when the file is missing. */
  yaml: string | undefined;
  /** body.md as stored; undefined when the file is missing. */
  body: string | undefined;
  /** comments.md as stored; empty when the file is missing. */
  comments: string;
  /** The names of the parts the folder holds: body first, comments last, the rest by name. */
  parts: string[];
}

/**
 * Where a task's folder belongs: tasks/ when it is open, archive/tasks/ when it is resolved, both
 * in projects/<project>/ when it has a project, else in the flume root.
 */
export const taskPlace = (root: string, state: State, project = ""): string =>
  rel(
    root,
    ...(project === "" ? [] : ["projects", project]),
    ...(state === "open" ? ["tasks"] : ["archive", "tasks"]),
  );

const readOr = <T>(file: string, fallback: T): string | T =>
  existsSync(file) ? readFileSync(file, "utf8") : fallback;

/** A task folder by its place alone: nothing in it has been read. */
type TaskFolder = Pick<TaskEntry, "state" | "path" | "stem" | "nameId">;

/**
 * Every task folder in `states`, in their order: those of no project, then those of each folder in
 * projects/, whatever flume.yaml lists and whatever the task folders are named. Missing folders count
 * as empty.
 */
function* taskFolders(root: string, states: readonly State[]): Generator<TaskFolder> {
  const projectsDir = join(root, rel(root, "projects"));
  const projects = existsSync(projectsDir) ? readdirSync(projectsDir).sort() : [];
  const places = states.flatMap((state) =>
    ["", ...projects].map((project) => ({ state, project })),
  );
  for (const { state, project } of places) {
    const base = taskPlace(root, state, project);
    const dir = join(root, base);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).sort()) {
      // The folder may have been renamed since the listing, when another process reads.
      if (!statSync(join(dir, name), { throwIfNoEntry: false })?.isDirectory()) continue;
      const nameId = name.length >= 4 ? name.slice(-4) : "";
      yield { state, path: `${base}/${name}`, stem: name, nameId };
    }
  }
}

/** Every task, open ones first, with all its files read. */
export function listTaskFiles(root: string): TaskEntry[] {
  return [...taskFolders(root, ["open", "resolved"])].map((at) => {
    const folder = join(root, at.path);
    return {
      ...at,
      yaml: readOr(join(folder, TASK_YAML), undefined),
      body: readOr(join(folder, BODY_MD), undefined),
      comments: readOr(join(folder, COMMENTS_MD), "") as string,
      parts: listParts(folder),
    };
  });
}

/**
 * The open tasks with `words` in their task.yaml, which is all that is read of them: the entries have
 * no body, comments or parts. A file that cannot be read, or is gone meanwhile, is passed over.
 */
export function* openTasksWith(root: string, words: string): Generator<TaskEntry> {
  for (const at of taskFolders(root, ["open"])) {
    let yaml: string;
    try {
      yaml = readFileSync(join(root, at.path, TASK_YAML), "utf8");
    } catch {
      continue;
    }
    if (yaml.includes(words)) yield { ...at, yaml, body: undefined, comments: "", parts: [] };
  }
}

/** Find a task by bare ID, file stem, or [[stem]] / [[stem|label]] link text. */
export function resolveRef(entries: TaskEntry[], ref: string): TaskEntry | undefined {
  let r = ref.trim();
  const m = /^\[\[([^\]|]+)(?:\|[^\]]*)?\]\]$/.exec(r);
  if (m) r = (m[1] ?? "").trim();
  r = r.replace(/\.md$/, "");
  if (isValidId(r)) return entries.find((e) => e.nameId === r);
  return entries.find((e) => e.stem === r);
}

export interface NewTask {
  title: string;
  kind: string;
  /** Required unless the parent gives it (an epic's tasks have its area). */
  area?: string;
  /** Defaults to the first words of the title. */
  slug?: string;
  body?: string;
  parent?: string;
  project?: string;
  blockedBy?: string[];
  related?: string[];
  /** Hold the task from the start (an agent name or human); the actor check is as for assign. */
  assignee?: string;
  /** The workflow chosen for the task, whatever flume.yaml chooses. */
  workflow?: string;
  /** The agent running the command, when it is one. */
  actor?: string;
  /** Defaults to the current time. */
  now?: Date;
}

const DEFAULT_BODY = "## The ask\n\n";

/** Change body.md's H1 with the title, when the H1 is the old title; else leave the body. */
export function retitleBody(root: string, e: TaskEntry, old: unknown, title: string): void {
  if (e.body === undefined || typeof old !== "string") return;
  const next = retitled(e.body, old, title);
  if (next !== undefined && next !== e.body) writeFileSync(join(root, e.path, BODY_MD), next);
}

/** What to say when a new task has no area: the command to run, and the areas in use. */
function noArea(entries: TaskEntry[], title: string, project: string): Error {
  const used = new Set<string>();
  for (const e of entries) {
    const r = e.yaml === undefined ? undefined : parseTaskYaml(e.yaml);
    const f = r?.ok ? fields(r.file) : {};
    if (String(f.project ?? "") === project && areaError(f.area) === undefined)
      used.add(f.area as string);
  }
  const quoted = `'${title.trim().replace(/\s+/g, " ").replaceAll("'", "'\\''")}'`;
  return new Error(
    `a task needs an area or a parent epic. Add --area, as in: flume task new ${quoted} --area AREA\n${
      used.size > 0
        ? `areas in use: ${[...used].sort().join(", ")}`
        : "no areas are in use yet: choose one lowercase word of at most 10 letters and digits"
    }`,
  );
}

/** Create a task folder in open. Throws, writing nothing, when a value is refused. */
export function createTask(root: string, t: NewTask): TaskEntry {
  if (!(KINDS as readonly string[]).includes(t.kind)) {
    throw new Error(`unknown kind '${t.kind}': allowed kinds are ${KINDS.join(", ")}`);
  }
  const entries = listTaskFiles(root);
  if (t.parent !== undefined) {
    const p = resolveRef(entries, t.parent);
    const kind = p ? fields(parseOrThrow(p)).kind : undefined;
    if (!p) throw new Error(`parent ${t.parent} names no task`);
    if (kind !== "epic") throw new Error(`parent ${t.parent} is not an epic`);
    if (t.kind === "epic") throw new Error("an epic has no parent");
  }
  const epic = t.parent === undefined ? undefined : epicNames(entries, t.parent);
  if (t.area === undefined && !epic) throw noArea(entries, t.title, t.project ?? "");
  const area = t.area ?? (epic?.area as string);
  const slug = t.slug ?? slugFromTitle(t.title, t.kind);
  const wrong = areaError(area) ?? slugError(slug, t.kind);
  if (wrong !== undefined) throw new Error(wrong);
  if (epic && area !== epic.area) throw otherArea(epic, area);
  if (t.assignee !== undefined) {
    checkAssigneeName(t.assignee);
    if (t.actor !== undefined && t.assignee === t.actor)
      refuseOtherProject(t.project ?? "", "the new task", t.actor);
  }
  if (t.workflow !== undefined) {
    if (t.kind === "epic") throw new Error("an epic has no workflow: leave out --workflow");
    checkWorkflowName(root, t.project ?? "", t.workflow);
  }
  const id = mintId(new Set(entries.map((e) => e.nameId)));
  const file = newTaskFile();
  setField(file, "id", id);
  setField(file, "title", t.title);
  setField(file, "kind", t.kind);
  setField(file, "area", area);
  setField(file, "slug", slug);
  setField(file, "created", (t.now ?? new Date()).toISOString().slice(0, 10));
  if (t.project) setField(file, "project", t.project);
  if (t.assignee !== undefined) {
    holdTask(file, t.assignee);
    const start = startOf(root, {
      id,
      project: t.project ?? "",
      kind: t.kind,
      chosen: t.workflow ?? "",
    });
    if (start) recordStart(file, start);
  } else if (t.workflow !== undefined) setField(file, "chosen_workflow", t.workflow);
  if (t.parent !== undefined) setField(file, "parent", bare(entries, t.parent));
  if (t.blockedBy?.length)
    setField(
      file,
      "blocked_by",
      t.blockedBy.map((r) => bare(entries, r)),
    );
  if (t.related?.length)
    setField(
      file,
      "related",
      t.related.map((r) => bare(entries, r)),
    );
  const name = folderName({ id, kind: t.kind, area, slug }, epic?.slug);
  const folder = join(root, taskPlace(root, "open", t.project), name);
  const linked = Boolean(t.blockedBy?.length || t.related?.length);
  const before = linked
    ? new Set(checkProject(root, { headings: false }).map((p) => `${p.path}: ${p.message}`))
    : null;
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, TASK_YAML), serializeTaskYaml(file));
  writeFileSync(join(folder, BODY_MD), withTitle(t.title, t.body?.trim() ? t.body : DEFAULT_BODY));
  if (before) {
    const added = checkProject(root, { headings: false }).filter(
      (p) => !before.has(`${p.path}: ${p.message}`),
    );
    if (added.length > 0) {
      rmSync(folder, { recursive: true, force: true });
      throw new Error(added[0]?.message ?? "the change breaks a rule");
    }
  }
  return listTaskFiles(root).find((e) => e.nameId === id) as TaskEntry;
}

export interface EpicNames {
  id: string;
  area: string;
  slug: string;
}

/** The epic's area and slug, for the names of its tasks; throws when it has none yet. */
function epicNames(entries: TaskEntry[], ref: string): EpicNames {
  const e = resolveRef(entries, ref) as TaskEntry;
  const { area, slug } = fields(parseOrThrow(e));
  if (areaError(area) !== undefined || slugError(slug, "epic") !== undefined)
    throw new Error(
      `epic ${e.nameId} has no area or slug yet. Set its area first: flume task update ${e.nameId} area AREA`,
    );
  return { id: e.nameId, area: area as string, slug: slug as string };
}

export const otherArea = (epic: { id: string; area: string }, area: unknown): Error =>
  new Error(
    `a task in an epic has the epic's area: epic ${epic.id} has ${epic.area}, so it cannot be '${area}'`,
  );

function bare(entries: TaskEntry[], ref: string): string {
  return resolveRef(entries, ref)?.nameId ?? ref;
}

/** The parsed task.yaml of an entry; throws when it is missing or unreadable. */
export function parseOrThrow(e: TaskEntry): TaskFile {
  if (e.yaml === undefined) throw new Error(`${e.path}: ${TASK_YAML} missing`);
  const r = parseTaskYaml(e.yaml);
  if (!r.ok) throw new Error(`${e.path}: ${r.error}`);
  return r.file;
}

function mustFind(root: string, ref: string): TaskEntry {
  const e = resolveRef(listTaskFiles(root), ref);
  if (!e) throw new Error(`no task '${ref}'`);
  return e;
}

/** Change the title (and the body's H1 when it is the old title); the folder name stays. */
export function retitleTask(root: string, ref: string, title: string): TaskEntry {
  const e = mustFind(root, ref);
  const file = parseOrThrow(e);
  const old = fields(file).title;
  setField(file, "title", title);
  writeFileSync(join(root, e.path, TASK_YAML), serializeTaskYaml(file));
  retitleBody(root, e, old, title);
  return mustFind(root, ref);
}

export const RESOLUTIONS = ["done", "dropped"] as const;
export type Resolution = (typeof RESOLUTIONS)[number];

/** The IDs of the open tasks whose parent is `id`. */
export function openChildren(root: string, id: string): string[] {
  return listTaskFiles(root)
    .filter((e) => e.state === "open" && e.yaml !== undefined)
    .filter((e) => {
      const r = parseTaskYaml(e.yaml as string);
      return r.ok && fields(r.file).parent === id;
    })
    .map((e) => e.nameId);
}

/** The `blocked_by` entries of a task, each as a bare ID where it names a task. */
function blockers(entries: TaskEntry[], e: TaskEntry): string[] {
  const r = e.yaml === undefined ? undefined : parseTaskYaml(e.yaml);
  const v = r?.ok ? fields(r.file).blocked_by : undefined;
  return Array.isArray(v) ? v.map((x) => resolveRef(entries, String(x))?.nameId ?? String(x)) : [];
}

/** The open tasks that list `id` in blocked_by. */
export function openDependents(entries: TaskEntry[], id: string): TaskEntry[] {
  return entries.filter((e) => e.state === "open" && blockers(entries, e).includes(id));
}

/** Those of `refs` (blocked_by entries) that name a resolved task, as written. */
export function resolvedAmong(entries: TaskEntry[], refs: string[]): string[] {
  return refs.filter((r) => resolveRef(entries, r)?.state === "resolved");
}

/** Move to resolved, set `resolution` and stamp `resolved` (task.yaml only; other files are untouched). */
export function resolveTask(
  root: string,
  ref: string,
  now: Date = new Date(),
  resolution: Resolution = "done",
): TaskEntry {
  const e = mustFind(root, ref);
  if (e.state === "resolved") throw new Error(`task '${ref}' is already resolved`);
  const file = parseOrThrow(e);
  setField(file, "resolution", resolution);
  setField(file, "resolved", `${now.toISOString().slice(0, 19)}Z`);
  endLoan(file);
  return move(root, e, file, "resolved");
}

/** Move back to open and remove `resolved` and `resolution`. */
export function reopenTask(root: string, ref: string): TaskEntry {
  const e = mustFind(root, ref);
  if (e.state === "open") throw new Error(`task '${ref}' is already open`);
  const file = parseOrThrow(e);
  deleteField(file, "resolution");
  deleteField(file, "resolved");
  return move(root, e, file, "open");
}

/**
 * Write task.yaml, then move the whole folder, so any other file in it travels along. The place is
 * the other one beside where the folder is, which need not be where its project says.
 */
function move(root: string, e: TaskEntry, file: TaskFile, to: State): TaskEntry {
  const from = dirname(e.path);
  const place =
    to === "open"
      ? from.replace(/archive\/tasks$/, "tasks")
      : from.replace(/tasks$/, "archive/tasks");
  mkdirSync(join(root, place), { recursive: true });
  writeFileSync(join(root, e.path, TASK_YAML), serializeTaskYaml(file));
  renameSync(join(root, e.path), join(root, place, e.stem));
  return mustFind(root, e.stem);
}
