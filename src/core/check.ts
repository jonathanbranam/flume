import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { askedForOf, ownerOf } from "./assignee.ts";
import { checkDocuments, movedSections, projectNames } from "./documents.ts";
import { checkGuides } from "./guides.ts";
import { checkHandovers } from "./handover.ts";
import { headingProblems } from "./headings.ts";
import { isValidId } from "./ids.ts";
import { formatLayerError } from "./layers.ts";
import { rel } from "./layout.ts";
import { MOVED_MESSAGE } from "./moved.ts";
import { checkLayerPacks } from "./packs.ts";
import { checkProjects } from "./projects.ts";
import { hasFolderId, nameProblem, type Row } from "./rename.ts";
import { checkRoadmap } from "./roadmap.ts";
import { listTaskFiles, OLD_LAYOUT, RESOLUTIONS, type TaskEntry } from "./store.ts";
import { fields, KINDS, parseTaskYaml } from "./taskfile.ts";
import { checkWorkflowChoices } from "./workflows.ts";

export interface Problem {
  path: string;
  message: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

function realDate(s: string): boolean {
  const d = new Date(s.length === 10 ? `${s}T00:00:00Z` : s);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s.slice(0, 10));
}

/**
 * Examine every task file under root; one Problem per issue, in path order. `headings: false`
 * leaves out the heading problems, which are in text flume keeps as written, so never refuse a
 * change. `names: false` leaves out what a rename corrects: areas, slugs, and the folders' names
 * and places.
 */
