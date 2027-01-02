// The files of the workspace's repositories that the web UI can show (fl-vfyf): the one list of them.
// A file is shown only when its exact path is one git lists for the repo; no path is cleaned up.
import {
  closeSync,
  type Dirent,
  existsSync,
  openSync,
  readdirSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs";
import { basename, extname, join, sep } from "node:path";
import { git } from "./git.ts";
import { readProjects, validProjectName } from "./projects.ts";

/** Images, by extension, with the type each is sent as. */
export const IMAGE_TYPES: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

/** The extensions shown as plain text; add a type here. A file with no extension is shown too. */
const TEXT_EXTENSIONS = new Set(
  (
    "txt log yaml yml json jsonl csv tsv toml ini cfg conf properties xml " +
    "ts tsx mts cts js jsx mjs cjs py sh bash zsh css scss html htm sql " +
    "go rs java scala kt rb c h cpp hpp lua swift php tf proto graphql vim lock diff patch"
  )
    .split(" ")
    .map((e) => `.${e}`),
);

/** The most of a text file that is sent. */
export const TEXT_LIMIT = 1024 * 1024;

export type Kind = "markdown" | "text" | "image";

export interface Repo {
  name: string;
  kind: "root" | "project";
  dir: string;
}

export interface Shown {
  /** Relative to the repo, with / separators. */
  path: string;
  kind: Kind;
  /** The file to read: the real one, behind any symbolic link. */
  file: string;
  size: number;
  /** When it last changed on disk, ISO 8601 UTC. */
  changed: string;
}

/** The flume root, then each project of its flume.yaml that is a repository in the workspace. */
export function listRepos(root: string, workspace: string | undefined): Repo[] {
  const repos: Repo[] = [{ name: basename(root), kind: "root", dir: realpathSync(root) }];
  if (!workspace) return repos;
  for (const { name } of readProjects(root)) {
    const at = join(workspace, name);
    if (!validProjectName(name) || !existsSync(join(at, ".git"))) continue;
    const dir = realpathSync(at);
    if (repos.some((r) => r.name === name || r.dir === dir)) continue;
    repos.push({ name, kind: "project", dir });
  }
  return repos;
}

/** Lists the paths git does not ignore in a folder: tracked files and new ones. Nothing under .git. */
export const LIST_ARGS = ["ls-files", "-z", "--cached", "--others", "--exclude-standard"];

/** The paths in what git printed for LIST_ARGS. */
export const pathsIn = (out: string) => new Set(out.split("\0").filter((p) => p !== ""));

/** More than this of paths may not fit on a command line. */
const PATHS_LIMIT = 100_000;

/**
 * The paths git does not ignore in `dir`. With `only`, git looks at those files and folders alone, in
 * as many calls as it takes to fit them on a command line.
 */
export function repoPaths(dir: string, only?: string[]): Set<string> {
  if (!only) return pathsIn(git(dir, LIST_ARGS));
  const found = new Set<string>();
  // With no path after the --, git would list everything.
  for (let from = 0; from < only.length; ) {
    let to = from;
    let size = 0;
    do size += Buffer.byteLength(only[to++] as string) + 1;
    while (to < only.length && size + Buffer.byteLength(only[to] as string) < PATHS_LIMIT);
    const args = ["--literal-pathspecs", ...LIST_ARGS, "--", ...only.slice(from, to)];
    for (const path of pathsIn(git(dir, args))) found.add(path);
    from = to;
  }
  return found;
}

/** Whether the file starts like text: no NUL byte in its first 8 KB. */
function looksLikeText(file: string): boolean {
  const start = readStart(file, 8192);
  return !start.includes(0);
}

function readStart(file: string, length: number): Buffer {
  const buffer = Buffer.alloc(length);
  const fd = openSync(file, "r");
  try {
    let got = 0;
    while (got < length) {
      const n = readSync(fd, buffer, got, length - got, got);
      if (n === 0) break;
      got += n;
    }
    return buffer.subarray(0, got);
  } finally {
    closeSync(fd);
  }
}

/** The kind a file's name alone gives it; undefined when it cannot be shown. */
function kindByName(file: string): Kind | undefined {
  const ext = extname(file).toLowerCase();
  if (ext in IMAGE_TYPES) return "image";
  if (ext === ".md") return "markdown";
  return ext === "" || TEXT_EXTENSIONS.has(ext) ? "text" : undefined;
}

function kindOf(file: string): Kind | undefined {
  const kind = kindByName(file);
  return kind === undefined || kind === "image" || looksLikeText(file) ? kind : undefined;
}

/** The path in the repo of the real file `file`; undefined when it is outside. */
export const within = (dir: string, file: string): string | undefined =>
  file.startsWith(`${dir}${sep}`) ? file.slice(dir.length + 1).replaceAll(sep, "/") : undefined;

/**
 * The file at `path` of the repo, when it can be shown. `dir` is the repo's real folder and `paths`
 * its list. A symbolic link (the file or a folder above it) counts only when it leads to a file of
 * the same list, and the file is then shown as that one. Files of the repo that links lead to and
 * the list does not hold are added to `missing`.
 */
export function shownFile(
  dir: string,
  paths: Set<string>,
  path: string,
  missing?: Set<string>,
): Shown | undefined {
  if (!paths.has(path) || path.includes("\\")) return undefined;
  try {
    const file = realpathSync(join(dir, path));
    const real = within(dir, file);
    if (real === undefined) return undefined;
    const stat = statSync(file);
    if (!stat.isFile()) return undefined;
    if (real !== path && !paths.has(real)) {
      missing?.add(real);
      return undefined;
    }
    const kind = kindOf(file);
    return kind && { path, kind, file, size: stat.size, changed: stat.mtime.toISOString() };
  } catch {
    // Deleted and not yet committed, a broken link, or a file that cannot be read.
    return undefined;
  }
}

/** Whether a name in the path starts with a dot: left out of the lists, and still opened by its address. */
export const isHidden = (path: string) => path.split("/").some((name) => name.startsWith("."));

const byName = (a: string, b: string) => a.localeCompare(b);

/** The paths of the list that the lists of the web UI may hold, by name. */
export const listedPaths = (paths: Set<string>): string[] =>
  [...paths].filter((p) => !isHidden(p)).sort(byName);

export interface ShownFolder {
  folders: string[];
  files: (Shown & { name: string })[];
}

/**
 * What the folder `folder` ("" is the top) holds: sub-folders with something to show under them and
 * files that can be shown, by name, without what is hidden below the folder itself. Undefined when it
 * is not a folder with anything to show, hidden or not.
 */
export function shownFolder(
  dir: string,
  folder: string,
  paths: Set<string>,
  missing?: Set<string>,
): ShownFolder | undefined {
  const prefix = folder === "" ? "" : `${folder}/`;
  const files: (Shown & { name: string })[] = [];
  const folders = new Set<string>();
  let exists = folder === "";
  for (const p of paths) {
    if (!p.startsWith(prefix)) continue;
    const rest = p.slice(prefix.length);
    const slash = rest.indexOf("/");
    if (slash === 0) continue;
    const name = slash < 0 ? rest : rest.slice(0, slash);
    // A nested repository is listed as "folder/", with no name after it: nothing to show.
    if (name === "" || (slash >= 0 && folders.has(name))) continue;
    const hidden = isHidden(rest);
    if (hidden && exists) continue;
    const shown = shownFile(dir, paths, p, missing);
    if (!shown) continue;
    exists = true;
    if (hidden) continue;
    if (slash < 0) files.push({ ...shown, name });
    else folders.add(name);
  }
  if (!exists) return undefined;
  return {
    folders: [...folders].sort(byName),
    files: files.sort((a, b) => byName(a.name, b.name)),
  };
}

/** Whether git can list `path` as it is written: names with / between them, none of them . or .. */
export const isPlain = (path: string) =>
  !/[\\\0]/.test(path) && path.split("/").every((n) => n !== "" && n !== "." && n !== "..");

/** What is on disk at `path`, and the path of the real file, when that is in the repo. */
function onDisk(dir: string, path: string): { is: "file" | "folder"; asks: string[] } | undefined {
  if (!isPlain(path)) return undefined;
  try {
    const file = realpathSync(join(dir, path));
    const stat = statSync(file);
    const real = within(dir, file);
    if (stat.isDirectory()) return { is: "folder", asks: [path] };
    if (!stat.isFile() || real === undefined) return undefined;
    return { is: "file", asks: real === path ? [path] : [path, real] };
  } catch {
    return undefined;
  }
}

/**
 * What `look` finds in `paths`. When links led it to files that the list does not hold, git is asked
 * about all of those at once, and it looks again.
 */
function following<T>(
  dir: string,
  paths: Set<string>,
  look: (paths: Set<string>, missing?: Set<string>) => T,
): T {
  const missing = new Set<string>();
  const found = look(paths, missing);
  if (missing.size === 0) return found;
  return look(new Set([...paths, ...repoPaths(dir, [...missing])]));
}

/** Those of the files at `paths` that can be shown, by path. Git is asked about all of them at once. */
export function filesAt(dir: string, paths: string[]): Map<string, Shown> {
  const files = paths.flatMap((path) => {
    const at = onDisk(dir, path);
    return at?.is === "file" ? [{ path, asks: at.asks }] : [];
  });
  const listed = repoPaths(dir, [...new Set(files.flatMap(({ asks }) => asks))]);
  return new Map(
    files.flatMap(({ path }) => {
      const shown = shownFile(dir, listed, path);
      return shown ? [[path, shown] as const] : [];
    }),
  );
}

/** The file at `path`, when it can be shown. Git is asked about that path only. */
export const fileAt = (dir: string, path: string): Shown | undefined =>
  filesAt(dir, [path]).get(path);

/** The most names that are looked at to find a folder's sample. */
const SAMPLE_LIMIT = 200;

/**
 * One file that stands for the sub-folder `folder`: the first, level by level and by name, that is
 * not hidden, is no link and can be shown by its name. Git may still ignore it. Undefined when none
 * is among the first names.
 */
export function sampleOf(dir: string, folder: string): string | undefined {
  const level = [folder];
  let left = SAMPLE_LIMIT;
  // The sub-folders found are added to the end, so a level is done before the next one.
  for (const at of level) {
    let entries: Dirent[];
    try {
      entries = readdirSync(join(dir, at), { withFileTypes: true });
    } catch {
      continue; // Gone meanwhile, or not ours to read.
    }
    for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (left-- === 0) return undefined;
      if (isHidden(entry.name)) continue;
      const path = `${at}/${entry.name}`;
      if (entry.isDirectory()) level.push(path);
      else if (entry.isFile() && kindByName(path)) return path;
    }
  }
  return undefined;
}

