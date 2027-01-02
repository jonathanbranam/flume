// What the page at a place shows, read from the daemon.
import {
  ApiError,
  type Asked,
  type Changes,
  type Doc,
  type FileEntry,
  type Folder,
  getDoc,
  getFolder,
  getLookup,
  getRecent,
  getWaiting,
  type Lookup,
  type Untold,
  type WaitingRequest,
} from "./api.ts";
import { splitFrontMatter } from "./frontmatter.tsx";
import { dirName, folderAddress, type Place, parsePlace } from "./paths.ts";
import type { Lines } from "./plugins.ts";
import { type Targets, targets } from "./targets.ts";

/** A request and where its links lead. `gone`: it waits no more, and keeps its place on the page. */
export type Waiting = { request: WaitingRequest; found: Lookup; gone?: true };

export type Page =
  | {
      type: "waiting";
      version: string;
      requests: Waiting[];
      untold: Untold[];
      canAnswer: boolean;
    }
  | { type: "repos"; recent: FileEntry[] }
  /** `gone`: nothing is there any more, and this is what was there last. */
  | { type: "folder"; folder: Folder; recent?: FileEntry[]; gone?: boolean }
  /** `names`: the version of the folder's names when the folder was asked for, also if it was gone. */
  | { type: "doc"; doc: Doc; found: Lookup; folder?: Folder; names?: string; gone?: boolean }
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
async function whereLinksLead(doc: Doc, signal?: AbortSignal): Promise<Lookup> {
  const { kind, repo, path, text } = doc;
  if (kind !== "markdown") return { files: [], folders: [] };
  return lookUp(repo, targets(splitFrontMatter(text ?? "").body, path), signal);
}

