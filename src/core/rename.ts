// Where a task's folder belongs and what it is called, and renaming it with the links to it
// (fl-rpz9). The name is computed from the fields and never read back, except the ID.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix } from "node:path";
import { isValidId } from "./ids.ts";
import { rel } from "./layout.ts";
import { validProjectName } from "./projects.ts";
import { areaError, folderName, slugError, slugFromTitle } from "./slug.ts";
import { otherArea, TASK_YAML, type TaskEntry, taskPlace } from "./store.ts";
import { fields, parseTaskYaml, serializeTaskYaml, setField, type TaskFile } from "./taskfile.ts";

export interface Row {
  entry: TaskEntry;
  f: Record<string, unknown>;
}

/** The epic a task is in: its parent, when that is an epic and the task is not one itself. */
export function epicOf(rows: Row[], f: Row["f"]): Row | undefined {
  if (f.kind === "epic" || f.parent === undefined) return undefined;
  return rows.find((r) => r.entry.nameId === f.parent && r.f.kind === "epic");
}

/** Has the epic the area and slug that the names of its tasks need? */
export const hasNames = (epic: Row): boolean =>
  areaError(epic.f.area) === undefined && slugError(epic.f.slug, "epic") === undefined;

const projectError = (project: unknown): string | undefined =>
  project === undefined ||
  project === "" ||
  (typeof project === "string" && validProjectName(project))
    ? undefined
    : `project '${project}' is not a plain folder name`;

/** The path a task with correct fields belongs at. */
function pathOf(root: string, row: Row, epic: Row | undefined): string {
  const { entry: e, f } = row;
  const name = folderName(
    { id: e.nameId, kind: f.kind, area: f.area as string, slug: f.slug as string },
    epic && hasNames(epic) ? (epic.f.slug as string) : undefined,
  );
  return `${taskPlace(root, e.state, f.project as string | undefined)}/${name}`;
}

/** Does the folder name end in a hyphen and a well formed ID? */
export const hasFolderId = (e: TaskEntry): boolean =>
  isValidId(e.nameId) && e.stem.length > 5 && e.stem[e.stem.length - 5] === "-";

/** What is wrong with the task's name or place, with the command that corrects it. */
export function nameProblem(root: string, rows: Row[], row: Row): string | undefined {
  const { entry: e, f } = row;
  const fix = (field: string, value: string, id = e.nameId) =>
    `: flume task update ${id} ${field} ${value}`;
  const project = projectError(f.project);
  if (project !== undefined) return `${project}${fix("project", "PROJECT")}`;
  const epic = epicOf(rows, f);
  const what = f.area === undefined ? "has no area" : (areaError(f.area) ?? "");
  if (epic && !hasNames(epic)) {
    return `its epic ${epic.entry.nameId} has no area or slug${fix("area", "AREA", epic.entry.nameId)}`;
  }
  if (epic && f.area !== epic.f.area)
    return `${what || `area ${f.area} is not that of its epic ${epic.entry.nameId}`}${fix("area", String(epic.f.area))}`;
  if (what !== "") return `${what}${fix("area", "AREA")}`;
  const slug = f.slug === undefined ? "has no slug" : slugError(f.slug, f.kind);
  if (slug !== undefined) return `${slug}${fix("slug", slugFromTitle(String(f.title), f.kind))}`;
  const path = pathOf(root, row, epic);
  return path === e.path
    ? undefined
    : `the folder should be ${path}${fix("area", f.area as string)}`;
}

const WIKI = /\[\[([^[\]|\n\\]+)(?=[^\n]*?\]\])/g;

/**
 * `text` with the target of each wiki link to an old folder name changed to the new one. A target
 * is a path with an optional heading; each part of the path that is an old name is replaced.
 */