/**
 * What the top folder holds, without a list of the whole repo: git is asked about the top's own
 * files and a sample of each sub-folder, and then about the sub-folders whose sample does not show
 * that there is something in them.
 */
function topFolder(dir: string): ShownFolder | undefined {
  const own: string[] = [];
  const samples = new Map<string, string | undefined>();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (isHidden(entry.name)) continue;
    if (entry.isDirectory()) samples.set(entry.name, sampleOf(dir, entry.name));
    else own.push(...(onDisk(dir, entry.name)?.asks ?? []));
  }
  const sampled = [...samples.values()].filter((path) => path !== undefined);
  const paths = repoPaths(dir, [...new Set([...own, ...sampled])]);
  const unsure = [...samples].flatMap(([folder, path]) =>
    path !== undefined && shownFile(dir, paths, path) ? [] : [folder],
  );
  for (const path of repoPaths(dir, unsure)) paths.add(path);
  return following(dir, paths, (all, missing) => shownFolder(dir, "", all, missing));
}

/** What the folder at `path` ("" is the top) holds, as shownFolder. Git looks only under it. */
export function folderAt(dir: string, path: string): ShownFolder | undefined {
  if (path === "") return topFolder(dir);
  if (onDisk(dir, path)?.is !== "folder") return undefined;
  return following(dir, repoPaths(dir, [path]), (paths, missing) =>
    shownFolder(dir, path, paths, missing),
  );
}

