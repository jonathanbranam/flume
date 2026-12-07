// The one way flume finds the task root (the tasks repo) from a folder (fl-87ym).
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { flumeHome } from "../core/agents.ts";
import { FLUME_YAML } from "../core/layout.ts";
import { findFlumeFolder, findProject, readConfigRoot } from "../daemon/index.ts";

/**
 * The task root of the workspace folder `ws`: the root its .flume/config.yaml names, else the main
 * checkout of the git repository it is in; undefined when neither.
 */
export function taskRootOf(ws: string): string | undefined {
  return readConfigRoot(ws) ?? findProject(ws)?.mainCheckout;
}

/** The nearest folder at or above `from` that holds flume.yaml or flume/tasks, else `from`. */
function enclosingRoot(from: string): string {
  let dir = resolve(from);
  for (;;) {
    if (existsSync(join(dir, FLUME_YAML)) || existsSync(join(dir, "flume", "tasks"))) return dir;
    const up = dirname(dir);
    if (up === dir) return resolve(from);
    dir = up;
  }
}

/**
 * The task root for a command that reads the files itself, from any folder of the workspace: that of
 * the nearest workspace at or above `from` (the same one flume serve uses there). Outside a
 * workspace, the enclosing tasks repo. Throws when config.yaml names a folder that is not there,
 * rather than reading nothing.
 */
export function findRoot(from: string): string {
  const ws = findFlumeFolder(from, flumeHome());
  const root = ws === undefined ? undefined : taskRootOf(ws);
  if (root === undefined) return enclosingRoot(from);
  if (!existsSync(root))
    throw new Error(
      `the root in ${join(ws as string, ".flume", "config.yaml")} is missing: ${root}`,
    );
  return root;
}
