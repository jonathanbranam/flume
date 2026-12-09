import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import {
  chosenWorkflow,
  configuredWorkflows,
  flumeRoot,
  isShippedWorkflow,
  listWorkflows,
  rel,
  SEGMENT_RE,
  STANDARD,
  shippedFiles,
  shippedWorkflows,
} from "../core/index.ts";
import { commitPaths, hasChanges } from "../daemon/index.ts";
import { act, Usage } from "./program.ts";
import { locate } from "./project.ts";
import { currentProject, defaultHelp, WORKSPACE_OPTION } from "./project-scope.ts";
import { findRoot } from "./root.ts";
import { printTable } from "./table.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

/** Refuse a name that is not a built-in workflow (exit 2). */
export function checkWorkflowName(name: string): void {
  if (!isShippedWorkflow(name)) {
    const names = shippedWorkflows()
      .map((w) => w.name)
      .join(", ");
    throw new Usage(`no built-in workflow '${name}'; the built-in workflows are ${names}`);
  }
}

/**
 * The files of workflow `name` that already exist in the layer folder `layer` of the flume-root
 * `root` (an absolute path), which need not have a flume.yaml yet.
 */
export function existingTargets(root: string, layer: string, name: string): string[] {
  return shippedFiles(name)
    .map((f) => join(root, layer, f.doc))
    .filter((f) => existsSync(f));
}

/**
 * Copy a built-in workflow into workspace/ or projects/PROJECT/ of the flume root and commit it.
 * Returns the files, relative to the task root, or undefined after refusing to overwrite.
 */
export function installWorkflow(
  taskRoot: string,
  name: string,
  project: string | undefined,
  force: boolean,
): string[] | undefined {
  const layer = project === undefined ? "workspace" : `projects/${project}`;
  const there = existingTargets(flumeRoot(taskRoot), layer, name);
  if (there.length > 0 && !force) {
    err(`flume: already there, nothing changed (--force overwrites): ${there.join(", ")}`);
    return undefined;
  }
  const files = shippedFiles(name).map((f) => {
    const path = rel(taskRoot, layer, f.doc);
    mkdirSync(dirname(join(taskRoot, path)), { recursive: true });
    writeFileSync(join(taskRoot, path), f.text);
    return path;
  });
  if (files.some((f) => hasChanges(taskRoot, f))) {
    commitPaths(taskRoot, files, `flume workflow install: ${name} into ${layer}`);
  }
  return files;
}

interface InstallOptions {
  project?: string;
  workspace?: boolean;
  force?: boolean;
  list?: boolean;
  json?: boolean;
  header?: boolean;
}

/** `flume workflow install NAME [--project P | --workspace] [--force]` and `--list`; returns the exit code. */
function install(cwd: string, name: string | undefined, o: InstallOptions): number {
  if (o.list) {
    if (name !== undefined || o.project !== undefined || o.workspace || o.force)
      throw new Usage("--list takes no name, --project, --workspace or --force");
    const shipped = shippedWorkflows();
    if (o.json) out(JSON.stringify(shipped));
    else
      printTable(
        ["NAME", "DESCRIPTION"],
        shipped.map((w) => [w.name, w.description]),
        o.header,
      );
    return 0;
  }
  if (name === undefined) throw new Usage("name a workflow, or use --list");
  checkWorkflowName(name);
  if (o.project !== undefined && !SEGMENT_RE.test(o.project))
    throw new Usage(`project '${o.project}' is not a plain name`);
  const loc = locate(cwd);
  if (typeof loc === "string") {
    err(`flume: ${loc}`);
    return 1;
  }
  const project = currentProject(cwd, o) || undefined;
  let files: string[] | undefined;
  try {
    files = installWorkflow(loc.taskRoot, name, project, o.force === true);
  } catch (e) {
    err(`flume: ${(e as Error).message}`);
    return 1;
  }
  if (!files) return 1;
  noteUnused(loc.taskRoot, project ?? "");
  if (o.json) out(JSON.stringify({ workflow: name, files }));
  else for (const f of files) out(`installed ${f}`);
  return 0;
}

/** An installed workflow.md replaces the standard workflow: say so when another one is chosen. */
function noteUnused(taskRoot: string, project: string): void {
  let chosen: string;
  try {
    chosen = chosenWorkflow(taskRoot, project);
  } catch {
    return; // flume check reports a bad choice.
  }
  if (chosen !== STANDARD)
    err(
      `flume: note: flume.yaml chooses the workflow ${chosen}, so the installed workflow.md is not used`,
    );
}

interface ShowOptions {
  project?: string;
  json?: boolean;
  header?: boolean;
}

/** `flume workflow`: the workflows flume.yaml chooses and those there are to choose. */
function show(cwd: string, o: ShowOptions): number {
  const project = currentProject(cwd, o);
  try {
    const root = findRoot(cwd);
    const configured = configuredWorkflows(root, project);
    const available = listWorkflows(root, project);
    if (o.json) {
      out(JSON.stringify({ project: project || null, workflows: configured, available }));
      return 0;
    }
    const list = configured.default;
    const unknown = list
      .filter((n) => !available.some((w) => w.name === n))
      .map((name) => ({ name, description: "no such workflow (see flume check)" }));
    const choice = (n: string) => (n === list[0] ? "default" : list.includes(n) ? "listed" : "");
    printTable(
      ["NAME", "CHOICE", "DESCRIPTION"],
      [...available, ...unknown].map((w) => [w.name, choice(w.name), w.description]),
      o.header,
    );
    return 0;
  } catch (e) {
    err(`flume: ${(e as Error).message}`);
    return 1;
  }
}

/** The `flume workflow` command. */
export function workflowCommand(): CommandUnknownOpts {
  const group = new Command("workflow").description(
    "the workflows agents can follow, and which are chosen",
  );
  group
    .command("show", { isDefault: true })
    .description("print the chosen and the available workflows (flume workflow does the same)")
    .option("--project <project>", "this project's choice, from any folder")
    .addHelpText("after", defaultHelp())
    .addHelpText(
      "after",
      "\nflume.yaml chooses, for the workspace (workflows) or a project (projects.NAME.workflows):\n  workflows: { default: [standard, light] }   # the first is the default\nflume help layers says how to write a workflow.",
    )
    .option("--no-header", "print the rows without the header row")
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => show(process.cwd(), o));
    });
  group
    .command("install")
    .description("copy a built-in workflow into the tasks repo and commit it")
    .argument("[name]", "the workflow (see --list)")
    .option("--project <project>", "install for this project, from any folder")
    .option(...WORKSPACE_OPTION)
    .addHelpText("after", defaultHelp("the whole workspace", true))
    .option("--force", "overwrite existing files")
    .option("--list", "list the built-in workflows")
    .option("--no-header", "with --list, print the rows without the header row")
    .option("--json", "print JSON")
    .action(function (name, o) {
      return act(this, () => install(process.cwd(), name, o));
    });
  return group;
}
