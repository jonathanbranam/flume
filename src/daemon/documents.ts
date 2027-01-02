// What the web UI reads (fl-vfyf, design/specs/documents.md): /, /docs, /waiting, /ui,
// /api/documents, /api/changes and /api/waiting.
// Everything here only reads, and is all that the host of ui_url may ask for (host.ts).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  fileAt,
  folderAt,
  IMAGE_TYPES,
  listRepos,
  lookup,
  type Repo,
  readText,
  type Shown,
} from "../core/showable.ts";
import { fileVersion, folderVersion, namesVersion } from "./changes.ts";
import { OTHER_FORM, type Waiting } from "./waiting.ts";
import type { WholeRepo } from "./whole-repo.ts";

/** The UI's source folder in the flume repo; its build is in dist/ inside it. */
export const UI_DIR = fileURLToPath(new URL("../../ui", import.meta.url));

/** The commands that build the UI. */
export const UI_BUILD_COMMANDS = "npm ci --omit=dev, then npm run build";

/** When the newest source file under `dir` changed; dist, node_modules and dot files are not source. */
function newestSource(dir: string): number {
  let newest = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".") || e.name === "node_modules" || e.name === "dist") continue;
    const path = join(dir, e.name);
    if (e.isDirectory()) newest = Math.max(newest, newestSource(path));
    else if (e.isFile()) newest = Math.max(newest, statSync(path).mtimeMs);
  }
  return newest;
}

/** Whether the built UI is there and no older than its source (flume doctor and serve ask too). */
export function uiBuild(uiDir = UI_DIR): "ready" | "missing" | "stale" {
  const page = join(uiDir, "dist", "index.html");
  if (!existsSync(page)) return "missing";
  return statSync(page).mtimeMs < newestSource(uiDir) ? "stale" : "ready";
}

export type ReadRoute =
  | { at: "home" }
  | { at: "docs"; rest: string[] }
  | { at: "ui"; rest: string[] }
  | { at: "api"; what: ApiRead }
  | { at: "changes" }
  /** The page of what waits on the human, and its data. */
  | { at: "waiting" }
  | { at: "requests" };

type ApiRead = "repos" | "folder" | "file" | "lookup" | "recent" | "files";

const API = /^\/api\/documents\/(repos|folder|file|lookup|recent|files)$/;

/**
 * The route of a request path, as sent: undefined when it is not one of the reading addresses.
 * `rest` holds the segments after /docs or /ui, still percent-encoded.
 */
export function readRoute(path: string): ReadRoute | undefined {
  if (path === "/") return { at: "home" };
  if (path === "/api/changes") return { at: "changes" };
  if (path === "/waiting") return { at: "waiting" };
  if (path === "/api/waiting") return { at: "requests" };
  const api = API.exec(path);
  if (api) return { at: "api", what: api[1] as ApiRead };
  const [empty, first, ...rest] = path.split("/");
  if (empty !== "" || (first !== "docs" && first !== "ui")) return undefined;
  return { at: first, rest };
}

/**
 * The path segments, each decoded once; undefined when one is not a plain name: empty, ".", "..",
 * badly encoded, or holding a slash, a backslash or a NUL once decoded.
 */
function names(segments: string[]): string[] | undefined {
  const out: string[] = [];
  for (const s of segments) {
    let name: string;
    try {
      name = decodeURIComponent(s);
    } catch {
      return undefined;
    }
    if (name === "" || name === "." || name === ".." || /[/\\\0]/.test(name)) return undefined;
    out.push(name);
  }
  return out;
}

export interface DocumentReply {
  status: number;
  headers: Record<string, string>;
  body: Buffer | string;
}

/** Only flume's own scripts and styles, and nothing from another site. */
const PAGE_CSP =
  "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
/** An SVG opened on its own runs no script. */
const SVG_CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox";

const reply = (
  status: number,
  type: string,
  body: Buffer | string,
  more: Record<string, string> = {},
): DocumentReply => ({
  status,
  headers: {
    "content-type": type,
    "content-security-policy": PAGE_CSP,
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "cache-control": "no-store",
    ...more,
  },
  body,
});

const json = (status: number, value: unknown) =>
  reply(status, "application/json; charset=utf-8", JSON.stringify(value));
const gone = () => json(404, { error: "there is nothing to show at that address" });
const HTML = "text/html; charset=utf-8";

const BUILD_PAGE = `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>flume</title>
<h1>The web UI is not built</h1>
<p>In the flume folder, run ${UI_BUILD_COMMANDS}.</p>
`;

/** The UI's page with `status`; without a current build, the page naming the commands. */
function page(uiDir: string, status: 200 | 404): DocumentReply {
  if (uiBuild(uiDir) !== "ready") return reply(status === 200 ? 503 : status, HTML, BUILD_PAGE);
  return reply(status, HTML, readFileSync(join(uiDir, "dist", "index.html")));
}

const UI_TYPES: Readonly<Record<string, string>> = {
  ".html": HTML,
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ...IMAGE_TYPES,
};

/** A built file of the UI: only one whose exact path is a file under dist/ (no links). */
function builtFile(uiDir: string, segments: string[]): DocumentReply {
  const wanted = names(segments)?.join("/");
  const dist = join(uiDir, "dist");
  if (!wanted || !existsSync(dist)) return gone();
  const built = readdirSync(dist, { recursive: true, withFileTypes: true }).find(
    (e) => e.isFile() && join(e.parentPath, e.name) === join(dist, wanted),
  );
  if (!built) return gone();
  const type = UI_TYPES[extname(wanted).toLowerCase()] ?? "application/octet-stream";
  return reply(200, type, readFileSync(join(dist, wanted)));
}

