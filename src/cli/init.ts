import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Command } from "@commander-js/extra-typings";
import { isMap, parseDocument } from "yaml";
import { flumeHome } from "../core/agents.ts";
import { commitPaths, findProject, gitError, hasChanges, inRepo, noIdentity } from "../core/git.ts";
import { BUILT_IN_WORKFLOWS, DEFAULT_DIR, FLUME_YAML, readDir, validDir } from "../core/index.ts";
import { readProjects } from "../core/projects.ts";
import {
  configProblem,
  ensureFlumeDir,
  findWorkspace,
  hasPushSetting,
  readConfigRoot,
  saveConfigRoot,
  setConfig,
} from "../daemon/index.ts";
import { recordPath, requireCurrentForm, startText } from "../migrations/format.ts";
import { act, Usage } from "./program.ts";

/** Flume's own names in the flume root: a tasks repo with none of them, and no flume.yaml, is new. */
const FLUME_NAMES = "tasks archive workspace projects agents roadmap.md migrations.yaml".split(" ");

const err = (s: string) => process.stderr.write(`${s}\n`);

/** Whether flume.yaml of `root` lists at least one project that flume can read. */
function listsProjects(root: string): boolean {
  try {
    return readProjects(root).length > 0;
  } catch {
    return false;
  }
}

/**
 * flume.yaml's text `text` with the workspace's default workflow set to `name`: undefined when it
 * says so already, a refusal when it chooses anything else.
 */
function chooseWorkflow(text: string, name: string): string | undefined | { refused: string } {
  const doc = parseDocument(text);
  if (doc.errors.length > 0 || (doc.contents !== null && !isMap(doc.contents)))
    return { refused: `${FLUME_YAML} is not a set of fields` };
  const had = doc.toJS()?.workflows;
  if (had !== undefined && had !== null && had !== "") {
    if (Array.isArray(had?.default) && had.default.length === 1 && had.default[0] === name)
      return undefined;
    return { refused: `${FLUME_YAML} already has workflows; change it there` };
  }
  doc.set("workflows", doc.createNode({ default: [name] }));
  return String(doc);
}

/** Is `dir` the folder `repo` or one below it? */
const inside = (dir: string, repo: string): boolean => dir === repo || dir.startsWith(`${repo}/`);