const bareName = (path: string) => basename(path).toLowerCase().replace(/\.md$/, "");

/** Git's pattern for a Markdown file of that name in any folder: it may find more, never less. */
function namePattern(name: string): string {
  // Git folds the case of English letters only.
  const glob = bareName(name)
    .replace(/[*?[\]]/g, "\\$&")
    .replace(/\P{ASCII}+/gu, "*");
  return `:(icase,glob)**/${glob}.md`;
}

export interface Lookup {
  files: { path: string; kind: Kind }[];
  folders: string[];
}

/**
 * Which of `paths` can be shown, as a file or as a folder with something to show under it, and every
 * Markdown file with one of `names`; hidden ones too. One call of git for all of them.
 */
export function lookup(dir: string, paths: string[], names: string[]): Lookup {
  const asked = new Map(
    [...new Set(paths)].flatMap((path) => {
      const at = onDisk(dir, path);
      return at ? [[path, at] as const] : [];
    }),
  );
  const wanted = names.filter((n) => n !== "" && !/[/\\\0]/.test(n));
  const specs = [
    ...[...asked.values()].flatMap((at) => at.asks.map((p) => `:(literal)${p}`)),
    ...wanted.map(namePattern),
  ];
  if (specs.length === 0) return { files: [], folders: [] };
  const bare = new Set(wanted.map(bareName));
  return following(dir, pathsIn(git(dir, [...LIST_ARGS, "--", ...specs])), (listed, missing) => {
    const all = [...listed];
    const named = all.filter((p) => /\.md$/i.test(p) && bare.has(bareName(p)));
    const files = [...new Set([...asked.keys(), ...named])].flatMap((path) => {
      const shown = shownFile(dir, listed, path, missing);
      // A name.md that links to a file of another kind is no Markdown file.
      if (!shown || (!asked.has(path) && shown.kind !== "markdown")) return [];
      return [{ path, kind: shown.kind }];
    });
    const holds = (folder: string) =>
      all.some((p) => p.startsWith(`${folder}/`) && shownFile(dir, listed, p, missing));
    const folders = [...asked].flatMap(([path, at]) =>
      at.is === "folder" && holds(path) ? [path] : [],
    );
    return { files, folders };
  });
}

/** A text file's text, cut at TEXT_LIMIT bytes without splitting a character. */
export function readText(shown: Shown): { text: string; truncated: boolean } {
  const truncated = shown.size > TEXT_LIMIT;
  const bytes = readStart(shown.file, Math.min(shown.size, TEXT_LIMIT));
  // stream: true holds back the bytes of a character the cut went through.
  return { text: new TextDecoder().decode(bytes, { stream: truncated }), truncated };
}
