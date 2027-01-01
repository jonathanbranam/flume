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
};
export type Doc = {
  repo: string;
  path: string;
  kind: Kind;
  changed: string;
  size: number;
  truncated: boolean;
  text?: string;
};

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

async function get<T>(what: string, query: Record<string, string | undefined> = {}): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, value);
  }
  const suffix = params.size > 0 ? `?${params}` : "";
  const response = await fetch(`/api/${what}${suffix}`);
  if (response.status === 401) return startAgain();
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? `the daemon answered ${response.status}`);
  }
  return body as T;
}

export const getRepos = () => get<Repo[]>("documents/repos");
export const getFolder = (repo: string, path: string) =>
  get<Folder>("documents/folder", { repo, path });
export const getDoc = (repo: string, path: string) => get<Doc>("documents/file", { repo, path });
/**
 * Every file that can be shown, of one repo, or of all when `repo` is undefined; those with a name
 * that starts with a dot, or in such a folder, only when `withHidden` is true.
 */
export const getFiles = (repo?: string, withHidden = false) =>
  get<FileEntry[]>("documents/files", { repo, with_hidden: withHidden ? "1" : undefined });

export const getLoggedIn = () => get<{ logged_in: boolean }>("login").then((l) => l.logged_in);
/** However it ends, the page that loads next shows how it stands. */
export const logOut = () => fetch("/api/logout", { method: "POST" }).then(startAgain, startAgain);
