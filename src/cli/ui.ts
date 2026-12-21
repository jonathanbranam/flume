// `flume ui` (fl-zudr): the web UI's addresses. Spec: design/specs/cli.md. Which files have one, and
// the address itself, are part 1's (core/showable.ts, daemon/record.ts).
import { existsSync, realpathSync, statSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { Command } from "@commander-js/extra-typings";
import { listRepos, type Repo, repoPaths, shownFile, shownFolder } from "../core/showable.ts";
import {
  daemonPort,
  findWorkspace,
  liveDaemon,
  NO_WORKSPACE,
  uiAddress,
  uiUrlSetting,
} from "../daemon/index.ts";
import { act } from "./program.ts";
import { taskRootOf } from "./root.ts";

/**
 * What flume serve and flume doctor say of the address set for the UI: the one to open (null when
 * ui_url is unset or cannot be read) and what is wrong with the settings.
 */
export function uiNotes(ws: string | undefined): { address: string | null; problems: string[] } {
  const setting = uiUrlSetting(ws);
  if (setting.problem) return { address: null, problems: [setting.problem] };
  if (!setting.url) return { address: null, problems: [] };
  const { port, problem } = daemonPort(ws);
  const unset =
    "ui_url is set and daemon_port is not: set daemon_port in .flume/config.yaml, so the daemon always listens on the same port";
  return {
    address: `${uiAddress(ws)}/docs`,
    problems: port === undefined ? [problem ?? unset] : [],
  };
}

interface Place {
  repo: Repo;
  /** Inside the repo, with / separators; "" is its top. */
  path: string;
}

/**
 * The repos `target` lies in, the nearest first: under the path as given, then under the one its
 * symbolic links lead to. One repo can be inside another, so the caller takes the one that shows it.
 */
function places(repos: Repo[], target: string): Place[] {
  const found: Place[] = [];
  for (const at of [target, realpathSync(target)]) {
    for (let dir = at; ; dir = dirname(dir)) {
      const real = realpathSync(dir);
      const repo = repos.find((r) => r.dir === real);
      if (repo) found.push({ repo, path: relative(dir, at).split(sep).join("/") });
      if (dirname(dir) === dir) break;
    }
  }
  return found;
}

/** The address below /docs of the file or folder `target`, or why the UI does not show it. */
function docsPath(
  repos: Repo[],
  ws: string,
  target: string,
): { path: string } | { problem: string } {
  if (!existsSync(target)) return { problem: `no such file or folder: ${target}` };
  const folder = statSync(target).isDirectory();
  const found = places(repos, target);
  for (const { repo, path } of found) {
    const paths = repoPaths(repo.dir);
    const shown = folder
      ? path === "" || shownFolder(repo.dir, path, paths)
      : shownFile(repo.dir, paths, path);
    if (!shown) continue;
    const names = path === "" ? [repo.name] : [repo.name, ...path.split("/")];
    return { path: `/${names.map(encodeURIComponent).join("/")}${folder ? "/" : ""}` };
  }
  const nearest = found[0];
  if (!nearest) {
    const inside = realpathSync(target).startsWith(`${realpathSync(ws)}${sep}`);
    return {
      problem:
        inside || realpathSync(target) === realpathSync(ws)
          ? `the web UI does not show ${target}: it is not in the flume root or a project of flume.yaml`
          : `outside the workspace: ${target}`,
    };
  }
  const { repo, path } = nearest;
  const why = path.split("/").includes(".git")
    ? "nothing under .git is shown"
    : folder
      ? "the folder holds no file it shows"
      : !repoPaths(repo.dir).has(path)
        ? "git does not list it: it is ignored, or it is in another repository"
        : "it is not Markdown, a text file or an image, or it links to a file that is not shown";
  return { problem: `the web UI does not show ${target}: ${why}` };
}

/** `flume ui link [path]`: print the address of a file or folder; reads only. */
export async function link(cwd: string, path: string | undefined, json: boolean): Promise<number> {
  const fail = (message: string) => {
    process.stderr.write(`flume: ${message}\n`);
    return 1;
  };
  const ws = findWorkspace(cwd);
  if (!ws) return fail(NO_WORKSPACE);
  const { problem } = uiUrlSetting(ws);
  if (problem) return fail(problem);

  let below = "";
  if (path !== undefined) {
    const root = taskRootOf(ws);
    if (!root) return fail("no task root: run flume init --root PATH");
    let found: ReturnType<typeof docsPath>;
    try {
      found = docsPath(listRepos(root, ws), ws, resolve(cwd, path));
    } catch (e) {
      return fail((e as Error).message);
    }
    if ("problem" in found) return fail(found.problem);
    below = found.path;
  }

  const address = uiAddress(ws) ?? (await liveDaemon(cwd))?.url;
  if (!address)
    return fail(
      "no address is configured for the web UI and no daemon is running: set ui_url in .flume/config.yaml, or ask the human to run flume serve",
    );
  const url = `${address}/docs${below}`;
  process.stdout.write(json ? `${JSON.stringify({ url })}\n` : `${url}\n`);
  return 0;
}

export function uiCommand(): Command {
  const linkCmd = new Command("link")
    .description(
      "print the web UI's address of a file or folder, to give to the human; with no path, of its home page. Not project-scoped",
    )
    .argument("[path]", "a file or folder of the workspace, from here or absolute")
    .option("--json", 'print JSON: {"url": "..."}')
    .addHelpText(
      "after",
      "\nThe address starts with ui_url of .flume/config.yaml (with daemon_port when it names no port), else with the running daemon's on this computer. flume help web says how the UI is reached.",
    )
    .action(function (path, o) {
      return act(this, () => link(process.cwd(), path, o.json === true));
    });
  return new Command("ui").description("the web UI's commands").addCommand(linkCmd);
}