/** `flume init`: set up the workspace folder and write flume.yaml in the tasks repo when missing. */
export function init(cwd: string, o: { root?: string; dir?: string; workflow?: string }): number {
  const root = o.root === undefined ? undefined : resolve(cwd, o.root);
  const dir = o.dir;
  if (dir !== undefined && !validDir(dir))
    throw new Usage(`--dir must be . or one plain folder name, not '${dir}'`);
  const { workflow } = o;
  if (workflow !== undefined && !BUILT_IN_WORKFLOWS.includes(workflow)) {
    const names = BUILT_IN_WORKFLOWS.join(", ");
    throw new Usage(`no built-in workflow '${workflow}'; the built-in workflows are ${names}`);
  }
  const ws = resolve(cwd);
  // The home folder's .flume is the agent registry, so no lookup would ever find this workspace.
  if (ws === dirname(flumeHome())) {
    err("flume: the home folder cannot be a workspace; run flume init in another folder");
    return 1;
  }
  // A second .flume here would hide the workspace above from everything in this folder (fl-twyb).
  const above = findWorkspace(dirname(ws));
  if (above) {
    err(`flume: already inside the workspace ${above}, nothing set up`);
    return 1;
  }
  // Writing into a file flume cannot read would lose the human's other settings.
  const broken = configProblem(ws);
  if (broken) {
    err(`flume: nothing set up: ${broken}; fix it and run flume init again`);
    return 1;
  }
  const taskRoot = root ?? readConfigRoot(ws) ?? findProject(ws)?.mainCheckout;
  if (!taskRoot) {
    err("flume: no task root: run flume init --root PATH, or run it inside a git repository");
    return 1;
  }
  if (!inRepo(taskRoot)) {
    err(`flume: the task root is not a git repository: ${taskRoot}`);
    return 1;
  }
  const hasYaml = existsSync(join(taskRoot, FLUME_YAML));
  let use = dir ?? DEFAULT_DIR;
  if (hasYaml) {
    try {
      use = readDir(taskRoot);
    } catch (e) {
      err(`flume: ${(e as Error).message}`);
      return 1;
    }
    if (dir !== undefined && dir !== use) {
      err(`flume: ${FLUME_YAML} in the task root already says dir: ${use}, not ${dir}`);
      return 1;
    }
  }
  // A new tasks repo starts its record of migrations (fl-n7wu); flume serve migrates any other.
  const base = join(taskRoot, use);
  const isNew = !hasYaml && !FLUME_NAMES.some((n) => existsSync(join(base, n)));
  if (workflow !== undefined && !isNew) {
    try {
      requireCurrentForm(taskRoot);
    } catch (e) {
      err(`flume: nothing set up: ${(e as Error).message}`);
      err("run flume init without --workflow, then flume serve, then flume init --workflow again");
      return 1;
    }
  }
  // The new flume.yaml, undefined when it stays as it is.
  let yaml: string | undefined = hasYaml ? undefined : `dir: ${use}\n`;
  if (workflow !== undefined) {
    const file = join(taskRoot, FLUME_YAML);
    const chosen = chooseWorkflow(yaml ?? readFileSync(file, "utf8"), workflow);
    if (typeof chosen === "object") {
      err(`flume: nothing set up: ${chosen.refused}`);
      return 1;
    }
    if (chosen !== undefined && hasYaml && hasChanges(taskRoot, FLUME_YAML)) {
      err(`flume: nothing set up: ${FLUME_YAML} has uncommitted changes; commit them first`);
      return 1;
    }
    yaml = chosen ?? yaml;
  }
  const nobody = yaml === undefined ? undefined : noIdentity(taskRoot);
  if (nobody !== undefined) {
    err(`flume: nothing set up: git has no name and email to commit with:\n${nobody}`);
    return 1;
  }
  ensureFlumeDir(ws);
  if (root) saveConfigRoot(ws, root);
  if (yaml !== undefined) {
    const file = join(taskRoot, FLUME_YAML);
    const before = hasYaml ? readFileSync(file, "utf8") : undefined;
    writeFileSync(file, yaml);
    const wrote = [FLUME_YAML];
    if (!hasYaml && isNew) {
      mkdirSync(base, { recursive: true });
      wrote.push(recordPath(taskRoot));
      writeFileSync(join(taskRoot, recordPath(taskRoot)), startText());
    }
    try {
      const paths = wrote.filter((p) => hasChanges(taskRoot, p));
      if (paths.length > 0) commitPaths(taskRoot, paths, "flume init: flume.yaml");
    } catch (e) {
      // Nothing is left half made, so that running init again starts over.
      if (before === undefined) for (const p of wrote) rmSync(join(taskRoot, p), { force: true });
      else writeFileSync(file, before);
      err(`flume: the commit failed: ${gitError(e)}`);
      return 1;
    }
  }
  // A tasks repo that may hold a project's code starts with pushing off, as a push would publish it
  // (fl-ecce): the workspace inside it, or a flume.yaml that was there and lists no projects (a clone
  // of a one-repo tasks repo).
  const code = inside(realpathSync(ws), realpathSync(taskRoot));
  const unlisted = hasYaml && !listsProjects(taskRoot);
  const push = hasPushSetting(ws) ? undefined : !code && !unlisted;
  if (push !== undefined) setConfig(ws, "push_tasks_repo", push);
  const out = (t: string) => process.stdout.write(`${t}\n`);
  out(`set up ${ws}`);
  if (push !== undefined) {
    const why = push
      ? "flume serve pushes the tasks repo"
      : code
        ? "the tasks repo also holds code, so flume serve does not push it"
        : "flume.yaml lists no projects, so the tasks repo may hold code and flume serve does not push it";
    out(`push_tasks_repo: ${push} in .flume/config.yaml: ${why}`);
  }
  if (workflow !== undefined) out(`workflow: ${workflow}, chosen in ${FLUME_YAML}`);
  out(`flume root ${use === "." ? taskRoot : join(taskRoot, use)}`);
  out(
    "next: flume project clone clones the projects in flume.yaml; run flume serve in this folder",
  );
  return 0;
}

/** The `flume init` command. */
export function initCommand(): Command {
  return new Command("init")
    .description("set up this workspace folder")
    .option("--root <path>", "the task root (a git repository)")
    .option("--dir <name>", "the folder for flume's files in the task root")
    .option(
      "--workflow <name>",
      "choose a built-in workflow in flume.yaml: standard, light or none",
    )
    .action(function (o) {
      return act(this, () => init(process.cwd(), o));
    });
}
