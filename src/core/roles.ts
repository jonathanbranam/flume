// The roles there are to choose (fl-qnvy): every roles/NAME.md of the layers documentFiles reads.
import { statSync } from "node:fs";
import { join } from "node:path";
import { listFiles, SHIPPED_DIR } from "./documents.ts";
import { flumeRoot } from "./layout.ts";
import { layerFolder, ownLayerFolders, packsFolder } from "./packs.ts";
import { SEGMENT_RE } from "./prime.ts";

export interface RoleRow {
  name: string;
  /** Where the role has a file, lowest first: base, workspace pack N, workspace, project pack N, project. */
  layers: string[];
}

/** The role names with a file in the folder `dir`/roles. */
const roleNames = (dir: string): string[] =>
  listFiles(join(dir, "roles"))
    .filter((f) => f.endsWith(".md") && statSync(join(dir, "roles", f)).isFile())
    .map((f) => f.slice(0, -3))
    .filter((n) => SEGMENT_RE.test(n));

/** The folders of the workspace ("") or a project's own layer, with what a role list calls each. */
const labelled = (root: string, project: string): { dir: string; label: string }[] => {
  const layer = project ? "project" : "workspace";
  return ownLayerFolders(root, project).map((f) => ({
    dir: join(flumeRoot(root), f),
    label:
      f === layerFolder(project)
        ? layer
        : `${layer} pack ${f.slice(packsFolder(project).length + 1)}`,
  }));
};

/** The roles available to `project` ("" the workspace), by name, as `flume prime --role` finds them. */
export function listRoles(root: string, project: string): RoleRow[] {
  const folders = [
    { dir: SHIPPED_DIR, label: "base" },
    ...labelled(root, ""),
    ...(project ? labelled(root, project) : []),
  ];
  const roles = new Map<string, string[]>();
  for (const { dir, label } of folders)
    for (const name of roleNames(dir)) roles.set(name, [...(roles.get(name) ?? []), label]);
  return [...roles]
    .map(([name, layers]) => ({ name, layers }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The roles a project's own layers (its packs and its folder) have a file for. */
export const ownRoleNames = (root: string, project: string): Set<string> =>
  new Set(labelled(root, project).flatMap(({ dir }) => roleNames(dir)));
