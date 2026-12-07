// Which project's tasks flume task list shows (fl-zc33).
import { realpathSync } from "node:fs";
import { join, sep } from "node:path";
import type { ProjectEntry } from "../core/index.ts";
import { findProject } from "../daemon/index.ts";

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
