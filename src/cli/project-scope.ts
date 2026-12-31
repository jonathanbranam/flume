// Which project a command works on (fl-zc33, fl-r868): one order for every command.
import { existsSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";
import { readEntry } from "../core/agents.ts";
import { findProject } from "../core/git.ts";
import { FLUME_YAML } from "../core/layout.ts";
import { type ProjectEntry, readProjects } from "../core/projects.ts";
import { findWorkspace } from "../daemon/index.ts";
import { requireCurrentForm } from "../migrations/format.ts";
import { ScopeError, Usage } from "./program.ts";
import { taskRootOf } from "./root.ts";

const real = (p: string) => {
  try {
    return realpathSync(p);
  } catch {
    return undefined;
  }
};

/**
 * The project whose folder `cwd` is in: its repository <ws>/<name>, a folder inside it, or a git
 * worktree of it; undefined elsewhere. The repository git names wins over the path, so a worktree
 * of one project kept inside another's folder counts as its own.
 */
export function projectOfFolder(
  ws: string,
  projects: ProjectEntry[],
  cwd: string,
): string | undefined {
  const dirs = projects.flatMap((p) => {
    const dir = real(join(ws, p.name));
    return dir === undefined ? [] : [{ name: p.name, dir }];
  });
  const main = findProject(cwd)?.mainCheckout;
  const here = real(cwd) as string;
  return (
    dirs.find((d) => main !== undefined && real(main) === d.dir) ??
    dirs.find((d) => here === d.dir || here.startsWith(`${d.dir}${sep}`))
  )?.name;
}

/**
 * The projects flume.yaml names, read from the task root of the workspace of `cwd`, else from
 * `root` (the daemon's, when FLUME_URL is set outside any workspace); undefined with neither.
 */
export function registeredProjects(cwd: string, root?: string): ProjectEntry[] | undefined {
  const ws = findWorkspace(cwd);
  const taskRoot = ws ? taskRootOf(ws) : root;
  if (taskRoot === undefined || !existsSync(taskRoot)) return undefined;
  try {
    requireCurrentForm(taskRoot);
    return readProjects(taskRoot);
  } catch (e) {
    throw new ScopeError((e as Error).message);
  }
}

export interface ScopeOptions {
  /** --project */
  project?: string;
  /** --workspace */
  workspace?: boolean;
  /** The agent whose registered project is the fallback (--name); else $AGENT_NAME. */
  agent?: string;
  /** The task root to read flume.yaml from when `cwd` is in no workspace. */
  root?: string;
  /**
   * Set by a command that changes things, to the flag it offers beside --project: it then refuses
   * an agent's saved project that flume.yaml does not name (the registry is shared by workspaces).
   */
  changes?: "--workspace" | "--all-projects";
}

/**
 * The project a command works on, "" for the workspace. In order: --project (or --workspace); the
 * project of the folder `cwd`; a flume agent's registered project; the workspace. --project must
 * name a project of flume.yaml when there is a flume.yaml to read, and so must the registered
 * project for a command that changes things.
 */
export function currentProject(cwd: string, o: ScopeOptions = {}): string {
  if (o.workspace && o.project !== undefined)
    throw new Usage("use --project or --workspace, not both");
  if (o.workspace) return "";
  const projects = registeredProjects(cwd, o.root);
  if (o.project !== undefined) {
    if (projects !== undefined && !projects.some((p) => p.name === o.project))
      throw new ScopeError(`no project ${o.project} in flume.yaml`);
    return o.project;
  }
  const ws = findWorkspace(cwd);
  const here = ws && projects ? projectOfFolder(ws, projects, cwd) : undefined;
  if (here !== undefined) return here;
  const agent = o.agent ?? process.env.AGENT_NAME;
  const saved = (agent ? readEntry(agent)?.project : undefined) ?? "";
  if (saved && o.changes && projects && !projects.some((p) => p.name === saved)) {
    const taskRoot = ws ? taskRootOf(ws) : o.root;
    if (taskRoot !== undefined && existsSync(join(taskRoot, FLUME_YAML)))
      throw new ScopeError(
        `agent ${agent}'s saved project ${saved} is not in flume.yaml; use --project or ${o.changes}`,
      );
  }
  return saved;
}

/** --all-projects with --project is a usage error (exit 2). */
export function notBoth(o: { project?: string; allProjects?: boolean }): void {
  if (o.allProjects && o.project !== undefined)
    throw new Usage("use --project or --all-projects, not both");
}

const ORDER =
  "the project whose folder you are in (its repository, a folder in it, or a git worktree of it), else a flume agent's registered project ($AGENT_NAME)";

/** The --help paragraph that states a command's default project. */
export const defaultHelp = (otherwise = "the workspace", workspaceFlag = false): string =>
  `\nWithout --project the project is ${ORDER}, else ${otherwise}.${
    workspaceFlag ? "\n--workspace means the workspace, from inside a project's folder too." : ""
  }`;

export const WORKSPACE_OPTION = [
  "--workspace",
  "the workspace, not the current folder's project",
] as const;
