// The daemon's read-only document API, as agreed on fl-yatv. The UI reads documents only this way.
// Also the login of the human's other devices (htdj): whether this browser has one, and its end.

export type Kind = "markdown" | "text" | "image";
export type Repo = { name: string; kind: "root" | "project" };
export type FileEntry = { repo: string; path: string; kind: Kind; changed: string };
export type Folder = {
  repo: string;
  path: string;
  folders: { name: string }[];
  files: { name: string; path: string; kind: Kind; changed: string; size: number }[];
  version: string;
  names_version: string;
};
export type Doc = {
  repo: string;
  path: string;
  kind: Kind;
  changed: string;
  size: number;
  truncated: boolean;
  text?: string;
  version: string;
};

/** What a page asks about: the file or the folder that it shows. */
export type Asked = { repo: string; file: string } | { repo: string; folder: string };
/** The versions of what was asked about: of a file and of the names in its folder, or of a folder. */
export type Changes = { file?: string; names?: string; folder?: string };

/** Which of the paths asked about can be shown, and every Markdown file with a name asked about. */
export type Lookup = { files: { path: string; kind: Kind }[]; folders: string[] };

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Loading the page again shows the login where one is needed. The tests replace it. */
export const browser = { reload: () => location.reload() };

/** Waits for ever: the page is going away, so nothing is shown of what it waited for. */
function startAgain(): Promise<never> {
  browser.reload();
  return new Promise(() => {});
}

async function get<T>(
  what: string,
  query: Record<string, string> | URLSearchParams = {},
  signal?: AbortSignal,
) {
  const params = new URLSearchParams(query);
  const suffix = params.size > 0 ? `?${params}` : "";
  const response = await fetch(`/api/${what}${suffix}`, { signal });
  if (response.status === 401) return startAgain();
  const body = await response.json().catch((error) => {
    // An answer that broke off, or was given up, is none.
    if (response.ok) throw error;
    return null;
  });
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? `the daemon answered ${response.status}`);
  }
  return body as T;
}

export const getRepos = () => get<Repo[]>("documents/repos");
export const getFolder = (repo: string, path: string, signal?: AbortSignal) =>
  get<Folder>("documents/folder", { repo, path }, signal);
export const getDoc = (repo: string, path: string, signal?: AbortSignal) =>
  get<Doc>("documents/file", { repo, path }, signal);
export const getLookup = (query: URLSearchParams, signal?: AbortSignal) =>
  get<Lookup>("documents/lookup", query, signal);
/** Whether what a page shows has changed: each version differs when that did. */
export const getChanges = (asked: Asked, signal: AbortSignal) =>
  get<Changes>("changes", asked, signal);
/** The files changed last, newest first, of one repo, or of all when `repo` is undefined. */
export const getRecent = (repo?: string) =>
  get<FileEntry[]>("documents/recent", repo === undefined ? {} : { repo });
/** Every file that can be shown and is not hidden, of all repos. It is long: for the search only. */
export const getFiles = () => get<FileEntry[]>("documents/files");

export const getLoggedIn = () => get<{ logged_in: boolean }>("login").then((l) => l.logged_in);
/** However it ends, the page that loads next shows how it stands. */
export const logOut = () => fetch("/api/logout", { method: "POST" }).then(startAgain, startAgain);
