// Reading the workspace's documents (fl-vfyf): design/specs/documents.md and the settings of
// design/specs/cli.md. Requests are raw HTTP: fetch cleans up paths and will not send another Host.
import { spawn } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { type AddressInfo, createConnection, createServer } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { entryFile, writeEntry } from "../src/core/agents.ts";
import { type Daemon, hashPassword, startDaemon, uiAddress, uiBuild } from "../src/daemon/index.ts";
import { startText } from "../src/migrations/format.ts";
import { type Answer, asker, builtUi, PAGE, UI_HOST } from "./documents-fixture.ts";
import { bin, git, register, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>\n';
const DOC = "---\ntitle: One\n---\n\n| a | b |\n|---|---|\n\n<script>alert(1)</script>\n";

const { top, env } = sandbox("flume-documents-");
// The agent registry and the commits of the in-process daemon stay in the sandbox.
const before = { ...process.env };
Object.assign(process.env, {
  HOME: env.HOME,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
});
afterAll(() => {
  process.env.HOME = before.HOME;
  rmSync(top, { recursive: true, force: true });
});

let n = 0;
let ws: string;
let root: string;
let proj: string;
let ui: string;
let d: Daemon;

const config = (more = "") =>
  write(ws, { ".flume/config.yaml": `root: raft-flume\npush_tasks_repo: false\n${more}` });
const withUiUrl = () => config(`ui_url: https://${UI_HOST}\n`);

beforeEach(async () => {
  ws = join(top, `ws${++n}`);
  root = join(ws, "raft-flume");
  proj = join(ws, "proj");
  repo(root, { "flume/migrations.yaml": startText(), "README.md": "root\n" });
  register(root, "proj", "other", "absent");
  repo(join(ws, "other"), { "notes.md": "other\n" });
  repo(proj, {
    ".gitignore": "ignored/\nsecret.txt\n",
    "docs/one.md": DOC,
    "docs/two words.md": "two\n",
    "src/a.ts": "export const a = 1;\n",
  });
  write(proj, {
    "new.yaml": "a: 1\n",
    Makefile: "all:\n",
    "secret.txt": "THE SECRET\n",
    "ignored/deep.md": "THE SECRET\n",
    "data.bin": "x\u0000y",
    blob: "x\u0000y",
    "page.html": "<script>alert(1)</script>\n",
    "pic.svg": SVG,
  });
  writeFileSync(join(proj, "pic.png"), PNG);
  config();
  ui = builtUi(join(top, `ui${n}`));
  d = await startDaemon({ root, workspace: ws, uiDir: ui });
});
afterEach(async () => {
  await d.close();
});

const { ask, phone } = asker(() => d.url);
const statusOf = async (a: Promise<Answer>) => (await a).status;

/** The status of a request written by hand (for headers a client library will not send). */
function byHand(head: string): Promise<number> {
  const u = new URL(d.url);
  return new Promise((resolve, reject) => {
    const socket = createConnection(Number(u.port), u.hostname, () => socket.write(head));
    let got = "";
    socket.on("data", (c) => {
      got += c;
      const m = /^HTTP\/1\.[01] (\d{3})/.exec(got);
      if (m) {
        socket.destroy();
        resolve(Number(m[1]));
      }
    });
    socket.on("error", reject);
  });
}

const listed = async (query = "?repo=proj") =>
  (await ask(`/api/documents/files${query}`)).json.map((f: any) => `${f.kind} ${f.path}`);
const fileUrl = (path: string, name = "proj") =>
  `/api/documents/file?repo=${name}&path=${encodeURIComponent(path)}`;

describe("who the daemon answers (r-c991)", () => {
  it("s-8a6e: refuses a tailnet name with no ui_url", async () => {
    expect(await statusOf(ask("/docs", { headers: { host: UI_HOST } }))).toBe(403);
    expect(await statusOf(phone("/api/documents/repos"))).toBe(403);
    expect(await statusOf(phone("/"))).toBe(403);
  });

  it("s-336c: answers the host of ui_url, and reads the setting on each request", async () => {
    withUiUrl();
    for (const host of [UI_HOST, `${UI_HOST}:4300`, UI_HOST.toUpperCase()]) {
      const a = await ask("/docs", { headers: { host } });
      expect([a.status, a.text]).toEqual([200, PAGE]);
    }
    for (const host of [`x.${UI_HOST}`, `${UI_HOST}.evil.example`, `${UI_HOST}@evil.example`])
      expect(await statusOf(ask("/docs", { headers: { host } }))).toBe(403);
    config();
    expect(await statusOf(ask("/docs", { headers: { host: UI_HOST } }))).toBe(403);
  });

  it("refuses a request without exactly one Host header", async () => {
    const own = new URL(d.url).host;
    expect(await byHand(`GET /api/status HTTP/1.1\r\nHost: ${own}\r\nHost: ${own}\r\n\r\n`)).toBe(
      403,
    );
    expect(await byHand("GET /api/status HTTP/1.0\r\n\r\n")).toBe(403);
    expect(await byHand(`GET /api/status HTTP/1.1\r\nHost: ${own}\r\n\r\n`)).toBe(200);
  });

  it("s-a92c: a request a proxy passed on is never local", async () => {
    withUiUrl();
    const host = new URL(d.url).host;
    const port = new URL(d.url).port;
    for (const proxy of [
      "x-forwarded-for",
      "x-forwarded-host",
      "forwarded",
      "tailscale-user-login",
    ])
      for (const h of [host, `localhost:${port}`]) {
        const headers = { host: h, [proxy]: "someone" };
        for (const path of ["/api/status", "/", "/docs", "/api/documents/repos"])
          expect(await statusOf(ask(path, { headers }))).toBe(403);
        expect(await statusOf(ask("/api/tasks", { method: "POST", headers }))).toBe(403);
      }
    expect((await ask("/api/tasks")).json).toEqual([]);
  });

  it("s-daee: many headers do not hide a proxy's", async () => {
    withUiUrl();
    const hash = await hashPassword("made up", { N: 16, r: 8, p: 1 });
    const login = `FLUME_UI_USERNAME=someone\nFLUME_UI_PASSWORD_HASH=${hash}\n`;
    write(ws, { ".flume/.env": login });
    const many = "A: \r\n".repeat(1100);
    const host = new URL(d.url).host;
    const body = JSON.stringify({ title: "From elsewhere" });
    const rest = `Host: ${host}\r\n${many}X-Forwarded-For: 100.64.0.1\r\n`;
    const json = `Content-Type: application/json\r\nContent-Length: ${body.length}\r\n`;
    expect(await byHand(`GET /docs/proj/docs/one.md HTTP/1.1\r\n${rest}\r\n`)).toBe(403);
    expect(await byHand(`POST /api/tasks HTTP/1.1\r\n${json}${rest}\r\n${body}`)).toBe(403);
    expect((await ask("/api/tasks")).json).toEqual([]);
  });

  it("s-4765: a ui_url naming this computer opens nothing to a proxy", async () => {
    for (const url of ["http://127.0.0.1", "http://localhost:8080"]) {
      config(`ui_url: ${url}\n`);
      const headers = { host: new URL(url).host, "x-forwarded-for": "100.64.0.1" };
      expect(await statusOf(ask("/api/status", { headers }))).toBe(403);
      expect(await statusOf(ask("/docs", { headers }))).toBe(403);
    }
  });

  it("s-48e4: refuses a connection on a non-loopback address", async () => {
    withUiUrl();
    const outside = Object.values(networkInterfaces())
      .flatMap((i) => i ?? [])
      .find((i) => i.family === "IPv4" && !i.internal);
    if (!outside) return;
    const code = await new Promise((resolve) => {
      const s = createConnection(Number(new URL(d.url).port), outside.address);
      s.on("connect", () => {
        s.destroy();
        resolve("connected");
      });
      s.on("error", (e: NodeJS.ErrnoException) => resolve(e.code));
    });
    expect(code).toBe("ECONNREFUSED");
  });

  it("s-3227: a ui_url that is not an address opens nothing", async () => {
    for (const url of [
      `https://${UI_HOST}/docs`,
      UI_HOST,
      `ftp://${UI_HOST}`,
      `https://a@${UI_HOST}`,
      `[${UI_HOST}]`,
    ]) {
      config(`ui_url: "${url}"\n`);
      expect(await statusOf(phone("/docs"))).toBe(403);
    }
  });
});

describe("the host of ui_url only reads (r-64d1)", () => {
  /** Register agent a and leave it a notice to collect. */
  async function owedNotice() {
    const at = "2026-01-01T00:00:00.000Z";
    const where = { pane: "", folder: ws };
    writeEntry({ name: "a", ...where, project: "", role: "", created: at, last_launch: at });
    const res = await fetch(`${d.url}/api/agents/a/context`, {
      method: "POST",
      body: JSON.stringify({ tokens: 210_000, session: "s" }),
    });
    expect(res.status).toBe(200);
  }
  /** Whether agent a has the one notification, and has not read it. */
  const stillUnread = async () => {
    const res = await fetch(`${d.url}/api/agents/a/notifications`);
    const { notifications } = (await res.json()) as { notifications: { read: string }[] };
    return notifications.length === 1 && notifications[0]?.read === "";
  };
  const agent = {
    "x-flume-agent": "a",
    "x-flume-session": "new-session",
    "x-flume-inbox": "%2Ftmp%2Fa.sock",
    "x-flume-claude-pid": "77",
  };

  it("s-9dc3: answers GET and HEAD of the reading addresses", async () => {
    withUiUrl();
    for (const method of ["GET", "HEAD"])
      for (const path of [
        "/docs",
        "/ui/assets/app.js",
        "/api/documents/repos",
        "/api/changes?repo=proj&file=docs/one.md",
        "/api/changes?waiting=1",
        "/api/waiting",
        "/waiting",
      ])
        expect(await statusOf(phone(path, { method }))).toBe(200);
  });

  it("s-96e5: forbids every other path and method, and nothing changes", async () => {
    withUiUrl();
    const made = await fetch(`${d.url}/api/tasks`, {
      method: "POST",
      body: JSON.stringify({ area: "misc", title: "kept" }),
    });
    const { id } = (await made.json()) as { id: string };
    await owedNotice();
    const entry = readFileSync(entryFile("a"), "utf8");
    const head = git(root, "rev-parse", "HEAD");

    const forbidden = [
      "/api/status",
      "/api/tasks",
      `/api/tasks/${id}`,
      "/api/agents",
      "/api/roadmap",
      "/api/documents",
      "/api/documents/other",
      "/api/documents/repos/",
      "/docsx",
      "/uix",
      "/favicon.ico",
      "//evil.example/api/documents/repos",
      `${d.url}/api/status`,
      "/x/../docs",
      "/waiting/",
      "/waitingx",
      "/api/waiting/x",
      "/api/waiting/",
    ];
    for (const path of forbidden)
      expect([path, await statusOf(phone(path, { headers: agent }))]).toEqual([path, 403]);
    const writes = ["/", "/docs", "/api/documents/repos", "/api/tasks", `/api/tasks/${id}`];
    for (const method of ["POST", "PATCH", "PUT", "DELETE", "OPTIONS"])
      for (const path of [...writes, `/api/tasks/${id}/close`, "/api/agents/a", "/api/stop"])
        expect([method, path, await statusOf(phone(path, { method, headers: agent }))]).toEqual([
          method,
          path,
          403,
        ]);

    expect(readFileSync(entryFile("a"), "utf8")).toBe(entry);
    expect(git(root, "rev-parse", "HEAD")).toBe(head);
    expect(git(root, "status", "--porcelain")).toBe("");
    expect(await stillUnread()).toBe(true);
  });

  it("s-f7a7: ignores the agent headers when reading", async () => {
    withUiUrl();
    await owedNotice();
    const entry = readFileSync(entryFile("a"), "utf8");
    const a = await phone("/api/documents/repos", { headers: agent });
    expect(a.status).toBe(200);
    expect(JSON.stringify(a)).not.toContain("handover");
    expect(await stillUnread()).toBe(true);
    expect(readFileSync(entryFile("a"), "utf8")).toBe(entry);
  });

  it("s-8f9b: redirects the bare address to /docs", async () => {
    withUiUrl();
    for (const get of [ask, phone])
      for (const method of ["GET", "HEAD"]) {
        const a = await get("/?to=https://evil.example", { method });
        expect([a.status, a.headers.location]).toEqual([302, "/docs"]);
      }
  });
});

describe("which files can be shown (r-52ec)", () => {
  it("s-dccc: lists Markdown, text and images that git does not ignore", async () => {
    expect(await listed()).toEqual([
      "markdown docs/one.md",
      "markdown docs/two words.md",
      "text Makefile",
      "text new.yaml",
      "text page.html",
      "image pic.png",
      "image pic.svg",
      "text src/a.ts",
    ]);
  });

  it("s-02c5: answers 404 for everything else, locally and from the phone", async () => {
    withUiUrl();
    write(top, { [`outside${n}/out.md`]: "THE SECRET\n" });
    symlinkSync(join(top, `outside${n}/out.md`), join(proj, "out.md"));
    symlinkSync("secret.txt", join(proj, "to-ignored.txt"));
    symlinkSync(".git/config", join(proj, "to-git.txt"));
    symlinkSync("ignored", join(proj, "to-folder"));
    const hidden = [
      "secret.txt",
      "ignored/deep.md",
      "data.bin",
      "blob",
      "out.md",
      "to-ignored.txt",
      "to-git.txt",
      "to-folder",
      "to-folder/deep.md",
      ".git/config",
      "nothing.md",
    ];
    const paths = [
      ...hidden,
      "..",
      "../raft-flume/README.md",
      "docs/../secret.txt",
      "docs/../docs/one.md",
      "./docs/one.md",
      "docs//one.md",
      `${proj}/docs/one.md`,
    ];
    const encoded = [
      "%2e%2e/secret.txt",
      "%2E%2E/raft-flume/README.md",
      "docs/%2e%2e/docs/one.md",
      "%252e%252e/secret.txt",
      "docs%2fone.md",
      "..%2fraft-flume%2fREADME.md",
      "docs%252fone.md",
      "docs/one.md%00",
      "docs\\one.md",
      "docs%5cone.md",
      "..\\raft-flume\\README.md",
      "%zz",
      "docs/one.md/",
    ];
    const requests = [
      ...paths.flatMap((p) => [`/docs/proj/${p}`, fileUrl(p)]),
      ...encoded.map((p) => `/docs/proj/${p}`),
      // A query value is decoded once: what is still encoded after that names no file.
      ...["%252e%252e/secret.txt", "docs%252fone.md", "docs%00", "docs%5cone.md"].map(
        (p) => `/api/documents/file?repo=proj&path=${p}`,
      ),
      "/docs/proj/../../etc/passwd",
      "/docs/%2e%2e/proj",
      "/docs/nope/docs/one.md",
      "/docs/proj%2fdocs/one.md",
      "/ui/../src/main.tsx",
      "/ui/%2e%2e/src/main.tsx",
      "/ui/assets%2fapp.js",
      "/api/documents/folder?repo=proj&path=..",
      "/api/documents/folder?repo=proj&path=ignored",
      "/api/documents/folder?repo=proj&path=.git",
      "/api/documents/folder?repo=proj&path=docs/",
      "/api/documents/folder?repo=proj&path=to-folder",
      "/api/documents/files?repo=nope",
      "/api/documents/file?path=docs/one.md",
    ];
    for (const get of [ask, phone])
      for (const path of requests) {
        const a = await get(path);
        expect([path, a.status]).toEqual([path, 404]);
        expect(a.text).not.toContain("THE SECRET");
        expect(a.text).not.toContain("[core]");
      }
    const all = await listed("");
    expect(all.filter((l: string) => hidden.some((h) => l.endsWith(` ${h}`)))).toEqual([]);
  });

  it("s-0403: follows a link to a file of the repo, and no folder that leads out", async () => {
    symlinkSync("docs/one.md", join(proj, "link.md"));
    const away = join(top, `away${n}`);
    renameSync(join(proj, "docs"), away);
    symlinkSync(away, join(proj, "docs"));
    expect((await listed()).filter((l: string) => l.includes(".md"))).toEqual([]);
    expect(await statusOf(ask(fileUrl("docs/one.md")))).toBe(404);
    expect(await statusOf(ask("/docs/proj/docs/one.md"))).toBe(404);
    rmSync(join(proj, "docs"));
    renameSync(away, join(proj, "docs"));
    const a = await ask(fileUrl("link.md"));
    expect([a.status, a.json.kind, a.json.text]).toEqual([200, "markdown", DOC]);
  });
});

describe("the documents API (r-4808)", () => {
  it("s-81cf: lists the root first, then the projects on disk", async () => {
    expect((await ask("/api/documents/repos")).json).toEqual([
      { name: "raft-flume", kind: "root" },
      { name: "proj", kind: "project" },
      { name: "other", kind: "project" },
    ]);
    const all = (await ask("/api/documents/files")).json;
    expect(all).toContainEqual(expect.objectContaining({ repo: "other", path: "notes.md" }));
    expect(all).toContainEqual(expect.objectContaining({ repo: "raft-flume", path: "README.md" }));
  });

  it("s-eebf: lists a folder", async () => {
    const at = new Date("2026-02-03T04:05:06.000Z");
    utimesSync(join(proj, "src/a.ts"), at, at);
    const topFolder = (await ask("/api/documents/folder?repo=proj&path=")).json;
    expect(topFolder.folders).toEqual([{ name: "docs" }, { name: "src" }]);
    expect(topFolder.files.map((f: any) => f.name)).toEqual([
      "Makefile",
      "new.yaml",
      "page.html",
      "pic.png",
      "pic.svg",
    ]);
    expect((await ask("/api/documents/folder?repo=proj&path=src")).json).toEqual({
      repo: "proj",
      path: "src",
      version: expect.any(String),
      names_version: expect.any(String),
      folders: [],
      files: [
        { name: "a.ts", path: "src/a.ts", kind: "text", changed: at.toISOString(), size: 20 },
      ],
    });
  });

  it("s-3b92: leaves a hidden folder out of its parent's list, and opens it by address", async () => {
    write(proj, {
      ".notes/a.md": "a\n",
      ".notes/.b.md": "b\n",
      ".notes/sub/c.md": "c\n",
    });
    const topFolder = (await ask("/api/documents/folder?repo=proj&path=")).json;
    expect(topFolder.folders).toEqual([{ name: "docs" }, { name: "src" }]);
    for (const address of ["/docs/proj/.notes/", "/docs/proj/.notes"])
      expect(await statusOf(ask(address)), address).toBe(200);
    const notes = await ask("/api/documents/folder?repo=proj&path=.notes");
    expect(notes.status).toBe(200);
    expect(notes.json.folders).toEqual([{ name: "sub" }]);
    expect(notes.json.files.map((f: any) => f.path)).toEqual([".notes/a.md"]);
    for (const [path, text] of [
      [".notes/a.md", "a\n"],
      [".notes/.b.md", "b\n"],
      [".notes/sub/c.md", "c\n"],
    ] as const) {
      expect(await statusOf(ask(`/docs/proj/${path}`)), path).toBe(200);
      const file = await ask(fileUrl(path));
      expect([file.status, file.json.text], path).toEqual([200, text]);
    }
  });

  it("s-b709: shows a folder with only hidden files as empty, and does not list it", async () => {
    // In "mixed" git lists the hidden file first.
    write(proj, { "bare/.keep": "", "mixed/.keep": "", "mixed/z.md": "z\n" });
    const topFolder = (await ask("/api/documents/folder?repo=proj&path=")).json;
    expect(topFolder.folders).toEqual([{ name: "docs" }, { name: "mixed" }, { name: "src" }]);
    const bare = await ask("/api/documents/folder?repo=proj&path=bare");
    expect(bare.status).toBe(200);
    expect(bare.json).toMatchObject({ repo: "proj", path: "bare", folders: [], files: [] });
    expect(await statusOf(ask("/docs/proj/bare/"))).toBe(200);
  });

  it("s-cc82: looks up where links lead", async () => {
    write(proj, {
      ".notes/a.md": "a\n",
      ".notes/ONE.md": "another one\n",
      "docs/\u00c9tude.md": "e\n",
    });
    symlinkSync("docs/one.md", join(proj, "link.md"));
    const find = async (paths: string[], names: string[], name = "proj") => {
      const pairs = [
        ["repo", name],
        ...paths.map((p) => ["path", p]),
        ...names.map((x) => ["name", x]),
      ];
      const a = await ask(`/api/documents/lookup?${new URLSearchParams(pairs)}`);
      return a.status === 200 ? a.json : a.status;
    };
    const there = ["docs/one.md", "pic.png", ".notes/a.md", "link.md", "docs", ".notes"];
    const not = ["secret.txt", "ignored", "none.md", "../raft-flume/README.md", "", ".git/config"];
    expect(await find([...there, ...not], [])).toEqual({
      files: [
        { path: "docs/one.md", kind: "markdown" },
        { path: "pic.png", kind: "image" },
        { path: ".notes/a.md", kind: "markdown" },
        { path: "link.md", kind: "markdown" },
      ],
      folders: ["docs", ".notes"],
    });
    const named = async (name: string) =>
      (await find([], [name])).files.map((f: any) => f.path).sort();
    expect(await named("one")).toEqual([".notes/ONE.md", "docs/one.md"]);
    expect(await named("One.MD")).toEqual([".notes/ONE.md", "docs/one.md"]);
    expect(await named("\u00e9TUDE")).toEqual(["docs/\u00c9tude.md"]);
    expect(await named("deep")).toEqual([]);
    expect((await find(["docs/one.md"], ["one"])).files).toHaveLength(2);
    expect(await find([], [])).toEqual({ files: [], folders: [] });
    expect(await find([""], [""])).toEqual({ files: [], folders: [] });
    expect(await find(["docs/one.md"], [], "nope")).toBe(404);
  });

  it("s-9ae2: lists the 10 files changed last, of one repo or of all", async () => {
    const other = join(ws, "other");
    const day = (dir: string, path: string, at: number) => {
      write(dir, { [path]: path.endsWith(".bin") ? "x\u0000y" : "x\n" });
      const time = new Date(Date.UTC(2030, 0, at));
      utimesSync(join(dir, path), time, time);
    };
    for (let i = 1; i <= 12; i++) day(i % 4 === 0 ? other : proj, `new/${i}.md`, i);
    for (const path of [".hidden.md", ".notes/a.md", "secret.txt", "ignored/deep.md", "z.bin"])
      day(proj, path, 20);
    const recent = async (query: string) =>
      (await ask(`/api/documents/recent${query}`)).json.map((f: any) => `${f.repo} ${f.path}`);
    const all = Array.from({ length: 12 }, (_, i) => 12 - i);
    const named = (i: number) => `${i % 4 === 0 ? "other" : "proj"} new/${i}.md`;
    expect(await recent("")).toEqual(all.slice(0, 10).map(named));
    const own = await recent("?repo=proj");
    expect(own).toHaveLength(10);
    expect(own.slice(0, 9)).toEqual(all.filter((i) => i % 4 !== 0).map(named));
    const [first] = (await ask("/api/documents/recent?repo=proj")).json;
    const changed = new Date(Date.UTC(2030, 0, 11)).toISOString();
    expect(first).toEqual({ repo: "proj", path: "new/11.md", kind: "markdown", changed });
    expect(await statusOf(ask("/api/documents/recent?repo=nope"))).toBe(404);
  });

  it("s-7f93: sends a file's text unchanged, and none for an image", async () => {
    const one = (await ask(fileUrl("docs/one.md"))).json;
    expect(one).toMatchObject({ repo: "proj", path: "docs/one.md", kind: "markdown" });
    expect([one.text, one.truncated, one.size]).toEqual([DOC, false, DOC.length]);
    const html = await ask(fileUrl("page.html"));
    expect(html.headers["content-type"]).toContain("application/json");
    expect(html.json.text).toBe("<script>alert(1)</script>\n");
    const png = (await ask(fileUrl("pic.png"))).json;
    expect([png.kind, png.truncated, "text" in png]).toEqual(["image", false, false]);
  });

  it("s-9f72: cuts a long text file between characters", async () => {
    const start = "a".repeat(1024 * 1024 - 1);
    write(proj, { "big.txt": start });
    appendFileSync(join(proj, "big.txt"), "\u00e9 and more\n");
    const big = (await ask(fileUrl("big.txt"))).json;
    expect([big.truncated, big.size]).toEqual([true, 1024 * 1024 + 11]);
    expect(big.text).toBe(start);
  });

  it("s-4e64: takes GET and HEAD only", async () => {
    for (const path of [
      "/api/documents/repos",
      "/api/changes?repo=proj&folder=",
      "/api/changes?waiting=1",
      "/api/waiting",
      "/waiting",
    ]) {
      expect(await statusOf(ask(path, { method: "POST" }))).toBe(405);
      expect(await statusOf(ask(path, { method: "HEAD" }))).toBe(200);
    }
  });
});

describe("whether something changed (r-3817)", () => {
  const changes = (query: Record<string, string>, name = "proj") =>
    ask(`/api/changes?${new URLSearchParams({ repo: name, ...query })}`);
  const ofFile = async (path: string) => (await changes({ file: path })).json;
  const ofFolder = async (path: string) => (await changes({ folder: path })).json.folder;
  const day = new Date(Date.UTC(2030, 0, 1));

  it("s-5246: another version for each change, the same without one", async () => {
    const at = join(proj, "docs/one.md");
    const seen = new Set<string>();
    const names = (await ofFile("docs/one.md")).names;
    /** The file's version: new after `change`, and the same when asked again and in the reply. */
    const fileAfter = async (change: () => void) => {
      change();
      const now = await ofFile("docs/one.md");
      expect(seen).not.toContain(now.file);
      seen.add(now.file);
      expect(now.names).toBe(names);
      expect(await ofFile("docs/one.md")).toEqual(now);
      expect((await ask(fileUrl("docs/one.md"))).json.version).toBe(now.file);
    };
    await fileAfter(() => {});
    await fileAfter(() => writeFileSync(at, "new\n"));
    await fileAfter(() => utimesSync(at, day, day));
    await fileAfter(() => {
      write(proj, { "docs/.other": "two\n" });
      utimesSync(join(proj, "docs/.other"), day, day);
      renameSync(join(proj, "docs/.other"), at);
    });

    write(proj, { "docs/sub/.keep": "" });
    const folders = new Set<string>();
    const last = { names };
    const folderAfter = async (change: () => void, newNames: boolean) => {
      change();
      const now = await ofFolder("docs");
      expect(folders).not.toContain(now);
      folders.add(now);
      expect(await ofFolder("docs")).toBe(now);
      const reply = (await ask("/api/documents/folder?repo=proj&path=docs")).json;
      expect(reply.version).toBe(now);
      const file = await ofFile("docs/one.md");
      expect(reply.names_version).toBe(file.names);
      expect(file.names !== last.names).toBe(newNames);
      last.names = file.names;
    };
    await folderAfter(() => {}, false);
    await folderAfter(() => write(proj, { "docs/new.md": "1\n" }), true);
    await folderAfter(() => write(proj, { "docs/new.md": "longer\n" }), false);
    await folderAfter(() => write(proj, { "docs/sub/deep/a.md": "a\n" }), false);
    await folderAfter(() => rmSync(join(proj, "docs/sub/deep"), { recursive: true }), false);
    await folderAfter(() => rmSync(join(proj, "docs/one.md")), true);
    const topFolder = (await ask("/api/documents/folder?repo=proj&path=")).json;
    expect(topFolder.version).toBe(await ofFolder(""));
    expect(topFolder.names_version).toBe((await ofFile("Makefile")).names);
  });

  it("s-6329: a version for what cannot be shown, which tells nothing", async () => {
    write(top, { [`outside${n}/out.md`]: "THE SECRET\n" });
    symlinkSync(join(top, `outside${n}/out.md`), join(proj, "out.md"));
    symlinkSync(join(top, `outside${n}`), join(proj, "away"));
    const outside = ["out.md", "away", "away/out.md", "..", "../raft-flume/README.md"];
    const inGit = [".git", ".git/config", ".git/bnkg"];
    const paths = ["secret.txt", "ignored", "none.md", "none/a.md", ...outside, ...inGit];
    const look = async () => {
      const files = await Promise.all(paths.map((file) => changes({ file })));
      const folders = await Promise.all(paths.map((folder) => changes({ folder })));
      for (const a of files)
        expect([a.status, Object.keys(a.json)]).toEqual([200, ["file", "names"]]);
      for (const a of folders) expect([a.status, Object.keys(a.json)]).toEqual([200, ["folder"]]);
      return [...files.map((a) => a.json.file), ...folders.map((a) => a.json.folder)];
    };
    const before = await look();
    expect(new Set(before).size).toBe(before.length);
    for (const version of before) expect(version).toMatch(/^[\w-]{22}$/);
    write(top, { [`outside${n}/out.md`]: "changed\n", [`outside${n}/more.md`]: "x\n" });
    write(root, { "README.md": "changed\n" });
    write(proj, { ".git/bnkg": "x\n" });
    expect(await look()).toEqual(before);
    expect((await changes({ file: "docs/one.md" }, "nope")).status).toBe(404);
    expect((await changes({})).status).toBe(404);
  });
});

describe("the pages (r-00b8, r-e41a)", () => {
  it("s-c349: answers the UI's page for repos, folders and files", async () => {
    for (const path of [
      "/docs",
      "/docs/",
      "/waiting",
      "/docs/proj",
      "/docs/proj/",
      "/docs/proj/docs",
      "/docs/proj/docs/",
      "/docs/proj/docs/one.md",
      "/docs/proj/docs/two%20words.md?x=1",
      "/docs/proj/src/a.ts",
    ]) {
      const a = await ask(path);
      expect([path, a.status, a.text]).toEqual([path, 200, PAGE]);
    }
    const missing = await ask("/docs/proj/docs/three.md");
    expect([missing.status, missing.text]).toEqual([404, PAGE]);
  });

  it("s-1a94: sends the built files", async () => {
    const a = await ask("/ui/assets/app.js");
    expect([a.status, a.text]).toEqual([200, "console.log(1);\n"]);
    expect(a.headers["content-type"]).toContain("text/javascript");
    for (const path of ["/ui/assets/none.js", "/ui/src/main.tsx", "/ui/assets", "/ui", "/ui/"])
      expect(await statusOf(ask(path))).toBe(404);
  });

  it("s-3cb2: says how to build a UI that is missing or out of date", async () => {
    expect(uiBuild(ui)).toBe("ready");
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(ui, "src/main.tsx"), later, later);
    expect(uiBuild(ui)).toBe("stale");
    const stale = await ask("/docs");
    rmSync(join(ui, "dist"), { recursive: true });
    expect(uiBuild(ui)).toBe("missing");
    const missing = await ask("/docs/proj/docs/one.md");
    for (const a of [stale, missing]) {
      expect(a.status).toBe(503);
      expect(a.text).toContain("npm ci --omit=dev, then npm run build");
    }
    expect(await statusOf(ask("/docs/proj/secret.txt"))).toBe(404);
    expect(await statusOf(ask("/api/documents/repos"))).toBe(200);
  });

  it("s-fec6: sends nothing of a document that could run", async () => {
    const svg = await ask("/docs/proj/pic.svg");
    expect([svg.status, svg.text]).toEqual([200, SVG]);
    expect(svg.headers["content-type"]).toBe("image/svg+xml");
    expect(svg.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(svg.headers["content-security-policy"]).toContain("sandbox");
    expect(svg.headers["content-security-policy"]).not.toContain("script-src");
    const html = await ask("/docs/proj/page.html");
    expect(html.text).toBe(PAGE);
    for (const a of [html, svg, await ask("/ui/assets/app.js"), await ask(fileUrl("page.html"))])
      expect(a.headers["x-content-type-options"]).toBe("nosniff");
    expect(html.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(html.headers["content-security-policy"]).not.toContain("unsafe");
    const png = await ask("/docs/proj/pic.png");
    expect(png.headers["content-type"]).toBe("image/png");
  });
});

/** A port nothing listens on just now. */
async function freePort(): Promise<number> {
  const s = createServer();
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r));
  const { port } = s.address() as AddressInfo;
  await new Promise((r) => s.close(r));
  return port;
}