export function checkProject(root: string, { headings = true, names = true } = {}): Problem[] {
  const entries = listTaskFiles(root);
  const problems: Problem[] = [];
  const add = (e: TaskEntry, message: string) => problems.push({ path: e.path, message });

  // IDs by file name, for uniqueness and reference lookups.
  const byId = new Map<string, TaskEntry[]>();
  for (const e of entries) byId.set(e.nameId, [...(byId.get(e.nameId) ?? []), e]);

  const parsed: Row[] = [];
  for (const e of entries) {
    if (!hasFolderId(e)) add(e, "folder name does not end in a hyphen and a well formed id");
    if ((byId.get(e.nameId) ?? []).length > 1 && e.nameId !== "") {
      const others = (byId.get(e.nameId) ?? []).filter((o) => o !== e).map((o) => o.path);
      add(e, `duplicate id ${e.nameId}, also in ${others.join(", ")}`);
    }
    if (e.body === undefined) add(e, "body.md missing");
    if (headings) {
      for (const [file, text] of [
        ["body.md", e.body],
        ["comments.md", e.comments || undefined],
      ] as const) {
        if (text === undefined) continue;
        for (const problem of headingProblems(text)) add(e, `${file} ${problem}`);
      }
    }
    if (e.yaml === undefined) {
      add(e, "task.yaml missing");
      continue;
    }
    const r = parseTaskYaml(e.yaml);
    if (!r.ok) {
      add(e, r.error);
      continue;
    }
    parsed.push({ entry: e, f: fields(r.file) });
  }
  if (names) {
    for (const row of parsed) {
      // The command in the message names the task by its ID, so it must have one of its own.
      if (!hasFolderId(row.entry) || byId.get(row.entry.nameId)?.length !== 1) continue;
      const problem = nameProblem(root, parsed, row);
      if (problem !== undefined) add(row.entry, problem);
    }
  }

  for (const { entry: e, f } of parsed) {
    for (const k of ["id", "title", "kind", "created"]) {
      if (typeof f[k] !== "string" || f[k] === "") add(e, `required field ${k} missing`);
    }
    if (typeof f.id === "string" && f.id !== "") {
      if (!isValidId(f.id)) add(e, `id ${f.id} is not well formed`);
      else if (f.id !== e.nameId)
        add(e, `id ${f.id} differs from the id ${e.nameId} in the folder name`);
    }
    if (
      typeof f.kind === "string" &&
      f.kind !== "" &&
      !(KINDS as readonly string[]).includes(f.kind)
    ) {
      add(e, `kind ${f.kind} is not one of ${KINDS.join(", ")}`);
    }
    if (
      typeof f.assignee === "string" &&
      f.assignee !== "" &&
      ownerOf(f) === "" &&
      askedForOf(f) === ""
    ) {
      add(e, `has an assignee but no owner (an older form): add owner: ${f.assignee}`);
    }
    if (f.resolution !== undefined) {
      if (e.state === "open") add(e, "has a resolution field but is in tasks (open)");
      else if (!(RESOLUTIONS as readonly string[]).includes(String(f.resolution)))
        add(e, `resolution ${String(f.resolution)} is not one of ${RESOLUTIONS.join(", ")}`);
    } else if (e.state === "resolved") {
      add(e, "is resolved but has no resolution field");
    }
    if (
      typeof f.created === "string" &&
      f.created !== "" &&
      !(DATE.test(f.created) && realDate(f.created))
    ) {
      add(e, `created ${f.created} is not a date YYYY-MM-DD`);
    }
    if (f.resolved !== undefined) {
      if (typeof f.resolved !== "string" || !(STAMP.test(f.resolved) && realDate(f.resolved))) {
        add(e, "resolved is not a timestamp YYYY-MM-DDTHH:MM:SSZ");
      }
      if (e.state === "open") add(e, "has a resolved field but is in tasks (open)");
    } else if (e.state === "resolved") {
      add(e, "is in archive/tasks but has no resolved field");
    }

    const refs: [string, string][] = [];
    if (f.parent !== undefined) refs.push(["parent", String(f.parent)]);
    for (const k of ["blocked_by", "related"]) {
      const v = f[k];
      if (v === undefined) continue;
      if (!Array.isArray(v)) add(e, `${k} is not a list`);
      else for (const x of v) refs.push([k, String(x)]);
    }
    for (const [k, id] of refs) {
      const target = byId.get(id)?.[0];
      if (!isValidId(id) || !target) add(e, `${k} ${id} names no task`);
      else if (k === "parent") {
        const pk = parsed.find((p) => p.entry === target)?.f.kind;
        if (pk !== "epic") add(e, `parent ${id} is not an epic`);
      }
    }
    if (f.kind === "epic" && f.parent !== undefined) add(e, "an epic has no parent");
  }

  // blocked_by cycles: report each file that can reach itself.
  const edges = new Map<string, string[]>();
  for (const { entry: e, f } of parsed) {
    const v = f.blocked_by;
    edges.set(e.nameId, Array.isArray(v) ? v.map(String) : []);
  }
  for (const { entry: e } of parsed) {
    const seen = new Set<string>();
    const stack = [...(edges.get(e.nameId) ?? [])];
    while (stack.length > 0) {
      const n = stack.pop() as string;
      if (n === e.nameId) {
        add(e, `blocked_by cycle through ${e.nameId}`);
        break;
      }
      if (seen.has(n)) continue;
      seen.add(n);
      stack.push(...(edges.get(n) ?? []));
    }
  }
  // The old layout: flume never reads these, and never moves them.
  for (const old of OLD_LAYOUT) {
    const base = rel(root, "tasks", old);
    const dir = join(root, base);
    if (!existsSync(dir)) continue;
    const to = old === "open" ? rel(root, "tasks") : rel(root, "archive", "tasks");
    for (const name of readdirSync(dir).sort()) {
      if (!statSync(join(dir, name)).isDirectory()) continue;
      problems.push({
        path: `${base}/${name}`,
        message: `old layout: move this folder to ${to}/ (flume does not read tasks in ${base}/)`,
      });
    }
  }
  problems.push(...checkProjects(root));
  problems.push(...checkWorkflowChoices(root));
  problems.push(...checkRoadmap(root));
  for (const project of ["", ...projectNames(root)])
    problems.push(...checkLayerPacks(root, project));
  for (const { file, errors } of checkDocuments(root))
    problems.push(...errors.map((e) => ({ path: file, message: formatLayerError(e) })));
  problems.push(...movedSections(root).map((path) => ({ path, message: MOVED_MESSAGE })));
  problems.push(...checkGuides(root));
  problems.push(...checkHandovers(root));
  return problems;
}

export function formatProblem(p: Problem): string {
  return `${p.path}: ${p.message}`;
}
