// Addresses of the pages, and paths inside a repo (relative to its top, with / separators).

/**
 * A place under /docs, or the page of what waits on the human. Neither that nor a repo: the list of
 * repos. `folder`: the address ends in a slash.
 */
export type Place = { repo?: string; path: string; folder: boolean; waiting?: boolean };

const decode = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

const encode = (path: string): string => path.split("/").map(encodeURIComponent).join("/");

export function parsePlace(pathname: string): Place {
  if (pathname === waitingAddress) return { path: "", folder: true, waiting: true };
  const [repo, ...rest] = pathname
    .replace(/^\/docs\/?/, "")
    .split("/")
    .map(decode);
  if (!repo) return { path: "", folder: true };
  const path = rest.filter(Boolean).join("/");
  return { repo, path, folder: path === "" || pathname.endsWith("/") };
}

export const homeAddress = "/docs";

/** The page of what waits on the human. */
export const waitingAddress = "/waiting";

export const folderAddress = (repo: string, path = ""): string =>
  `/docs/${encodeURIComponent(repo)}/${path ? `${encode(path)}/` : ""}`;

export const fileAddress = (repo: string, path: string): string =>
  `/docs/${encodeURIComponent(repo)}/${encode(path)}`;

export const baseName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

export const dirName = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf("/")));

/** `target` seen from the folder `from`; null when it leads out of the repo. */
export function joinPath(from: string, target: string): string | null {
  const out = target.startsWith("/") ? [] : from.split("/").filter(Boolean);
  for (const part of target.split("/")) {
    if (part === "" || part === ".") continue;
    if (part !== "..") out.push(part);
    else if (out.pop() === undefined) return null;
  }
  return out.join("/");
}