/** Run flume serve, give the address it prints, and stop it. */
async function served(...args: string[]): Promise<string> {
  const child = spawn("node", [bin, "serve", ...args], { cwd: ws, env });
  const exited = new Promise((r) => child.once("exit", r));
  try {
    return await serveAddress(child);
  } finally {
    child.kill("SIGTERM");
    await exited;
  }
}

describe("the settings daemon_port and ui_url (r-6b69, r-a90a)", () => {
  it("s-84b8: serve listens on daemon_port, and --port overrides it", async () => {
    const port = await freePort();
    config(`daemon_port: ${port}\n`);
    expect(await served()).toBe(`http://127.0.0.1:${port}`);
    expect(await served("--port", "0")).not.toBe(`http://127.0.0.1:${port}`);
  });

  it("s-cc18: serve exits 1 on a daemon_port it cannot use", () => {
    const taken = new URL(d.url).port;
    for (const value of ["web", "0", "65536", "-1", "80.5", taken]) {
      config(`daemon_port: ${value}\n`);
      const r = run(env, ws, ["serve"]);
      expect([value, r.status]).toEqual([value, 1]);
      expect(r.stderr).toContain("daemon_port");
      expect(existsSync(join(ws, ".flume/daemon.json"))).toBe(false);
    }
  });

  it("s-5334: flume clone brings no daemon_port, no ui_url and no login", () => {
    config(`daemon_port: 4300\nui_url: https://${UI_HOST}\n`);
    write(ws, { ".flume/.env": "FLUME_UI_USERNAME=someone\n" });
    const into = join(top, `clone${n}`);
    const src = join(top, `tasks${n}`);
    repo(src, { "flume.yaml": "dir: flume\n", "flume/migrations.yaml": startText() });
    const r = run(env, top, ["clone", src, into]);
    expect([r.status, r.stderr]).toEqual([0, ""]);
    const cfg = parse(readFileSync(join(into, ".flume/config.yaml"), "utf8"));
    expect(cfg).toHaveProperty("root");
    expect(cfg).not.toHaveProperty("daemon_port");
    expect(cfg).not.toHaveProperty("ui_url");
    expect(existsSync(join(into, ".flume/.env"))).toBe(false);
  });

  it("gives the UI's address, adding daemon_port where the address names no port", () => {
    const address = (lines: string) => {
      config(lines);
      return uiAddress(ws);
    };
    expect(address("")).toBeUndefined();
    expect(address("ui_url: https://h.example\n")).toBe("https://h.example");
    expect(address("ui_url: https://h.example/\ndaemon_port: 4300\n")).toBe(
      "https://h.example:4300",
    );
    expect(address("ui_url: https://h.example\ndaemon_port: 443\n")).toBe("https://h.example");
    expect(address("ui_url: http://h.example\ndaemon_port: 80\n")).toBe("http://h.example");
    expect(address("ui_url: https://h.example:443\ndaemon_port: 4300\n")).toBe(
      "https://h.example:443",
    );
    expect(address("ui_url: http://h.example:8080\ndaemon_port: 4300\n")).toBe(
      "http://h.example:8080",
    );
  });
});
