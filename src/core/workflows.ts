// Named workflows (fl-kpsq): the folders workflows/<name>/ in any layer, and which one flume.yaml chooses.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";
import { documentFiles, listFiles, SHIPPED_DIR } from "./documents.ts";
import { parseGuide } from "./guides.ts";
import { BrokenLayers } from "./layers.ts";
import { FLUME_YAML, flumeRoot } from "./layout.ts";
import { chainFolders } from "./packs.ts";
import { SEGMENT_RE } from "./prime.ts";
import { readProjects } from "./projects.ts";
import { KINDS } from "./taskfile.ts";

/** The workflow used when flume.yaml chooses none. */
export const STANDARD = "standard";

/** The general text of the workflow `name`, the file that makes its folder a workflow. */
export const workflowDoc = (name: string): string => `workflows/${name}/workflow.md`;

export const BUILT_IN_WORKFLOWS: readonly string[] = [STANDARD, "light", "none"];

/** The names of the workflows with a workflow.md in the layer folder `dir` (absolute). */
export const workflowFolders = (dir: string): string[] =>
  listFiles(join(dir, "workflows")).filter(
    (n) => SEGMENT_RE.test(n) && existsSync(join(dir, workflowDoc(n))),
  );

export interface WorkflowInfo {
  name: string;
  description: string;
}

/** The names of the workflows `project` (or the workspace when "") can choose, built-in first. */
export function workflowNames(root: string, project: string): string[] {
  const dirs = [SHIPPED_DIR, ...chainFolders(root, project).map((f) => join(flumeRoot(root), f))];
  const own = dirs.flatMap(workflowFolders).filter((n) => !BUILT_IN_WORKFLOWS.includes(n));
  return [...BUILT_IN_WORKFLOWS, ...[...new Set(own)].sort()];
}

/** The available workflows, each with the description of its highest layer. */
export function listWorkflows(root: string, project: string): WorkflowInfo[] {
  return workflowNames(root, project).map((name) => {
    let description = "";
    for (const f of documentFiles(root, project, workflowDoc(name))) {
      const r = parseGuide(name, readFileSync(f.path, "utf8"));
      if (r.ok) description = r.guide.description;
    }
    return { name, description };
  });
}

/** The kinds that can have a workflow: an epic has none. */
const WORKFLOW_KINDS: readonly string[] = KINDS.filter((k) => k !== "epic");

/** What one `workflows:` entry of flume.yaml holds. */
export interface WorkflowLists {
  default?: string[];
  /** The workflow of a kind, by kind. */
  kinds?: Record<string, string>;
}

interface Entry {
  /** Where it is in flume.yaml, for messages. */
  where: string;
  project: string;
  lists: WorkflowLists;
  problems: string[];
}

const isMap = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function entry(where: string, project: string, value: unknown): Entry {
  const out: Entry = { where, project, lists: {}, problems: [] };
  if (value === undefined || value === null || value === "") return out;
  if (!isMap(value)) {
    out.problems.push(`${where} must hold lists, such as default: [standard]`);
    return out;
  }
  for (const [key, list] of Object.entries(value)) {
    if (key === "kinds") out.lists.kinds = kindsOf(`${where}.kinds`, list, out.problems);
    else if (key !== "default")
      out.problems.push(`${where}: unknown key ${key}; the keys are default and kinds`);
    else if (!Array.isArray(list) || list.length === 0 || list.some((x) => typeof x !== "string"))
      out.problems.push(`${where}.default must be a list of workflow names, the first the default`);
    else out.lists.default = list as string[];
  }
  return out;
}

/** The kinds of one entry that are of the form; what is wrong with the others goes to `problems`. */
function kindsOf(where: string, value: unknown, problems: string[]): Record<string, string> {
  if (value === null || value === "") return {};
  if (!isMap(value)) {
    problems.push(`${where} must name a workflow for each kind, such as kinds: { bug: light }`);
    return {};
  }
  const out: Record<string, string> = {};
  for (const [kind, name] of Object.entries(value)) {
    const kinds = `the kinds are ${WORKFLOW_KINDS.join(", ")}`;
    if (kind === "epic") problems.push(`${where}.epic: an epic has no workflow; ${kinds}`);
    else if (!WORKFLOW_KINDS.includes(kind))
      problems.push(`${where}.${kind}: no kind '${kind}'; ${kinds}`);
    else if (typeof name !== "string" || name === "")
      problems.push(`${where}.${kind} must be the name of one workflow, such as ${kind}: light`);
    else out[kind] = name;
  }
  return out;
}

