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

/** The lists of one `workflows:` entry of flume.yaml. Only `default` so far. */
export interface WorkflowLists {
  default?: string[];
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
    if (key !== "default") out.problems.push(`${where}: unknown key ${key}; the key is default`);
    else if (!Array.isArray(list) || list.length === 0 || list.some((x) => typeof x !== "string"))
      out.problems.push(`${where}.default must be a list of workflow names, the first the default`);
    else out.lists.default = list as string[];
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
 * The lists that apply to `project`: the workspace's, each key replaced by the project's when it
 * has that key. With none configured, the default list is the standard workflow. Throws
 * BrokenChoice when an entry that applies cannot be read.
 */
export function configuredWorkflows(root: string, project: string): Required<WorkflowLists> {
  const apply = readEntries(root).filter((e) => e.project === "" || e.project === project);
  const problem = apply.flatMap((e) => e.problems)[0];
  if (problem !== undefined) throw new BrokenChoice(problem);
  return Object.assign({ default: [STANDARD] }, ...apply.map((e) => e.lists));
}

/** The workflow `project`'s agents follow; BrokenChoice when flume.yaml names none that exists. */
export function chosenWorkflow(root: string, project: string): string {
  const name = configuredWorkflows(root, project).default[0] as string;
  const names = workflowNames(root, project);
  if (!names.includes(name))
    throw new BrokenChoice(
      `no workflow named '${name}'; the workflows are ${names.join(", ")} (flume workflow lists them)`,
    );
  return name;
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
    const unknown = (e.lists.default ?? [])
      .filter((n) => !names.includes(n))
      .map((n) => `${e.where}.default: no workflow named '${n}'`);
    return [...e.problems, ...unknown].map((message) => ({ path: FLUME_YAML, message }));
  });
}