export interface Workspace {
  /** The flume root. */
  root: string;
  workspace?: string | undefined;
  uiDir: string;
  wholeRepo: WholeRepo;
  waiting: Waiting;
}

/** /docs and below: the UI's page, or an image itself. */
function document(ws: Workspace, segments: string[]): DocumentReply {
  // One trailing slash is how a folder's address ends; /docs and /docs/ are the list of repos.
  const trailing = segments.at(-1) === "";
  const parts = names(trailing ? segments.slice(0, -1) : segments);
  if (!parts) return page(ws.uiDir, 404);
  if (parts.length === 0) return page(ws.uiDir, 200);
  const [name, ...rest] = parts as [string, ...string[]];
  const repo = listRepos(ws.root, ws.workspace).find((r) => r.name === name);
  if (!repo) return page(ws.uiDir, 404);
  if (rest.length === 0) return page(ws.uiDir, 200);
  const path = rest.join("/");
  const file = trailing ? undefined : fileAt(repo.dir, path);
  if (file?.kind === "image") return image(file);
  // On disk it is one or the other, so git is asked for only one of them.
  return page(ws.uiDir, file || folderAt(repo.dir, path) ? 200 : 404);
}

function image(file: Shown): DocumentReply {
  const ext = extname(file.file).toLowerCase();
  const csp: Record<string, string> = ext === ".svg" ? { "content-security-policy": SVG_CSP } : {};
  return reply(200, IMAGE_TYPES[ext] as string, readFileSync(file.file), csp);
}

const facts = ({ path, kind, changed, size }: Shown) => ({ path, kind, changed, size });

/** The read-only requests under /api/documents. */
function api(
  ws: Workspace,
  what: ApiRead,
  query: URLSearchParams,
): DocumentReply | Promise<DocumentReply> {
  const repos = listRepos(ws.root, ws.workspace);
  if (what === "repos")
    return json(
      200,
      repos.map(({ name, kind }) => ({ name, kind })),
    );
  const asked = query.get("repo");
  const repo: Repo | undefined = repos.find((r) => r.name === asked);
  if (what === "files" || what === "recent") {
    if (asked !== null && !repo) return gone();
    return ws.wholeRepo[what](repo ? [repo] : repos).then((list) => json(200, list));
  }
  if (!repo) return gone();
  if (what === "lookup")
    return json(200, lookup(repo.dir, query.getAll("path"), query.getAll("name")));
  const path = query.get("path") ?? "";
  // Before the disk is read, so that a change meanwhile shows at the next question.
  if (what === "folder") {
    const versions = {
      version: folderVersion(repo.dir, path),
      names_version: namesVersion(repo.dir, path),
    };
    const found = folderAt(repo.dir, path);
    if (!found) return gone();
    return json(200, {
      repo: repo.name,
      path,
      folders: found.folders.map((name) => ({ name })),
      files: found.files.map((f) => ({ name: f.name, ...facts(f) })),
      ...versions,
    });
  }
  const version = fileVersion(repo.dir, path);
  const file = fileAt(repo.dir, path);
  if (!file) return gone();
  const content = file.kind === "image" ? { truncated: false } : readText(file);
  return json(200, { repo: repo.name, ...facts(file), ...content, version });
}

const otherForm = () => json(409, { error: OTHER_FORM });

/**
 * Whether what a page shows has changed: the versions of a file and its folder's names, or a folder's;
 * and how many requests wait, when that is asked for.
 */
function changes(ws: Workspace, query: URLSearchParams, canAnswer: boolean): DocumentReply {
  const withNumber = query.get("waiting") === "1";
  if (withNumber && !query.has("repo")) {
    const number = ws.waiting.number(canAnswer);
    return number ? json(200, number) : otherForm();
  }
  const repo = listRepos(ws.root, ws.workspace).find((r) => r.name === query.get("repo"));
  const file = query.get("file");
  const folder = query.get("folder");
  if (!repo || (file === null && folder === null)) return gone();
  // In another form of the files the page still follows its file, without the number.
  const number = withNumber ? ws.waiting.number(canAnswer) : undefined;
  if (file !== null) {
    const around = file.slice(0, Math.max(0, file.lastIndexOf("/")));
    const versions = { file: fileVersion(repo.dir, file), names: namesVersion(repo.dir, around) };
    return json(200, { ...versions, ...number });
  }
  return json(200, { folder: folderVersion(repo.dir, folder as string), ...number });
}

/** Every request that waits on the human, with its text. */
function requests(ws: Workspace, canAnswer: boolean): DocumentReply {
  const all = ws.waiting.all(listRepos(ws.root, undefined)[0] as Repo, canAnswer);
  return all ? json(200, all) : otherForm();
}

/**
 * Answer one GET or HEAD of a reading address: a promise where whole repos are looked at. `canAnswer`
 * says whether whoever asks may answer a request.
 */
export function answerRead(
  ws: Workspace,
  route: ReadRoute,
  query: URLSearchParams,
  canAnswer: () => boolean,
): DocumentReply | Promise<DocumentReply> {
  if (route.at === "home")
    return reply(302, "text/plain; charset=utf-8", "", { location: "/docs" });
  if (route.at === "ui") return builtFile(ws.uiDir, route.rest);
  if (route.at === "docs") return document(ws, route.rest);
  if (route.at === "waiting") return page(ws.uiDir, 200);
  if (route.at === "requests") return requests(ws, canAnswer());
  if (route.at === "changes") return changes(ws, query, canAnswer());
  return api(ws, route.what, query);
}
