// The daemon's read-only document API, as agreed on fl-yatv. The UI reads documents only this way.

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

async function get<T>(what: string, query: Record<string, string | undefined> = {}): Promise<T> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, value);
  }
  const suffix = params.size > 0 ? `?${params}` : "";
  const response = await fetch(`/api/documents/${what}${suffix}`);
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? `the daemon answered ${response.status}`);
  }
  return body as T;
}

export const getRepos = () => get<Repo[]>("repos");
export const getFolder = (repo: string, path: string) => get<Folder>("folder", { repo, path });
export const getDoc = (repo: string, path: string) => get<Doc>("file", { repo, path });
/** Every file that can be shown, of one repo, or of all when `repo` is undefined. */
export const getFiles = (repo?: string) => get<FileEntry[]>("files", { repo });
