// The files of the workspace's repositories that the web UI can show (fl-vfyf): the one list of them.
// A file is shown only when its exact path is one git lists for the repo; no path is cleaned up.
import { closeSync, existsSync, openSync, readSync, realpathSync, statSync } from "node:fs";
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

/** The paths git does not ignore in `dir`: tracked files and new ones. Nothing under .git. */
export function repoPaths(dir: string): Set<string> {
  const out = git(dir, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"]);
  return new Set(out.split("\0").filter((p) => p !== ""));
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

function kindOf(file: string): Kind | undefined {
  const ext = extname(file).toLowerCase();
  if (ext in IMAGE_TYPES) return "image";
  if (ext !== "" && ext !== ".md" && !TEXT_EXTENSIONS.has(ext)) return undefined;
  if (!looksLikeText(file)) return undefined;
  return ext === ".md" ? "markdown" : "text";
}

/**
 * The file at `path` of the repo, when it can be shown. `dir` is the repo's real folder and `paths`
 * its list. A symbolic link (the file or a folder above it) counts only when it leads to a file of
 * the same list, and the file is then shown as that one.
 */
export function shownFile(dir: string, paths: Set<string>, path: string): Shown | undefined {
  if (!paths.has(path) || path.includes("\\")) return undefined;
  try {
    const file = realpathSync(join(dir, path));
    if (file !== join(dir, path)) {
      if (!file.startsWith(`${dir}${sep}`)) return undefined;
      if (!paths.has(file.slice(dir.length + 1).replaceAll(sep, "/"))) return undefined;
    }
    const stat = statSync(file);
    if (!stat.isFile()) return undefined;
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

/** Every file of the repo that can be shown, by path; hidden ones only when `withHidden` is true. */
export function shownFiles(dir: string, withHidden = false, paths = repoPaths(dir)): Shown[] {
  const listed = [...paths].filter((p) => withHidden || !isHidden(p));
  return listed.sort(byName).flatMap((p) => shownFile(dir, paths, p) ?? []);
}

/**
 * What the folder `folder` ("" is the top) holds: sub-folders with something to show under them and
 * files that can be shown, by name, without what is hidden below the folder itself. Undefined when it
 * is not a folder with anything to show, hidden or not.
 */
export function shownFolder(
  dir: string,
  folder: string,
  paths = repoPaths(dir),
): { folders: string[]; files: (Shown & { name: string })[] } | undefined {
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
    const shown = shownFile(dir, paths, p);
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

/** A text file's text, cut at TEXT_LIMIT bytes without splitting a character. */
export function readText(shown: Shown): { text: string; truncated: boolean } {
  const truncated = shown.size > TEXT_LIMIT;
  const bytes = readStart(shown.file, Math.min(shown.size, TEXT_LIMIT));
  // stream: true holds back the bytes of a character the cut went through.
  return { text: new TextDecoder().decode(bytes, { stream: truncated }), truncated };
}