/** The workspace's entry (project "") and one per project of flume.yaml. */
function readEntries(root: string): Entry[] {
  const file = join(root, FLUME_YAML);
  if (!existsSync(file)) return [];
  // readProjects reports a flume.yaml that is not a set of fields.
  const projects = readProjects(root);
  const cfg = parseDocument(readFileSync(file, "utf8"), { schema: "failsafe" }).toJS();
  return [
    entry("workflows", "", cfg.workflows),
    ...projects.map(({ name }) =>
      entry(`projects.${name}.workflows`, name, cfg.projects[name]?.workflows),
    ),
  ];
}

/** flume.yaml chooses a workflow that cannot be used. */
export class BrokenChoice extends BrokenLayers {
  constructor(message: string) {
    super([]);
    this.message = `${FLUME_YAML}: ${message}`;
  }
}

/**
 * What applies to `project`: the workspace's default list and kinds, the list replaced by the
 * project's when it has one, and each kind by the project's workflow for it. With none configured,
 * the default list is the standard workflow. Throws BrokenChoice when an entry that applies cannot
 * be read.
 */
export function configuredWorkflows(root: string, project: string): Required<WorkflowLists> {
  const apply = readEntries(root).filter((e) => e.project === "" || e.project === project);
  const problem = apply.flatMap((e) => e.problems)[0];
  if (problem !== undefined) throw new BrokenChoice(problem);
  const merged: Record<string, string> = Object.assign({}, ...apply.map((e) => e.lists.kinds));
  return {
    default: apply.findLast((e) => e.lists.default)?.lists.default ?? [STANDARD],
    kinds: Object.fromEntries(
      WORKFLOW_KINDS.flatMap((k) => (merged[k] === undefined ? [] : [[k, merged[k]]])),
    ),
  };
}

/** `name` when it is a workflow of `project`; else BrokenChoice. */
function existing(root: string, project: string, name: string): string {
  const names = workflowNames(root, project);
  if (!names.includes(name))
    throw new BrokenChoice(
      `no workflow named '${name}'; the workflows are ${names.join(", ")} (flume workflow lists them)`,
    );
  return name;
}

/** The default workflow of `project`; BrokenChoice when flume.yaml names none that exists. */
export function chosenWorkflow(root: string, project: string): string {
  return existing(root, project, configuredWorkflows(root, project).default[0] as string);
}

/** Refuses a name that is no workflow of `project`, naming those there are. */
export function checkWorkflowName(root: string, project: string, name: string): void {
  const names = workflowNames(root, project);
  if (!names.includes(name))
    throw new Error(
      `${project === "" ? "the workspace" : `project ${project}`} has no workflow '${name}'; the workflows are ${names.join(", ")}`,
    );
}

/** The workflow a task records or was given, when its project does not have it: what to do. */
export const lostWorkflow = (id: string, workflow: string, names: string[]): Error =>
  new Error(
    `task ${id} follows workflow ${workflow}, which its project does not have now; the workflows are ${names.join(", ")}. Choose one with flume task update ${id} workflow NAME`,
  );

/** What a task's workflow came from: the task's own choice, its kind, or the default. */
export type WorkflowFrom = "task" | "kind" | "default";

/**
 * The workflow flume.yaml gives a task of `kind` in `project`, and what it came from. Throws
 * BrokenChoice, for a name that is no workflow only when it is the one the task would follow.
 */
export function workflowForKind(
  root: string,
  project: string,
  kind: string,
): { workflow: string; from: WorkflowFrom } {
  const c = configuredWorkflows(root, project);
  const own = c.kinds[kind];
  return {
    workflow: existing(root, project, own ?? (c.default[0] as string)),
    from: own === undefined ? "default" : "kind",
  };
}

/** One problem per bad `workflows:` entry of flume.yaml and per name that is no workflow. */
export function checkWorkflowChoices(root: string): { path: string; message: string }[] {
  let entries: Entry[];
  try {
    entries = readEntries(root);
  } catch {
    return []; // checkProjects reports an unreadable flume.yaml.
  }
  return entries.flatMap((e) => {
    // A project name that is not a folder name is reported by checkProjects.
    if (e.project !== "" && !SEGMENT_RE.test(e.project)) return [];
    const names = workflowNames(root, e.project);
    const unknown = [
      ...(e.lists.default ?? []).map((n) => ["default", n] as const),
      ...Object.entries(e.lists.kinds ?? {}).map(([k, n]) => [`kinds.${k}`, n] as const),
    ]
      .filter(([, n]) => !names.includes(n))
      .map(([key, n]) => `${e.where}.${key}: no workflow named '${n}'`);
    return [...e.problems, ...unknown].map((message) => ({ path: FLUME_YAML, message }));
  });
}
