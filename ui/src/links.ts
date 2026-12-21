import type { FileEntry, Kind } from "./api.ts";
import { baseName, dirName, fileAddress, folderAddress, joinPath } from "./paths.ts";

/** Where the links of one document lead: its repo, its path and the repo's files. */
export type Context = { repo: string; path: string; files: FileEntry[] };

export type Target =
  /** A page of this UI. */
  | { type: "page"; href: string }
  /** An image, which the browser shows by itself. */
  | { type: "image"; href: string }
  /** Another site. */
  | { type: "external"; href: string }
  /** A heading of this document. */
  | { type: "anchor"; href: string }
  /** Nothing that can be shown: the link is plain text. */
  | { type: "missing" };

const missing: Target = { type: "missing" };
const SCHEME = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

const kinds = (files: FileEntry[]) =>
  new Map<string, Kind>(files.map((file) => [file.path, file.kind]));

const toFile = (repo: string, path: string, kind: Kind, hash: string): Target => ({
  type: kind === "image" ? "image" : "page",
  href: fileAddress(repo, path) + hash,
});

const decoded = (text: string): string => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/** A Markdown link or image address: a URL, a relative path or a path from the repo's top. */
export function resolveLink(href: string, { repo, path, files }: Context): Target {
  if (href === "") return missing;
  if (SCHEME.test(href)) return { type: "external", href };
  if (href.startsWith("#")) return { type: "anchor", href };
  const at = href.indexOf("#");
  const hash = at < 0 ? "" : href.slice(at);
  const bare = decoded((at < 0 ? href : href.slice(0, at)).replace(/\?.*$/, ""));
  const known = kinds(files);
  // Relative to the document first, then from the repo's top (docs/design/x.md).
  const candidates = [joinPath(dirName(path), bare), joinPath("", bare)];
  for (const candidate of candidates) {
    if (candidate === null) continue;
    const kind = known.get(candidate);
    if (kind) return toFile(repo, candidate, kind, hash);
  }
  for (const candidate of candidates) {
    if (candidate === null) continue;
    if (candidate === "" || files.some((file) => file.path.startsWith(`${candidate}/`))) {
      return { type: "page", href: folderAddress(repo, candidate) };
    }
  }
  return missing;
}

/**
 * A wiki link's target: a path from the repo's top or from the document, with or without .md, or
 * the name of the only Markdown file of the repo that has it.
 */
export function resolveWiki(target: string, context: Context): Target {
  const { repo, path, files } = context;
  const at = target.indexOf("#");
  const hash = at < 0 ? "" : `#${slugify(target.slice(at + 1))}`;
  const name = (at < 0 ? target : target.slice(0, at)).trim();
  if (name === "") return hash ? { type: "anchor", href: hash } : missing;
  const known = kinds(files);
  for (const from of ["", dirName(path)]) {
    const joined = joinPath(from, name);
    if (joined === null) continue;
    for (const candidate of [joined, `${joined}.md`]) {
      const kind = known.get(candidate);
      if (kind) return toFile(repo, candidate, kind, hash);
    }
  }
  if (name.includes("/")) return missing;
  const wanted = name.toLowerCase().replace(/\.md$/, "");
  const named = files.filter(
    (file) =>
      file.kind === "markdown" && baseName(file.path).toLowerCase().replace(/\.md$/, "") === wanted,
  );
  const [only] = named;
  return only && named.length === 1 ? toFile(repo, only.path, only.kind, hash) : missing;
}

/** A heading's anchor, as GitHub makes it. */
export const slugify = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
