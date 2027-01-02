// The daemon's read-only document API, as agreed on fl-yatv. The UI reads documents only this way.
// The one thing it sends is the human's answer to a request (ze2a).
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
/**
 * The versions of what was asked about: of a file and of the names in its folder, or of a folder; and
 * how many requests wait on the human, where that was asked and the daemon can tell.
 */
export type Changes = {
  file?: string;
  names?: string;
  folder?: string;
  waiting?: number;
  waiting_version?: string;
};

/** A request that waits on the human: design/specs/documents.md, "What waits on the human". */
export type WaitingRequest = {
  id: string;
  /** Tells this request from every other, also from a later one on the same task. */
  key: string;
  title: string;
  project: string;
  request: {
    asked_for: string;
    /** Whether an answer says if it approves. */
    approval: boolean;
    by: string;
    since: string;
    question: string;
    document: string;
    headings: string[];
    change: "" | "changed" | "removed";
    missing_headings: string[];
  };
  folder: string;
  address: string;
  repo: string;
  path: string;
  text?: string;
  truncated: boolean;
  /** The lines of the text to show; none for all of it. */
  sections: { from_line: number; to_line: number }[];
  /** What the human saw: an answer names it. */
  sha256: string;
};
/** Which answer it was: "" for one to a request that asks for no approval. */
export type Answer = "approved" | "approved-with-comments" | "comments" | "";
/** How it stands with an agent that has an answer to read. */
export type AgentState = "not running" | "can be woken" | "no way";
/** An agent that has not read the human's answer. */
export type Untold = {
  id: string;
  title: string;
  folder: string;
  agent: string;
  at: string;
  answer: Answer;
  state: AgentState;
};
/** `overdue` is the page's own: one that can be woken, and has not read for long. */
export type Told = {
  agent: string;
  state: AgentState | "overdue" | "itself" | "nobody" | "not notified" | "no agent";
};
export type WaitingRequests = {
  version: string;
  can_answer: boolean;
  requests: WaitingRequest[];
  untold: Untold[];
};
/** Who answered a request, when, and which answer it was. */
export type Answered = { by: string; at: string; answer: Answer; via: string };
/** What the daemon said to an answer; `none`: nothing, so that it may have been taken. */
export type Reply =
  | { type: "taken"; told: Told }
  | { type: "gone"; answered: Answered | null }
  | { type: "changed" }
  | { type: "refused"; status: number; message: string }
  | { type: "none" };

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
/** Whether what a page shows has changed: each version differs when that did. Also the number, or only it. */
export const getChanges = (asked: Asked | undefined, number: boolean, signal: AbortSignal) =>
  get<Changes>("changes", { ...asked, ...(number && { waiting: "1" }) }, signal);
export const getWaiting = (signal?: AbortSignal) => get<WaitingRequests>("waiting", {}, signal);
/** The files changed last, newest first, of one repo, or of all when `repo` is undefined. */
export const getRecent = (repo?: string) =>
  get<FileEntry[]>("documents/recent", repo === undefined ? {} : { repo });
/** Every file that can be shown and is not hidden, of all repos. It is long: for the search only. */
export const getFiles = () => get<FileEntry[]>("documents/files");

export type Sent = {
  answer: Answer;
  comments: string;
  key: string;
  sha256: string;
  since: string;
};
/** Sends the human's answer to the request on the task `id`. */
export async function sendAnswer(id: string, sent: Sent, signal: AbortSignal): Promise<Reply> {
  let status: number;
  let body: Record<string, unknown> | undefined;
  try {
    const response = await fetch(`/api/waiting/${encodeURIComponent(id)}/answer`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(sent),
      signal,
    });
    if (response.status === 401) return startAgain();
    status = response.status;
    const text = await response.text();
    try {
      body = JSON.parse(text);
    } catch {
      // Not the daemon's own words: something between it and the browser.
    }
  } catch {
    return { type: "none" };
  }
  if (status === 200) return body ? { type: "taken", told: body.told as Told } : { type: "none" };
  if (status === 409 && body?.reason === "gone")
    return { type: "gone", answered: (body.answered ?? null) as Answered | null };
  if (status === 409 && body?.reason === "changed") return { type: "changed" };
  // A proxy's error while the daemon restarts: the daemon may have recorded the answer before.
  if (status >= 500 && typeof body?.error !== "string") return { type: "none" };
  const message = typeof body?.error === "string" ? body.error : `the daemon answered ${status}`;
  return { type: "refused", status, message };
}

export const getLoggedIn = () => get<{ logged_in: boolean }>("login").then((l) => l.logged_in);
/** However it ends, the page that loads next shows how it stands. */
export const logOut = () => fetch("/api/logout", { method: "POST" }).then(startAgain, startAgain);
