import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";
import { flumeRoot, rel } from "./layout.ts";
import { SEGMENT_RE } from "./prime.ts";

/** The file in a layer's packs/ folder that lists its packs; its order is the merge order. */
export const PACKS_YAML = "packs.yaml";

/** One entry of packs.yaml. Fields flume does not use are kept in the file, not here. */
export interface PackEntry {
  name: string;
  enabled: boolean;
  source?: string;
  path?: string;
  ref?: string;
  commit?: string;
  version?: string;
}

/** A layer folder of the flume root: "workspace" or "projects/P" (relative to the flume root). */
export const layerFolder = (project: string): string =>
  project ? `projects/${project}` : "workspace";

/** The folder holding a layer's packs, relative to the flume root. */
export const packsFolder = (project: string): string => `${layerFolder(project)}/packs`;

/** Absolute path of a layer's packs.yaml. */
export const packsFile = (root: string, project: string): string =>
  join(flumeRoot(root), packsFolder(project), PACKS_YAML);

/** What reading a packs.yaml found: the usable entries, and one message per problem. */
export interface PacksFile {
  entries: PackEntry[];
  problems: string[];
}

const TEXT_FIELDS = ["source", "path", "ref", "commit", "version"] as const;

/** Read a layer's packs.yaml. A missing file is an empty list; a bad entry is skipped and reported. */
export function readPacks(root: string, project: string): PacksFile {
  const file = packsFile(root, project);
  const out: PacksFile = { entries: [], problems: [] };
  if (!existsSync(file)) return out;
  const doc = parseDocument(readFileSync(file, "utf8"), { schema: "failsafe" });
  if (doc.errors.length > 0) {
    out.problems.push(`not parsable: ${doc.errors[0]?.message}`);
    return out;
  }
  const top = doc.toJS();
  if (top === null || top === undefined) return out;
  if (typeof top !== "object" || Array.isArray(top)) {
    out.problems.push("is not a set of fields with a packs list");
    return out;
  }
  const list = (top as Record<string, unknown>).packs;
  if (list === undefined || list === null) return out;
  if (!Array.isArray(list)) {
    out.problems.push("packs is not a list");
    return out;
  }
  const seen = new Set<string>();
  list.forEach((raw, i) => {
    const at = `entry ${i + 1}`;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
      out.problems.push(`${at} is not a set of fields`);
      return;
    }
    const r = raw as Record<string, unknown>;
    if (typeof r.name !== "string" || r.name === "") {
      out.problems.push(`${at} has no name`);
      return;
    }
    if (!SEGMENT_RE.test(r.name)) {
      out.problems.push(`${at}: name '${r.name}' is not a plain name`);
      return;
    }
    if (seen.has(r.name)) {
      out.problems.push(`${at}: name '${r.name}' is listed twice`);
      return;
    }
    seen.add(r.name);
    let enabled = true;
    if (r.enabled !== undefined) {
      if (r.enabled !== "true" && r.enabled !== "false") {
        out.problems.push(`pack '${r.name}': enabled must be true or false`);
        return;
      }
      enabled = r.enabled === "true";
    }
    const e: PackEntry = { name: r.name, enabled };
    for (const k of TEXT_FIELDS) if (typeof r[k] === "string") e[k] = r[k];
    out.entries.push(e);
  });
  return out;
}

/** The names of the pack folders on disk in a layer's packs/ folder, sorted. */
export function packFolders(root: string, project: string): string[] {
  const dir = join(flumeRoot(root), packsFolder(project));
  try {
    return readdirSync(dir)
      .filter((n) => statSync(join(dir, n)).isDirectory())
      .sort();
  } catch {
    return [];
  }
}

/**
 * The folders that make up one layer, lowest first, relative to the flume root: the layer's enabled
 * packs that have a folder, in packs.yaml order, then the layer folder itself.
 */
export function ownLayerFolders(root: string, project: string): string[] {
  const folders = new Set(packFolders(root, project));
  const packs = readPacks(root, project)
    .entries.filter((e) => e.enabled && folders.has(e.name))
    .map((e) => `${packsFolder(project)}/${e.name}`);
  return [...packs, layerFolder(project)];
}

/**
 * Every layer folder above the base for `project` (or the workspace when ""), lowest first:
 * workspace packs, workspace, project packs, project.
 */
export const chainFolders = (root: string, project: string): string[] => [
  ...ownLayerFolders(root, ""),
  ...(project ? ownLayerFolders(root, project) : []),
];

/** What one pack looks like in `flume pack list`. */
export interface PackRow extends PackEntry {
  /** "workspace" or "project P". */
  layer: string;
  /** ok, or unlisted (a folder packs.yaml does not list), or missing (an entry with no folder). */
  status: "ok" | "unlisted" | "missing";
}

/** The installed packs of the workspace layer, and of `project`'s when given, in order. */
export function listPacks(root: string, projects: string[]): PackRow[] {
  const rows: PackRow[] = [];
  for (const project of ["", ...projects]) {
    const layer = project ? `project ${project}` : "workspace";
    const { entries } = readPacks(root, project);
    const folders = new Set(packFolders(root, project));
    for (const e of entries)
      rows.push({ layer, ...e, status: folders.has(e.name) ? "ok" : "missing" });
    const listed = new Set(entries.map((e) => e.name));
    for (const f of folders)
      if (!listed.has(f)) rows.push({ layer, name: f, enabled: false, status: "unlisted" });
  }
  return rows;
}

/** One problem per fault in the packs of one layer, as `flume check` reports them. */
export function checkLayerPacks(
  root: string,
  project: string,
): { path: string; message: string }[] {
  const out: { path: string; message: string }[] = [];
  const file = rel(root, packsFolder(project), PACKS_YAML);
  const folderPath = (n: string) => rel(root, packsFolder(project), n);
  const { entries, problems } = readPacks(root, project);
  for (const message of problems) out.push({ path: file, message });
  const folders = new Set(packFolders(root, project));
  for (const e of entries)
    if (!folders.has(e.name))
      out.push({
        path: file,
        message: `pack '${e.name}' is listed but has no folder ${folderPath(e.name)}`,
      });
  const listed = new Set(entries.map((e) => e.name));
  for (const f of folders)
    if (!listed.has(f))
      out.push({
        path: folderPath(f),
        message: `pack folder is not listed in ${file}; add it there or delete the folder`,
      });
  return out;
}