/** Which of these the repo has, asked for in as few requests as it takes. */
async function lookUp(repo: string, { paths, names }: Targets, signal?: AbortSignal) {
  const found: Lookup = { files: [], folders: [] };
  const ask = async (query: URLSearchParams) => {
    const { files, folders } = await getLookup(query, signal);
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

/** The document of a request without its front matter, and the lines of its parts in what is left. */
export function bodyOf({ text = "", sections }: WaitingRequest) {
  const { front, body } = splitFrontMatter(text);
  const above = text.slice(0, text.length - body.length).split("\n").length - 1;
  const parts: Lines[] = sections.map((one) => ({
    from_line: one.from_line - above,
    to_line: one.to_line - above,
  }));
  return { front, body, parts };
}

/** The path of a request's comments in the flume root: its question is read as from there. */
export const commentsOf = (request: WaitingRequest) =>
  `${parsePlace(request.folder).path}/comments.md`;

/** The requests with where their links lead, which is asked for all of them together. */
async function withLinks(requests: WaitingRequest[], signal?: AbortSignal): Promise<Waiting[]> {
  const all = requests.flatMap((request) => {
    const { body, parts } = bodyOf(request);
    const question = targets(request.request.question, commentsOf(request));
    return [targets(body, request.path, parts), question];
  });
  const paths = [...new Set(all.flatMap((one) => one.paths))];
  const names = [...new Set(all.flatMap((one) => one.names))];
  const repo = requests[0]?.repo ?? "";
  const found = await lookUp(repo, { paths, names }, signal);
  return requests.map((request) => ({ request, found }));
}

type WaitingPage = Extract<Page, { type: "waiting" }>;

/** Stands for requests that could not be loaded: no version is its own, so the next answer loads them. */
export const NOT_LOADED: WaitingPage = {
  type: "waiting",
  version: "",
  requests: [],
  untold: [],
  canAnswer: false,
};

/** The requests as they are now. Those of `shown` that did not change stay the same objects. */
async function waitingPage(shown: Waiting[] = [], signal?: AbortSignal): Promise<WaitingPage> {
  const { version, requests, untold, can_answer: canAnswer } = await getWaiting(signal);
  const was = new Map(shown.map((one) => [JSON.stringify(one.request), one]));
  const same = requests.map((request) => was.get(JSON.stringify(request)));
  const others = await withLinks(
    requests.filter((_, n) => !same[n]),
    signal,
  );
  return {
    type: "waiting",
    version,
    requests: same.map((one) => one ?? (others.shift() as Waiting)),
    untold,
    canAnswer,
  };
}

/** Names a request: a task that is asked about anew is another one. */
export const keyOf = ({ request }: Waiting) => request.key;

/**
 * What to draw of the page `now` while `shown` is on the screen: a request whose key is in `held`
 * stays as it is shown, in its place, whether it changed or is gone. One in `stays`, which was answered
 * here or has text in its box, shows what changed, and keeps its place, marked, when it is gone.
 */
export function holdingBack(
  shown: Following,
  now: Following,
  held: Set<string>,
  stays: Set<string> = new Set(),
): Following {
  if (shown.type !== "waiting" || now.type !== "waiting") return now;
  if (held.size === 0 && stays.size === 0) return now;
  const requests = [...now.requests];
  shown.requests.forEach((one, n) => {
    const isHeld = held.has(keyOf(one));
    const at = requests.findIndex((other) => keyOf(other) === keyOf(one));
    if (at >= 0) {
      if (isHeld && !one.gone) requests[at] = one;
    } else if (isHeld || stays.has(keyOf(one))) {
      // After the nearest one before it that is still there.
      const before = shown.requests.slice(0, n).map(keyOf);
      const after = requests.findLastIndex((other) => before.includes(keyOf(other)));
      requests.splice(after + 1, 0, isHeld || one.gone ? one : { ...one, gone: true });
    }
  });
  return { ...now, requests };
}

async function read({ repo, path, folder, waiting }: Place): Promise<Page> {
  if (waiting) return waitingPage();
  if (repo === undefined) return { type: "repos", recent: await getRecent() };
  if (folder) return folderPage(repo, path);
  try {
    // Asked for at the same time; without an answer the file is shown alone.
    const around = getFolder(repo, dirName(path)).catch(() => undefined);
    const doc = await getDoc(repo, path);
    const found = await whereLinksLead(doc);
    const folder = await around;
    return { type: "doc", doc, found, folder, names: folder?.names_version };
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

/** A page that follows the disk. The others are not asked about once they are shown. */
export type Following = Extract<Page, { type: "folder" | "doc" | "waiting" }>;

export const isFollowing = (page: Page | undefined): page is Following =>
  page?.type === "folder" || page?.type === "doc" || page?.type === "waiting";

/**
 * From what is shown, not from the address: a folder's may have been written without its last slash.
 * Nothing for the requests: the answer with their number tells whether they changed.
 */
export function askAbout(page: Following): Asked | undefined {
  if (page.type === "waiting") return undefined;
  return page.type === "folder"
    ? { repo: page.folder.repo, folder: page.folder.path }
    : { repo: page.doc.repo, file: page.doc.path };
}

const orGone = <T>(asked: Promise<T>): Promise<T | "gone"> =>
  asked.catch((error) => {
    if (error instanceof ApiError && error.status === 404) return "gone";
    throw error;
  });

async function folderAgain(
  page: Following & { type: "folder" },
  signal: AbortSignal,
  version = "",
) {
  const folder = await orGone(getFolder(page.folder.repo, page.folder.path, signal));
  // The version of the question is kept: another one tells that something is there again.
  if (folder === "gone") return { ...page, folder: { ...page.folder, version }, gone: true };
  return { ...page, folder, gone: false };
}

async function docAgain(
  page: Following & { type: "doc" },
  { file = "", names }: Changes,
  signal: AbortSignal,
) {
  const { repo, path, text, version } = page.doc;
  const changed = file !== version;
  const around = async () => {
    if (names === page.names) return undefined;
    return orGone(getFolder(repo, dirName(path), signal)).catch((error) => {
      // The file's new text does not wait for its folder, which the next question asks for again.
      if (changed) return undefined;
      throw error;
    });
  };
  const [doc, folder] = await Promise.all([
    changed ? orGone(getDoc(repo, path, signal)) : undefined,
    around(),
  ]);
  const next = { ...page };
  if (doc === "gone") {
    next.doc = { ...page.doc, version: file };
    next.gone = true;
  } else if (doc) {
    next.doc = doc;
    next.gone = false;
    if (doc.text !== text || doc.kind !== page.doc.kind) {
      next.found = await whereLinksLead(doc, signal);
    }
  }
  if (folder === "gone") {
    next.folder = undefined;
    next.names = names;
  } else if (folder) {
    next.folder = folder;
    next.names = folder.names_version;
  }
  return next;
}

/** What loads the page again, only what differs; undefined when nothing does. */
export function loadAgain(
  page: Following,
  now: Changes,
): ((signal: AbortSignal) => Promise<Following>) | undefined {
  if (page.type === "waiting") {
    const same = now.waiting_version === undefined || now.waiting_version === page.version;
    return same ? undefined : (signal) => waitingPage(page.requests, signal);
  }
  if (page.type === "folder") {
    return now.folder === page.folder.version
      ? undefined
      : (signal) => folderAgain(page, signal, now.folder);
  }
  const same = now.file === page.doc.version && now.names === page.names;
  return same ? undefined : (signal) => docAgain(page, now, signal);
}

const listed = (folder?: Folder) =>
  folder && [folder.folders, folder.files.map(({ name, kind, changed }) => [name, kind, changed])];

/** What the reader sees of a page, without the text and where its links lead. */
const seenOf = (page: Exclude<Following, WaitingPage>) => {
  if (page.type === "folder") return [page.gone ?? false, listed(page.folder)];
  const { kind, truncated, size } = page.doc;
  return [page.gone ?? false, listed(page.folder), kind, truncated && size];
};

/** Whether the two look the same, so that nothing has to be drawn. */
export function looksSame(a: Following, b: Following): boolean {
  if (a.type === "waiting") {
    if (b.type !== "waiting" || a.requests.length !== b.requests.length) return false;
    const rest = (page: WaitingPage) => JSON.stringify([page.untold, page.canAnswer]);
    return a.requests.every((one, n) => one === b.requests[n]) && rest(a) === rest(b);
  }
  if (b.type === "waiting") return false;
  if (a.type === "doc" && b.type === "doc") {
    if (a.doc.text !== b.doc.text || a.found !== b.found) return false;
  }
  return JSON.stringify(seenOf(a)) === JSON.stringify(seenOf(b));
}
