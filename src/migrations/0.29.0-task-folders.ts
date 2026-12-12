// Every task gets an area and a slug, a folder name made of them, and a place in its project's
// folder; the links to the renamed folders follow (fl-rpz9). Until 0.28.0 a folder was named after
// the whole title, and the tasks of all projects were in tasks/ and archive/tasks/.
import { isUtf8 } from "node:buffer";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { type Document, isMap, type Pair, parseDocument, Scalar } from "yaml";
import type { Changes, Migration } from "./types.ts";

const ID = /^[a-hjkmnp-z2-9]{4}$/;
const PROJECT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const AREA = /^[a-z0-9]{1,10}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

interface Task {
  /** The folder now, and its place below the project's folder: tasks or archive/tasks. */
  from: string;
  name: string;
  place: string;
  id: string;
  doc: Document;
  kind: string;
  parent: string;
  project: string;
  area: string;
  slug: string;
}

const names = (folder: string): string[] => (existsSync(folder) ? readdirSync(folder).sort() : []);

const text = (doc: Document, key: string): string => {
  const v = doc.get(key);
  return typeof v === "string" ? v : "";
};

/** The first words of the title that fit, never part of one. */
function shortTitle(title: string, max: number): string {
  const words = title
    .normalize("NFKD")
    .replace(/[\p{M}'\u2019]/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w !== "" && w.length <= max);
  let slug = "";
  for (const w of words) {
    const next = slug === "" ? w : `${slug}-${w}`;
    if (next.length > max) break;
    slug = next;
  }
  return slug === "" ? "task" : slug;
}

/** Set a field; a new one goes right after the field `after`. */
function put(doc: Document, key: string, value: string, after: string): void {
  const node = new Scalar(value);
  if (/^[0-9]+$/.test(value)) node.type = Scalar.QUOTE_DOUBLE;
  if (doc.has(key) || !isMap(doc.contents)) {
    if (text(doc, key) !== value) doc.set(key, node);
    return;
  }
  const items = doc.contents.items as Pair[];
  const at = items.findIndex((i) => String(i.key) === after);
  items.splice(at < 0 ? items.length : at + 1, 0, doc.createPair(key, node));
}

const WIKI = /\[\[([^[\]|\n\\]+)(?=[^\n]*?\]\])/g;

/** Each part of a wiki link's path that is an old folder name becomes the new one. */
const relink = (s: string, to: Map<string, string>): string =>
  s.replace(WIKI, (whole, target: string) => {
    const at = target.search(/[#^]/);
    const path = at < 0 ? target : target.slice(0, at);
    const next = path
      .split("/")
      .map((part) => {
        const name = part.replace(/^ +| +$/g, "");
        return part.replace(name, () => to.get(name) ?? name);
      })
      .join("/");
    return next === path ? whole : `[[${next}${at < 0 ? "" : target.slice(at)}`;
  });

/** Every Markdown file in the folder, and in the folders in it. */
const markdown = (folder: string): string[] =>
  readdirSync(folder, { withFileTypes: true }).flatMap((d) => {
    if (d.isDirectory()) return markdown(join(folder, d.name)).map((f) => `${d.name}/${f}`);
    return d.isFile() && d.name.endsWith(".md") ? [d.name] : [];
  });

function compute(repo: string, dir: string): Changes {
  const bad: string[] = [];
  const stop = () => {
    if (bad.length > 0)
      throw new Error(`correct these and commit, then start again:\n  ${bad.join("\n  ")}`);
  };
  for (const state of ["open", "resolved"]) {
    const folder = posix.join(dir, "tasks", state);
    for (const n of names(join(repo, folder)))
      if (!n.startsWith("."))
        bad.push(
          `${folder}/${n}: an older layout; move it to ${posix.join(dir, state === "open" ? "tasks" : "archive/tasks")}`,
        );
  }

  const tasks: Task[] = [];
  for (const place of ["tasks", "archive/tasks"]) {
    const base = posix.join(dir, place);
    for (const name of names(join(repo, base))) {
      const from = `${base}/${name}`;
      const file = join(repo, from, "task.yaml");
      if (!statSync(file, { throwIfNoEntry: false })?.isFile()) continue;
      const doc = parseDocument(readFileSync(file, "utf8"), { schema: "failsafe" });
      if (doc.errors.length > 0 || !isMap(doc.contents)) {
        bad.push(
          `${from}/task.yaml: ${doc.errors[0]?.message.split("\n")[0] ?? "not a set of fields"}`,
        );
        continue;
      }
      const id = text(doc, "id");
      const inName = name.slice(-5);
      if (!ID.test(id) || id === "xxxx" || inName !== `-${id}`)
        bad.push(
          `${from}: its id ${id === "" ? "is missing" : `${id} is not the one in its name`}`,
        );
      const project = text(doc, "project");
      if (
        doc.has("project") &&
        project !== "" &&
        (!PROJECT.test(project) || project.endsWith(".."))
      )
        bad.push(`${from}: project ${project} is not a plain folder name`);
      else if (doc.has("project") && typeof doc.get("project") !== "string")
        bad.push(`${from}: project is not a name`);
      const kind = text(doc, "kind");
      const max = kind === "epic" ? 10 : 20;
      const [area, slug] = [text(doc, "area"), text(doc, "slug")];
      if (doc.has("area") && !AREA.test(area))
        bad.push(`${from}: area is not one word of 1 to 10 lowercase letters and digits`);
      if (doc.has("slug") && (!SLUG.test(slug) || slug.length > max))
        bad.push(
          `${from}: slug is not lowercase words joined by hyphens, at most ${max} characters`,
        );
      tasks.push({
        ...{ from, name, place, id, doc, kind, project },
        parent: text(doc, "parent"),
        area: area === "" ? "misc" : area,
        slug: slug === "" ? shortTitle(text(doc, "title"), max) : slug,
      });
    }
  }
  const byId = new Map<string, Task>();
  const projects = new Map<string, Task>();
  for (const t of tasks) {
    const same = byId.get(t.id);
    if (same && t.id !== "") bad.push(`${t.from}: has the same id as ${same.from}`);
    byId.set(t.id, t);
    // On some disks two names that differ only in case are one folder.
    const key = t.project.toLowerCase();
    const other = projects.get(key);
    if (other && other.project !== t.project)
      bad.push(`${t.from}: project ${t.project} differs only in case from that of ${other.from}`);
    else projects.set(key, t);
  }
  stop();

  const moves: { from: string; to: string }[] = [];
  const writes: { path: string; text: string }[] = [];
  const newNames = new Map<string, string>();
  for (const t of tasks) {
    const parent = t.kind === "epic" ? undefined : byId.get(t.parent);
    const epic = parent?.kind === "epic" ? parent : undefined;
    if (epic) t.area = epic.area;
    const name =
      t.kind === "epic"
        ? `${t.area}-${t.slug}-_epic-${t.id}`
        : `${t.area}-${epic ? `${epic.slug}-` : ""}${t.slug}-${t.id}`;
    const to = posix.join(dir, t.project === "" ? "" : `projects/${t.project}`, t.place, name);
    if (to !== t.from) moves.push({ from: t.from, to });
    if (name !== t.name) newNames.set(t.name, name);
    put(t.doc, "area", t.area, "kind");
    put(t.doc, "slug", t.slug, "area");
    writes.push({ path: `${to}/task.yaml`, text: t.doc.toString() });
  }

  const toOf = new Map(moves.map((m) => [m.from, m.to]));
  // Folders with no task.yaml stay where they are, but the links in them follow too.
  const folders = ["tasks", "archive/tasks"].flatMap((place) =>
    names(join(repo, dir, place))
      .map((n) => `${posix.join(dir, place)}/${n}`)
      .filter((p) => statSync(join(repo, p)).isDirectory()),
  );
  const roadmap = posix.join(dir, "roadmap.md");
  const files = [
    ...(statSync(join(repo, roadmap), { throwIfNoEntry: false })?.isFile()
      ? [{ now: roadmap, path: roadmap }]
      : []),
    ...folders.flatMap((from) =>
      markdown(join(repo, from)).map((f) => ({
        now: `${from}/${f}`,
        path: `${toOf.get(from) ?? from}/${f}`,
      })),
    ),
  ];
  for (const { now, path } of files) {
    const bytes = readFileSync(join(repo, now));
    const old = bytes.toString("utf8");
    const next = relink(old, newNames);
    if (next === old) continue;
    if (isUtf8(bytes)) writes.push({ path, text: next });
    else bad.push(`${now}: a link in it must change, but it is not UTF-8 text`);
  }
  stop();
  return { moves, writes };
}

export const taskFolders: Migration = {
  name: "task-folders",
  from: "0.28.0",
  to: "0.29.0",
  compute,
};
