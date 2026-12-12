// The one way flume finds the task root (the tasks repo) from a folder (fl-87ym, fl-m5j7):
// the workspace of the folder (findWorkspace), its task root, then flume.yaml's dir: (readDir).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { findProject } from "../core/git.ts";
import { findWorkspace, NO_WORKSPACE, readConfigRoot } from "../daemon/index.ts";
import { requireCurrentForm } from "../migrations/format.ts";

/**
 * The task root of the workspace folder `ws`: the root its .flume/config.yaml names, else the main
 * checkout of the git repository it is in; undefined when neither.
 */
export function taskRootOf(ws: string): string | undefined {
  return readConfigRoot(ws) ?? findProject(ws)?.mainCheckout;
}

/**
 * The task root for a command that reads the files itself, from any folder of the workspace (the
 * same one flume serve uses there). Throws outside a workspace, with no task root, when
 * config.yaml names a folder that is not there, or when the files are not in the current form
 * (`anyForm`: not checked).
 */
export function findRoot(from: string, o: { anyForm?: boolean } = {}): string {
  const ws = findWorkspace(from);
  if (ws === undefined) throw new Error(NO_WORKSPACE);
  const root = taskRootOf(ws);
  if (root === undefined) throw new Error("no task root: run flume init --root PATH");
  if (!existsSync(root))
    throw new Error(`the root in ${join(ws, ".flume", "config.yaml")} is missing: ${root}`);
  if (!o.anyForm) requireCurrentForm(root);
  return root;
}
