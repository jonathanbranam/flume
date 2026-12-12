import { existsSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Command } from "@commander-js/extra-typings";
import { flumeHome } from "../core/agents.ts";
import { commitPaths, findProject, gitError, hasChanges, inRepo, noIdentity } from "../core/git.ts";
import { DEFAULT_DIR, FLUME_YAML, readDir, validDir } from "../core/index.ts";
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
import { checkWorkflowName, existingTargets, installWorkflow } from "./workflow.ts";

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

/** Is `dir` the folder `repo` or one below it? */
const inside = (dir: string, repo: string): boolean => dir === repo || dir.startsWith(`${repo}/`);

/** `flume init`: set up the workspace folder and write flume.yaml in the tasks repo when missing. */
export function init(cwd: string, o: { root?: string; dir?: string; workflow?: string }): number {
  const root = o.root === undefined ? undefined : resolve(cwd, o.root);
  const dir = o.dir;
  if (dir !== undefined && !validDir(dir))
    throw new Usage(`--dir must be . or one plain folder name, not '${dir}'`);
  const { workflow } = o;
  if (workflow !== undefined) checkWorkflowName(workflow);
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
  if (workflow !== undefined) {
    // Refuse before anything is set up.
    const there = existingTargets(join(taskRoot, use), "workspace", workflow);
    if (there.length > 0) {
      err(`flume: already there, nothing set up: ${there.join(", ")}`);
      err(`to overwrite: run flume init, then flume workflow install ${workflow} --force`);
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
      err("run flume init without --workflow, then flume serve, then flume workflow install");
      return 1;
    }
  }
  const nobody = hasYaml ? undefined : noIdentity(taskRoot);
  if (nobody !== undefined) {
    err(`flume: nothing set up: git has no name and email to commit with:\n${nobody}`);
    return 1;
  }
  ensureFlumeDir(ws);
  if (root) saveConfigRoot(ws, root);
  if (!hasYaml) {
    writeFileSync(join(taskRoot, FLUME_YAML), `dir: ${use}\n`);
    const wrote = [FLUME_YAML];
    if (isNew) {
      mkdirSync(base, { recursive: true });
      wrote.push(recordPath(taskRoot));
      writeFileSync(join(taskRoot, recordPath(taskRoot)), startText());
    }
    try {
      const paths = wrote.filter((p) => hasChanges(taskRoot, p));
      if (paths.length > 0) commitPaths(taskRoot, paths, "flume init: flume.yaml");
    } catch (e) {
      // Nothing is left half made, so that running init again starts over.
      for (const p of wrote) rmSync(join(taskRoot, p), { force: true });
      err(`flume: the commit failed: ${gitError(e)}`);
      return 1;
    }
  }
  const installed =
    workflow === undefined ? [] : installWorkflow(taskRoot, workflow, undefined, false);
  if (!installed) return 1;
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
  for (const f of installed) out(`installed ${f}`);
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
    .option("--workflow <name>", "install a built-in workflow (flume workflow install --list)")
    .action(function (o) {
      return act(this, () => init(process.cwd(), o));
    });
}
