// What the page at a place shows, read from the daemon.
import {
  ApiError,
  type Doc,
  type FileEntry,
  type Folder,
  getDoc,
  getFolder,
  getLookup,
  getRecent,
  type Lookup,
} from "./api.ts";
import { splitFrontMatter } from "./frontmatter.tsx";
import { dirName, folderAddress, type Place } from "./paths.ts";
import { targets } from "./targets.ts";

export type Page =
  | { type: "repos"; recent: FileEntry[] }
  | { type: "folder"; folder: Folder; recent?: FileEntry[] }
  | { type: "doc"; doc: Doc; found: Lookup; folder?: Folder }
  | { type: "error"; status: number; message: string };

async function folderPage(repo: string, path: string): Promise<Page> {
  // The top of a repo lists what changed last in it, too.
  const [folder, recent] = await Promise.all([
    getFolder(repo, path),
    path === "" ? getRecent(repo) : undefined,
  ]);
  return { type: "folder", folder, recent };
}

/** The most of a query that one request carries: servers refuse an address that is too long. */
const QUERY_LIMIT = 8 * 1024;

/** Where the links of a document lead; nothing is asked when none leads into its repo. */
async function whereLinksLead({ kind, repo, path, text }: Doc): Promise<Lookup> {
  const found: Lookup = { files: [], folders: [] };
  if (kind !== "markdown") return found;
  const { paths, names } = targets(splitFrontMatter(text ?? "").body, path);
  const ask = async (query: URLSearchParams) => {
    const { files, folders } = await getLookup(query);
    const known = new Set(found.files.map((file) => file.path));
    found.files.push(...files.filter((file) => !known.has(file.path)));
    found.folders.push(...folders);
  };
  const empty = new URLSearchParams({ repo }).toString();
  let query = empty;
  for (const [key, value] of [...paths.map((p) => ["path", p]), ...names.map((n) => ["name", n])]) {
    const more = `&${new URLSearchParams([[key as string, value as string]])}`;
    // No file has a name that long.
    if (empty.length + more.length > QUERY_LIMIT) continue;
    if (query.length + more.length > QUERY_LIMIT) {
      await ask(new URLSearchParams(query));
      query = empty;
    }
    query += more;
  }
  if (query !== empty) await ask(new URLSearchParams(query));
  return found;
}

async function read({ repo, path, folder }: Place): Promise<Page> {
  if (repo === undefined) return { type: "repos", recent: await getRecent() };
  if (folder) return folderPage(repo, path);
  try {
    // Asked for at the same time; without an answer the file is shown alone.
    const around = getFolder(repo, dirName(path)).catch(() => undefined);
    const doc = await getDoc(repo, path);
    return { type: "doc", doc, found: await whereLinksLead(doc), folder: await around };
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    // An address of a folder written without its last slash.
    const page = await folderPage(repo, path).catch(() => {
      throw error;
    });
    history.replaceState(history.state, "", folderAddress(repo, path) + location.hash);
    return page;
  }
}

export const failure = (error: unknown): Page => ({
  type: "error",
  status: error instanceof ApiError ? error.status : 0,
  message: error instanceof Error ? error.message : String(error),
});

export const load = (place: Place): Promise<Page> => read(place).catch(failure);
