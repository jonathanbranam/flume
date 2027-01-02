import type { Kind, Lookup } from "./api.ts";
import { baseName, dirName, fileAddress, folderAddress, joinPath } from "./paths.ts";

/** Where the links of one document lead: its repo, its path and what its links ask about. */
export type Context = {
  repo: string;
  path: string;
  found: Lookup;
  /** For a text shown outside its own page: where its full document is, "" when there is none. */
  full?: string;
};

/** What a link has to ask the daemon about: paths, and the name of a Markdown file anywhere. */
export type Asks = { paths: string[]; name?: string };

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

/** A heading of the document itself: on this page, in the full document, or nowhere. */
function toHeading(hash: string, { full }: Context): Target {
  if (full === undefined) return { type: "anchor", href: hash };
  return full === "" ? missing : { type: "page", href: full + hash };
}

const SCHEME = /^([a-z][a-z0-9+.-]*:|\/\/)/i;

const toFile = (repo: string, path: string, kind: Kind, hash: string): Target => ({
  type: kind === "image" ? "image" : "page",
  href: fileAddress(repo, path) + hash,
});

const decodedPart = (part: string): string => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

/** Each part by itself, so that an address as written and as the page encodes it give the same. */
const decoded = (text: string): string => text.replace(/(?:%[0-9a-f]{2})+/gi, decodedPart);

const kindOf = (found: Lookup, path: string): Kind | undefined =>
  found.files.find((file) => file.path === path)?.kind;

const known = (paths: (string | null)[]): string[] => [
  ...new Set(paths.filter((path) => path !== null)),
];

/** The paths a link may mean, the first that is there first, and its #heading; none for a URL. */
function linkPaths(href: string, path: string): { paths: string[]; hash: string } | undefined {
  if (href === "" || href.startsWith("#") || SCHEME.test(href)) return undefined;
  const at = href.indexOf("#");
  const bare = decoded((at < 0 ? href : href.slice(0, at)).replace(/\?.*$/, ""));
  // Relative to the document first, then from the repo's top (docs/design/x.md).
  const paths = known([joinPath(dirName(path), bare), joinPath("", bare)]);
  return { paths, hash: at < 0 ? "" : href.slice(at) };
}

/** The paths a wiki link may mean, and its name when that may be of a file anywhere ("": none given). */
function wikiPaths(target: string, path: string): { paths: string[]; name?: string; hash: string } {
  const at = target.indexOf("#");
  const hash = at < 0 ? "" : `#${slugify(target.slice(at + 1))}`;
  const name = (at < 0 ? target : target.slice(0, at)).trim();
  if (name === "") return { paths: [], name, hash };
  const joined = known([joinPath("", name), joinPath(dirName(path), name)]);
  const paths = known(joined.flatMap((one) => [one, `${one}.md`]));
  return name.includes("/") ? { paths, hash } : { paths, name, hash };
}

const notTop = (paths: string[]) => paths.filter((path) => path !== "");

/** What resolveLink has to know of the repo for this link; undefined when nothing. */
export function linkAsks(href: string, path: string): Asks | undefined {
  const link = linkPaths(href, path);
  return link && { paths: notTop(link.paths) };
}

/** What resolveWiki has to know of the repo for this target. */
export function wikiAsks(target: string, path: string): Asks {
  const { paths, name } = wikiPaths(target, path);
  return name ? { paths: notTop(paths), name } : { paths: notTop(paths) };
}

/** A Markdown link or image address: a URL, a relative path or a path from the repo's top. */
export function resolveLink(href: string, context: Context): Target {
  const { repo, path, found } = context;
  if (href === "") return missing;
  if (SCHEME.test(href)) return { type: "external", href };
  if (href.startsWith("#")) return toHeading(href, context);
  const link = linkPaths(href, path);
  if (!link) return missing;
  for (const candidate of link.paths) {
    const kind = kindOf(found, candidate);
    if (kind) return toFile(repo, candidate, kind, link.hash);
  }
  for (const candidate of link.paths) {
    if (candidate === "" || found.folders.includes(candidate)) {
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
  const { repo, path, found } = context;
  const { paths, name, hash } = wikiPaths(target, path);
  if (name === "") return hash ? toHeading(hash, context) : missing;
  for (const candidate of paths) {
    const kind = kindOf(found, candidate);
    if (kind) return toFile(repo, candidate, kind, hash);
  }
  if (name === undefined) return missing;
  const bare = (text: string) => text.toLowerCase().replace(/\.md$/, "");
  const named = found.files.filter(
    (file) => file.kind === "markdown" && bare(baseName(file.path)) === bare(name),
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