export function relink(text: string, names: ReadonlyMap<string, string>): string {
  return text.replace(WIKI, (whole, target: string) => {
    const at = target.search(/[#^]/);
    const path = at < 0 ? target : target.slice(0, at);
    const next = path
      .split("/")
      .map((part) => {
        const name = part.replace(/^ +| +$/g, "");
        const to = names.get(name);
        return to === undefined ? part : part.replace(name, () => to);
      })
      .join("/");
    return next === path ? whole : `[[${next}${at < 0 ? "" : target.slice(at)}`;
  });
}

/** The Markdown files whose links follow a rename: roadmap.md and those in the task folders. */
function linkFiles(root: string, entries: TaskEntry[]): string[] {
  const roadmap = rel(root, "roadmap.md");
  const inTasks = entries.flatMap((e) =>
    readdirSync(join(root, e.path), { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && d.name.endsWith(".md"))
      .map((d) => join(d.parentPath, d.name).slice(join(root, "/").length)),
  );
  return [...(existsSync(join(root, roadmap)) ? [roadmap] : []), ...inTasks].map((p) =>
    p.replaceAll("\\", "/"),
  );
}

export interface Renamed {
  id: string;
  /** Folder names. */
  from: string;
  to: string;
  /** The new path. */
  path: string;
}

export interface Settled {
  /** Where the task's own folder is afterwards. */
  path: string;
  /** Every path that changes, for the commit: a moved folder by its old and its new path. */
  paths: string[];
  renamed: Renamed[];
  /** Write it all. Nothing is written before. */
  apply(): void;
}

/**
 * Which of `files` (outside the renamed folders, all needing new links) may be rewritten. Throws
 * when one has uncommitted changes. The daemon gives it, as the core knows nothing of git.
 */
export type MayRewrite = (files: string[]) => string[];

/**
 * Plan to give the task `e` the name and place that `file` (its new fields) gives it, and, when it
 * is an epic, every task in it the epic's area and its own new name. Throws, with nothing written,
 * when any of it is refused. Undefined when the fields give the task no name yet.
 */
export function settle(
  root: string,
  entries: TaskEntry[],
  e: TaskEntry,
  file: TaskFile,
  area: string | undefined,
  mayRewrite: MayRewrite,
): Settled | undefined {
  if (!hasFolderId(e)) return undefined;
  const files = new Map<TaskEntry, TaskFile>([[e, file]]);
  for (const x of entries) {
    if (x.yaml === undefined || x.path === e.path) continue;
    const r = parseTaskYaml(x.yaml);
    if (r.ok) files.set(x, r.file);
    else if (new RegExp(`^parent:.*\\b${e.nameId}\\b`, "m").test(x.yaml))
      throw new Error(`${x.path}: ${r.error}`);
  }
  const own: Row = { entry: e, f: fields(file) };
  const rows = [...files].map(([entry, y]) => (entry === e ? own : { entry, f: fields(y) }));

  const epic = epicOf(rows, own.f);
  if (epic && !hasNames(epic)) return undefined;
  if (epic) {
    const its = epic.f.area as string;
    if (area !== undefined && area !== its)
      throw otherArea({ id: epic.entry.nameId, area: its }, area);
    setField(file, "area", its);
  } else if (areaError(own.f.area) !== undefined) return undefined;
  if (own.f.slug === undefined)
    setField(file, "slug", slugFromTitle(String(own.f.title ?? ""), own.f.kind));
  own.f = fields(file);
  const wrong = slugError(own.f.slug, own.f.kind);
  if (wrong !== undefined) throw new Error(`${wrong}: set another slug first`);
  const children =
    own.f.kind === "epic"
      ? rows.filter((r) => hasFolderId(r.entry) && epicOf(rows, r.f) === own)
      : [];
  const yamls: { path: string; file: TaskFile }[] = [];
  for (const child of children) {
    const y = files.get(child.entry) as TaskFile;
    const { slug, title, kind, project } = child.f;
    const bad = projectError(project) ?? (slug === undefined ? undefined : slugError(slug, kind));
    if (bad !== undefined)
      throw new Error(`task ${child.entry.nameId} of this epic cannot be renamed: ${bad}`);
    if (child.f.area === own.f.area && slug !== undefined) continue;
    setField(y, "area", own.f.area as string);
    if (slug === undefined) setField(y, "slug", slugFromTitle(String(title ?? ""), kind));
    child.f = fields(y);
    yamls.push({ path: child.entry.path, file: y });
  }

  const moves = [own, ...children]
    .map((r) => ({
      id: r.entry.nameId,
      old: r.entry.path,
      path: pathOf(root, r, r === own ? epic : own),
    }))
    .filter((m) => m.old !== m.path);
  const targets = new Set<string>();
  for (const { path } of moves) {
    if (targets.has(path) || existsSync(join(root, path)))
      throw new Error(`${path} is in the way: nothing was renamed`);
    targets.add(path);
  }
  const renamed = moves
    .map((m) => ({
      id: m.id,
      from: posix.basename(m.old),
      to: posix.basename(m.path),
      path: m.path,
    }))
    .filter((m) => m.from !== m.to);

  // Files are read and written as latin1, one character for each byte, so every byte stays.
  const latin = (s: string) => Buffer.from(s).toString("latin1");
  const names = new Map(renamed.map((r) => [latin(r.from), r.to]));
  const links = new Map<string, string>();
  if (names.size > 0)
    for (const path of linkFiles(root, entries)) {
      const text = readFileSync(join(root, path), "latin1");
      const next = relink(text, names);
      if (next !== text) links.set(path, next);
    }
  const inMoved = (p: string) => moves.some((m) => p.startsWith(`${m.old}/`));
  const outside = [...links.keys()].filter((p) => !inMoved(p));
  const allowed = new Set(outside.length > 0 ? mayRewrite(outside) : []);
  for (const p of outside) if (!allowed.has(p)) links.delete(p);

  return {
    path: moves.find((m) => m.old === e.path)?.path ?? e.path,
    paths: [
      ...new Set([
        e.path,
        ...moves.flatMap((m) => [m.old, m.path]),
        ...yamls.map((y) => y.path),
        ...allowed,
      ]),
    ],
    renamed,
    apply() {
      for (const m of moves) mkdirSync(join(root, dirname(m.path)), { recursive: true });
      for (const [path, text] of links) writeFileSync(join(root, path), text, "latin1");
      for (const y of yamls)
        writeFileSync(join(root, y.path, TASK_YAML), serializeTaskYaml(y.file));
      writeFileSync(join(root, e.path, TASK_YAML), serializeTaskYaml(file));
      for (const m of moves) renameSync(join(root, m.old), join(root, m.path));
    },
  };
}
