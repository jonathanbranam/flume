// The login that stands before the pages on the human's other devices (htdj):
// design/specs/documents.md. Usernames and passwords are made up, and the hashes are quick ones.
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { entryFile, writeEntry } from "../src/core/agents.ts";
import { type Daemon, hashPassword, startDaemon } from "../src/daemon/index.ts";
import { startText } from "../src/migrations/format.ts";
import { type Asked, asker, builtUi, PAGE, phoneAt, UI_HOST } from "./documents-fixture.ts";
import { git, register, repo, run, sandbox, write } from "./layout-fixture.ts";

const USER = "someone";
const PASSWORD = "made up & 100% caf\u00e9";
const QUICK = { N: 16, r: 8, p: 1 };
const HASH = await hashPassword(PASSWORD, QUICK);
const ORIGIN = `https://${UI_HOST}`;
const DOC = "/docs/proj/docs/one.md";
const DAY_MS = 86_400_000;

const { top, env } = sandbox("flume-login-");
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
let d: Daemon;
const daemons: Daemon[] = [];
const { ask, phone } = asker(() => d.url);

/** A workspace with a flume root, a project and a ui_url, and no login. */
function workspace(): string {
  const at = join(top, `ws${++n}`);
  repo(join(at, "raft-flume"), { "flume/migrations.yaml": startText() });
  register(join(at, "raft-flume"), "proj");
  repo(join(at, "proj"), { "docs/one.md": "one\n", "pic.svg": "<svg/>\n" });
  write(at, {
    ".flume/config.yaml": `root: raft-flume\npush_tasks_repo: false\nui_url: ${ORIGIN}\n`,
  });
  return at;
}
async function start(at = ws, wrongPasswordWaitMs = 20): Promise<Daemon> {
  const uiDir = join(top, "ui");
  const root = join(at, "raft-flume");
  const made = await startDaemon({ root, workspace: at, uiDir, wrongPasswordWaitMs });
  daemons.push(made);
  return made;
}

const dotEnv = (text: string, at = ws) => write(at, { ".flume/.env": text });
const lines = (username = USER, hash = HASH) =>
  `FLUME_UI_USERNAME=${username}\nFLUME_UI_PASSWORD_HASH=${hash}\n`;
const sessionsFile = () => join(ws, ".flume", "ui-sessions.json");

beforeEach(async () => {
  if (n === 0) builtUi(join(top, "ui"));
  ws = workspace();
  d = await start();
});
afterEach(async () => {
  await Promise.all(daemons.splice(0).map((one) => one.close()));
});

/** A browser on another device: it keeps its cookies by name, for the whole host. */
function device(url = () => d.url) {
  const cookies = new Map<string, string>();
  const go = async (path: string, o: Asked = {}) => {
    const cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const a = await phoneAt(url(), path, {
      ...o,
      headers: { ...(cookie ? { cookie } : {}), ...o.headers },
    });
    for (const line of a.headers["set-cookie"] ?? []) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line) as unknown as [string, string, string];
      if (/; Max-Age=0(;|$)/.test(line)) cookies.delete(name);
      else cookies.set(name, value);
    }
    return a;
  };
  const logIn = (username = USER, password = PASSWORD, path = DOC, headers = {}) =>
    go(path, {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/x-www-form-urlencoded", ...headers },
      body: new URLSearchParams({ username, password }).toString(),
    });
  return { cookies, go, logIn, reads: async () => (await go(DOC)).status === 200 };
}
async function loggedIn() {
  const one = device();
  expect((await one.logIn()).status).toBe(303);
  return one;
}

/** A request that waits on the human, as the page has it. */
async function waitingRequest() {
  const post = async (path: string, body: object) => {
    const a = await ask(path, { method: "POST", body: JSON.stringify(body) });
    expect(a.status, a.text).toBeLessThan(300);
    return a.json;
  };
  const { id } = await post("/api/tasks", { title: "One", area: "misc", assignee: "a" });
  const asked = { actor: "a", assignee: "human", for: "decision", standalone: true };
  await post(`/api/tasks/${id}/ask`, { ...asked, details: "Go?" });
  return (await ask("/api/waiting")).json.requests[0];
}
const answerPath = (id: string) => `/api/waiting/${id}/answer`;
/** The answer that the page sends for it. */
const sent = (r: any, answer: string, comments = "", headers: Record<string, string> = {}) => ({
  method: "POST",
  headers: { origin: ORIGIN, "content-type": "application/json", ...headers },
  body: JSON.stringify({ answer, comments, key: r.key, sha256: r.sha256 }),
});

const LOGIN_PAGE = /<form method="post">/;
const READING = [
  ...["/docs", DOC, "/docs/proj/docs/", "/docs/proj/pic.svg", "/docs/proj/none.md"],
  "/waiting",
];
const DATA = [
  "/ui/assets/app.js",
  "/ui/none.js",
  "/api/documents/repos",
  "/api/documents/files",
  "/api/documents/recent",
  "/api/documents/recent?repo=none",
  "/api/documents/lookup?repo=proj&path=docs/one.md",
  "/api/documents/lookup?repo=proj&path=none.md&name=one",
  "/api/documents/file?repo=proj&path=docs/one.md",
  "/api/documents/file?repo=proj&path=none.md",
  "/api/changes?repo=proj&file=docs/one.md",
  "/api/changes?repo=proj&folder=none",
  "/api/changes?waiting=1",
  "/api/waiting",
];

describe("before logging in (r-4903)", () => {
  it("s-bbf8: shows the login and nothing else, whether or not a file is there", async () => {
    dotEnv(lines());
    const pages = await Promise.all(["/", ...READING].map((path) => phone(path)));
    for (const a of pages) {
      expect([a.status, a.text]).toEqual([401, pages[0]?.text]);
      expect(a.text).toMatch(LOGIN_PAGE);
      expect(a.headers["cache-control"]).toBe("no-store");
    }
    const data = await Promise.all(DATA.map((path) => phone(path)));
    for (const a of data) expect([a.status, a.json]).toEqual([401, data[0]?.json]);
    expect(Object.keys(data[0]?.json)).toEqual(["error"]);
    for (const path of [...READING, ...DATA]) {
      const a = await phone(path, { method: "HEAD" });
      expect([path, a.status, a.text]).toEqual([path, 401, ""]);
    }
    // A cookie that is not a session's is no login.
    const name = [...(await loggedIn()).cookies.keys()][0];
    for (const cookie of [`${name}=`, `${name}=x`, "other=1", name as string])
      expect((await phone(DOC, { headers: { cookie } })).status).toBe(401);
  });

  it("s-9dc3: gives a device that is logged in every reading address", async () => {
    const reads = [
      "/api/documents/files",
      "/api/documents/recent",
      "/api/documents/lookup?repo=proj&path=docs/one.md&name=one",
      "/api/changes?repo=proj&file=docs/one.md",
      "/api/changes?waiting=1",
      "/api/waiting",
    ];
    for (const path of reads) expect((await phone(path)).status, path).toBe(200);
    dotEnv(lines());
    const one = await loggedIn();
    for (const method of ["GET", "HEAD"])
      for (const path of reads) {
        const a = await one.go(path, { method });
        expect([path, a.status, a.headers["cache-control"]]).toEqual([path, 200, "no-store"]);
      }
    for (const path of reads) expect((await phone(path, { method: "POST" })).status).toBe(403);
  });

  it("s-761a: with no login set reads as before, and posts to nothing", async () => {
    vi.stubEnv("FLUME_UI_USERNAME", USER);
    vi.stubEnv("FLUME_UI_PASSWORD_HASH", HASH);
    try {
      for (const text of [undefined, "", "OTHER=1\n", lines().replace(/^/gm, "# ")]) {
        if (text !== undefined) dotEnv(text);
        const a = await phone("/docs");
        expect([a.status, a.text], text).toEqual([200, PAGE]);
        expect((await device().logIn()).status, text).toBe(403);
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("s-9b95: takes a change of the file at once", async () => {
    expect((await phone("/docs")).status).toBe(200);
    dotEnv(lines());
    expect((await phone("/docs")).status).toBe(401);
    rmSync(join(ws, ".flume/.env"));
    expect((await phone("/docs")).status).toBe(200);
  });

  it("s-7ced: needs no login on this computer", async () => {
    write(ws, { ".flume/daemon.json": JSON.stringify({ url: d.url, pid: process.pid, root: ws }) });
    for (const text of [lines(), "FLUME_UI_USERNAME=someone\n"]) {
      dotEnv(text);
      expect((await ask("/docs")).text).toBe(PAGE);
      expect((await ask("/api/documents/repos")).status).toBe(200);
      const body = JSON.stringify({ area: "misc", title: "made here" });
      expect((await ask("/api/tasks", { method: "POST", body })).status).toBe(201);
      expect(run(env, join(ws, "proj"), ["check"]).status).toBe(0);
    }
  });
});

describe("what another device may do with a login set (r-64d1)", () => {
  const agent = {
    "x-flume-agent": "a",
    "x-flume-session": "new-session",
    "x-flume-inbox": "%2Ftmp%2Fa.sock",
    "x-flume-claude-pid": "77",
  };
  /** Whether agent a has the one notification, and has not read it. */
  const stillUnread = async () => {
    const { notifications } = (await ask("/api/agents/a/notifications")).json;
    return notifications.length === 1 && notifications[0].read === "";
  };
  /** Register agent a and leave it a notice to collect. */
  async function owedNotice() {
    const at = "2026-01-01T00:00:00.000Z";
    const where = { pane: "", folder: ws };
    writeEntry({ name: "a", ...where, project: "", role: "", created: at, last_launch: at });
    const body = JSON.stringify({ tokens: 210_000, session: "s" });
    expect((await ask("/api/agents/a/context", { method: "POST", body })).status).toBe(200);
  }

  it("s-9dc3, s-f7a7: reads once logged in, and its agent headers are ignored", async () => {
    dotEnv(lines());
    const phoneIn = await loggedIn();
    await owedNotice();
    const entry = readFileSync(entryFile("a"), "utf8");
    for (const method of ["GET", "HEAD"])
      for (const path of ["/docs", "/ui/assets/app.js", "/api/documents/repos"]) {
        const a = await phoneIn.go(path, { method, headers: agent });
        expect(a.status).toBe(200);
        expect(JSON.stringify(a)).not.toContain("handover");
      }
    expect(readFileSync(entryFile("a"), "utf8")).toBe(entry);
    expect(await stillUnread()).toBe(true);
  });

  it("s-96e5: changes nothing, before logging in and after", async () => {
    dotEnv(lines());
    const body = JSON.stringify({ area: "misc", title: "kept" });
    const { id } = (await ask("/api/tasks", { method: "POST", body })).json;
    await owedNotice();
    const entry = readFileSync(entryFile("a"), "utf8");
    const root = join(ws, "raft-flume");
    const head = git(root, "rev-parse", "HEAD");
    for (const one of [device(), await loggedIn()]) {
      for (const path of ["/api/status", "/api/tasks", `/api/tasks/${id}`, "/docsx", "/api/agents"])
        expect([path, (await one.go(path, { headers: agent })).status]).toEqual([path, 403]);
      const paths = ["/", "/docs", "/ui/x", "/api/documents/repos", "/api/tasks"];
      for (const method of ["POST", "PATCH", "PUT", "DELETE", "OPTIONS"])
        for (const path of [...paths, `/api/tasks/${id}`, `/api/tasks/${id}/close`, "/api/stop"]) {
          const a = await one.go(path, { method, headers: agent });
          expect([method, path, a.status]).toEqual([method, path, 403]);
        }
      // Nor near the address of an answer.
      const own = { origin: ORIGIN, "content-type": "application/json" };
      for (const [method, path] of [
        ...["GET", "HEAD", "PUT", "PATCH", "DELETE", "OPTIONS"].map((m) => [m, answerPath(id)]),
        ["POST", `${answerPath(id)}/`],
        ["POST", `${answerPath(id)}?x=1`],
        ["POST", `${answerPath(id)}/x`],
        ["POST", `/api/waiting/${id}`],
        ["POST", "/api/waiting"],
        ["POST", "/api/waiting//answer"],
        ["POST", `/api/waiting/../tasks/${id}/answer`],
        ["POST", `/api/tasks/${id}/return`],
      ] as [string, string][]) {
        const a = await one.go(path, { method, headers: { ...own, ...agent }, body: "{}" });
        expect([method, path, a.status]).toEqual([method, path, 403]);
      }
      // Nor with the page's own Origin, where the login is not posted.
      for (const path of ["/ui/x", "/api/documents/repos", "/api/tasks", `/api/tasks/${id}/close`])
        expect((await one.logIn(USER, PASSWORD, path)).status).toBe(403);
    }
    expect(readFileSync(entryFile("a"), "utf8")).toBe(entry);
    expect(git(root, "rev-parse", "HEAD")).toBe(head);
    expect(git(root, "status", "--porcelain")).toBe("");
    expect(await stillUnread()).toBe(true);
  });
});

describe("an answer from another device (r-193e)", () => {
  const agent = { "x-flume-agent": "a", "x-flume-session": "s2" };
  const register = () => {
    const at = "2026-01-01T00:00:00.000Z";
    const where = { pane: "", folder: ws };
    writeEntry({ name: "a", ...where, project: "", role: "", created: at, last_launch: at });
  };

  it("s-80ba: needs a login", async () => {
    register();
    const entry = readFileSync(entryFile("a"), "utf8");
    const r = await waitingRequest();
    const one = device();
    const answer = async () =>
      (await one.go(answerPath(r.id), sent(r, "approved", "", agent))).status;
    const can = async () => (await one.go("/api/waiting")).json?.can_answer;
    expect([await answer(), await can()]).toEqual([403, false]);
    dotEnv("FLUME_UI_USERNAME=x\n");
    expect(await answer()).toBe(503);
    dotEnv(lines());
    expect([await answer(), await can()]).toEqual([401, undefined]);
    expect((await ask("/api/waiting")).json.requests[0].key).toBe(r.key);
    await one.logIn();
    expect([await can(), await answer()]).toEqual([true, 200]);
    const t = (await ask(`/api/tasks/${r.id}`)).json;
    expect([t.assignee, t.comments.includes("by the human in the web UI")]).toEqual(["a", true]);
    const history = (await ask(`/api/tasks/${r.id}/history`)).json;
    expect(history.at(-2)).toMatchObject({ action: "return", by: "human", via: "ui" });
    expect(readFileSync(entryFile("a"), "utf8")).toBe(entry);
  });

  it("s-4874: from another web site", async () => {
    dotEnv(lines());
    const r = await waitingRequest();
    const one = await loggedIn();
    for (const origin of ["https://evil.example", `${ORIGIN}:4518`, "null", "", d.url]) {
      const a = await one.go(answerPath(r.id), sent(r, "approved", "", { origin }));
      expect([origin, a.status]).toEqual([origin, 403]);
    }
    for (const type of ["text/plain", "application/x-www-form-urlencoded"]) {
      const a = await one.go(answerPath(r.id), sent(r, "approved", "", { "content-type": type }));
      expect([type, a.status]).toEqual([type, 415]);
    }
    expect((await ask("/api/waiting")).json.requests[0].key).toBe(r.key);
  });
});

describe("a login that is wrong (r-c7a2)", () => {
  it("s-c738: lets no one in, and says nothing of the file", async () => {
    const hashLine = `FLUME_UI_PASSWORD_HASH=${HASH}\n`;
    const wrong: [string, string | Buffer][] = [
      ["only the username", `FLUME_UI_USERNAME=${USER}\n`],
      ["only the hash", hashLine],
      ["an empty username", lines("")],
      ["an empty hash", lines(USER, "")],
      ["another name", `${lines()}FLUME_UI_PASSWORD=${USER}\n`],
      ["a name of two words", `${lines()}FLUME_UI_PASSWORD HASH=${USER}\n`],
      ["a name with no =", "FLUME_UI_USERNAME\n"],
      ["a name with no =, and a hash", `OTHER=1\n  FLUME_UI_USERNAME ${USER}\n${hashLine}`],
      ["not a hash", lines(USER, PASSWORD)],
      ["half a hash", lines(USER, HASH.slice(0, -5))],
      ["another encoding", Buffer.from(lines(), "utf16le")],
    ];
    const file = join(ws, ".flume/.env");
    const refused = async (what: string) => {
      const pages = ["/", ...READING].map((path) => phone(path));
      for (const a of await Promise.all([...pages, device().logIn()])) {
        expect([a.status, a.headers["content-type"]], what).toEqual([
          503,
          "text/html; charset=utf-8",
        ]);
        expect(a.text, what).not.toMatch(/FLUME_UI|someone|scrypt|made up|\.env|<form/);
        expect(a.headers["set-cookie"], what).toBeUndefined();
      }
      for (const a of await Promise.all(DATA.map((path) => phone(path)))) {
        expect([a.status, Object.keys(a.json)], what).toEqual([503, ["error"]]);
        expect(a.text, what).not.toMatch(/FLUME_UI|someone|scrypt|made up|\.env/);
      }
      expect((await phone("/api/tasks")).status, what).toBe(403);
      expect((await phone("/api/tasks", { method: "POST" })).status, what).toBe(403);
    };
    for (const [what, text] of wrong) {
      writeFileSync(file, text);
      await refused(what);
    }
    rmSync(file);
    mkdirSync(file);
    await refused("a folder");
  });
});

describe("logging in (r-4534)", () => {
  it("s-41d4: leads to the page asked for", async () => {
    dotEnv(lines());
    for (const path of [`${DOC}?a=b%20c&d`, "/docs", "/", "/docs/proj/pic.svg", "/waiting"]) {
      const one = device();
      expect((await one.go(path)).status).toBe(401);
      const a = await one.logIn(USER, PASSWORD, path);
      expect([a.status, a.headers.location]).toEqual([303, path]);
      const shown = await one.go(path);
      expect(shown.status).toBe(path === "/" ? 302 : 200);
      expect(shown.headers["set-cookie"]).toBeUndefined();
    }
  });

  it("s-ff70: says the same of a wrong username and a wrong password", async () => {
    dotEnv(lines());
    const one = device();
    const answers = [
      await one.logIn("<b>no", PASSWORD),
      await one.logIn(USER, "<b>no"),
      await one.logIn("<b>no", "<b>no"),
      await one.logIn("", ""),
      await one.go(DOC, { method: "POST", headers: { origin: ORIGIN }, body: "x" }),
    ];
    for (const a of answers) {
      expect([a.status, a.text]).toEqual([401, answers[0]?.text]);
      expect(a.text).toMatch(LOGIN_PAGE);
      expect(a.text).toContain("Wrong username or password");
      expect(a.text).not.toContain("<b>no");
      expect(a.headers["set-cookie"]).toBeUndefined();
    }
    expect(await one.reads()).toBe(false);
  });

  it("s-62f1: works with the lines flume ui hash-password prints", async () => {
    const made = run(env, top, ["ui", "hash-password", "jo"], `${PASSWORD}\n`);
    dotEnv(made.stdout);
    const one = device();
    expect((await one.logIn("jo")).status).toBe(303);
    expect(await one.reads()).toBe(true);
  });

  it("s-43d0: has a page with no script, and a cookie that scripts cannot read", async () => {
    dotEnv(lines());
    const page = await phone(DOC);
    expect(page.text).not.toMatch(/<script|src=|href=|action=|https?:/);
    const policy = page.headers["content-security-policy"];
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("form-action 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("script-src");
    expect(page.headers["referrer-policy"]).toBe("same-origin");
    expect(page.headers["x-content-type-options"]).toBe("nosniff");
    const cookie = (await device().logIn()).headers["set-cookie"];
    expect(cookie).toHaveLength(1);
    const made =
      /^flume_[0-9a-f]{8}=[\w-]{43}; Max-Age=2592000; Path=\/; HttpOnly; SameSite=Lax(; Secure)?$/;
    expect(made.exec(cookie?.[0] as string)?.[1]).toBe("; Secure");
    write(ws, { ".flume/config.yaml": `root: raft-flume\nui_url: http://${UI_HOST}\n` });
    const plain = await device().logIn(USER, PASSWORD, DOC, { origin: `http://${UI_HOST}` });
    expect(made.exec(plain.headers["set-cookie"]?.[0] as string)).toMatchObject({ 1: undefined });
  });

  it("s-1831: takes the login only from its own page", async () => {
    dotEnv(lines());
    const body = new URLSearchParams({ username: USER, password: PASSWORD }).toString();
    const post = (headers: Record<string, string>) => phone(DOC, { method: "POST", headers, body });
    const own = { host: `${UI_HOST}:4517`, origin: `${ORIGIN}:4517` };
    for (const headers of [
      {},
      { origin: "null" },
      { origin: "https://evil.example" },
      { origin: `${ORIGIN}.evil.example` },
      { origin: `${ORIGIN}:4517` },
      { origin: `${ORIGIN}/` },
      { ...own, origin: ORIGIN },
      { ...own, origin: `${ORIGIN}:4518` },
      { origin: d.url },
    ] as Record<string, string>[]) {
      const a = await post(headers);
      const what = JSON.stringify(headers);
      expect([a.status, a.headers["set-cookie"]], what).toEqual([403, undefined]);
    }
    expect(existsSync(sessionsFile())).toBe(false);
    expect((await post(own)).status).toBe(303);
    expect((await post({ origin: `${ORIGIN}:443` })).status).toBe(403);
    expect((await post({ origin: ORIGIN, host: `${UI_HOST}:443` })).status).toBe(303);
  });
});

describe("staying logged in (r-8abd)", () => {
  it("s-cf5e: over a restart of the daemon", async () => {
    dotEnv(lines());
    const one = await loggedIn();
    await d.close();
    d = await start();
    expect(await one.reads()).toBe(true);
  });

  it("s-96bd: until the login changes", async () => {
    dotEnv(lines());
    const other = "another made up one";
    const hash = await hashPassword(other, QUICK);
    const two = [await loggedIn(), await loggedIn()];
    for (const one of two) expect(await one.reads()).toBe(true);
    dotEnv(lines(USER, hash));
    for (const one of two) expect((await one.go(DOC)).text).toMatch(LOGIN_PAGE);
    expect((await two[0]?.logIn())?.status).toBe(401);
    expect((await two[0]?.logIn(USER, other))?.status).toBe(303);
    expect(await two[0]?.reads()).toBe(true);
    expect(await two[1]?.reads()).toBe(false);
    dotEnv(lines("another", hash));
    expect(await two[0]?.reads()).toBe(false);
    expect((await two[0]?.logIn(USER, other))?.status).toBe(401);
    expect((await two[0]?.logIn("another", other))?.status).toBe(303);
  });

  it("s-9de9: until new lines are added after the old ones", async () => {
    dotEnv(lines());
    const old = await loggedIn();
    const other = "another made up one";
    const newer = lines(USER, await hashPassword(other, QUICK));
    const one = device();
    const shutOut = async () => {
      for (const any of [old, device()]) expect((await any.go(DOC)).text).toMatch(LOGIN_PAGE);
      expect((await device().logIn()).status).toBe(401);
    };
    dotEnv(lines() + newer);
    await shutOut();
    expect((await one.logIn(USER, other)).status).toBe(303);
    dotEnv(newer);
    await shutOut();
    expect(await one.reads()).toBe(true);
  });

  it("s-4032: to two workspaces on one computer", async () => {
    dotEnv(lines());
    const second = workspace();
    dotEnv(lines(), second);
    const e = await start(second);
    let at = d;
    const one = device(() => at.url);
    expect((await one.logIn()).status).toBe(303);
    at = e;
    expect(await one.reads()).toBe(false);
    expect((await one.logIn()).status).toBe(303);
    expect(one.cookies.size).toBe(2);
    expect(await one.reads()).toBe(true);
    at = d;
    expect(await one.reads()).toBe(true);
  });

  it("s-8e1b: until 30 days without use", async () => {
    dotEnv(lines());
    const [old, recent, fresh] = [await loggedIn(), await loggedIn(), await loggedIn()];
    const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
    const stored = JSON.parse(readFileSync(sessionsFile(), "utf8"));
    expect(stored.sessions).toHaveLength(3);
    const hour = ago(DAY_MS / 24);
    for (const [i, used] of [ago(31 * DAY_MS), ago(2 * DAY_MS), hour].entries())
      stored.sessions[i].used = used;
    const text = JSON.stringify(stored);
    writeFileSync(sessionsFile(), text);

    expect((await old.go(DOC)).status).toBe(401);
    expect((await fresh.go(DOC)).headers["set-cookie"]).toBeUndefined();
    expect(readFileSync(sessionsFile(), "utf8")).toBe(text);

    const kept = new Map(recent.cookies);
    const again = await recent.go(DOC);
    expect(again.status).toBe(200);
    expect(again.headers["set-cookie"]?.[0]).toContain("; Max-Age=2592000;");
    expect(recent.cookies).toEqual(kept);
    const now = JSON.parse(readFileSync(sessionsFile(), "utf8")).sessions;
    // The one that had ended is gone; the one used an hour ago is as it was.
    expect(now).toHaveLength(2);
    expect(Date.now() - Date.parse(now[0].used)).toBeLessThan(60_000);
    expect(now[1].used).toBe(hour);
    expect((await recent.go(DOC)).headers["set-cookie"]).toBeUndefined();
  });

  it("s-2b8b: with a file that holds no secret, for its owner only", async () => {
    dotEnv(lines());
    const one = await loggedIn();
    const text = readFileSync(sessionsFile(), "utf8");
    for (const secret of [...one.cookies.values(), USER, PASSWORD, HASH, HASH.slice(-43)])
      expect(text).not.toContain(secret);
    expect(statSync(sessionsFile()).mode & 0o777).toBe(0o600);
  });

  it("s-46ca: and can log in again when the file cannot be read", async () => {
    dotEnv(lines());
    for (const damaged of ["{", "null", "[]", '{"login":1,"sessions":{}}', '{"sessions":[null]}']) {
      const one = await loggedIn();
      writeFileSync(sessionsFile(), damaged);
      expect((await one.go(DOC)).status, damaged).toBe(401);
      expect((await one.logIn()).status, damaged).toBe(303);
      expect(await one.reads(), damaged).toBe(true);
    }
  });
});

describe("logging out (r-eaac)", () => {
  const logOut = { method: "POST", headers: { origin: ORIGIN }, body: "" };

  it("s-ff52: ends the login of that device only", async () => {
    dotEnv(lines());
    const [one, other] = [await loggedIn(), await loggedIn()];
    const cookie = [...one.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const a = await one.go("/api/logout", logOut);
    expect([a.status, a.json]).toEqual([200, { logged_in: false }]);
    expect(one.cookies.size).toBe(0);
    expect((await one.go(DOC)).text).toMatch(LOGIN_PAGE);
    expect((await phone(DOC, { headers: { cookie } })).status).toBe(401);
    expect(await other.reads()).toBe(true);
  });

  it("s-e9bd: says whether a device is logged in", async () => {
    const asked = async (one = device()) => {
      const a = await one.go("/api/login");
      return [a.status, a.json.logged_in];
    };
    expect(await asked()).toEqual([200, false]);
    dotEnv(lines());
    const one = await loggedIn();
    expect(await asked(one)).toEqual([200, true]);
    expect(await asked()).toEqual([401, undefined]);
    dotEnv(lines(USER, "x"));
    expect(await asked(one)).toEqual([503, undefined]);
  });

  it("s-a4c8: takes a log out only from its own page", async () => {
    dotEnv(lines());
    const one = await loggedIn();
    const foreign: Record<string, string>[] = [
      { origin: "https://other.example" },
      { origin: "null" },
      {},
    ];
    for (const headers of foreign)
      expect((await one.go("/api/logout", { ...logOut, headers })).status).toBe(403);
    expect((await one.go("/api/logout")).status).toBe(403);
    expect((await device().go("/api/logout", logOut)).status).toBe(403);
    expect(await one.reads()).toBe(true);
  });

  it("s-7852: on this computer changes nothing", async () => {
    dotEnv(lines());
    const one = await loggedIn();
    const sessions = readFileSync(sessionsFile(), "utf8");
    const cookie = [...one.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    writeFileSync(join(ws, "raft-flume/flume/migrations.yaml"), "[]\n");
    expect((await ask("/api/tasks")).status).toBe(409);
    const answers = [
      ["GET", "/api/login", 200],
      ["POST", "/api/logout", 200],
      ["POST", "/api/login", 405],
      ["GET", "/api/logout", 405],
    ] as const;
    for (const [method, path, status] of answers) {
      const a = await ask(path, { method, headers: { cookie }, body: "" });
      expect([method, path, a.status]).toEqual([method, path, status]);
      if (status === 200) expect(a.json).toEqual({ logged_in: false });
    }
    expect(readFileSync(sessionsFile(), "utf8")).toBe(sessions);
    expect(await one.reads()).toBe(true);
  });
});

describe("guessing (r-8b2f)", () => {
  it("s-6b10: waits after a wrong password before it checks the next", async () => {
    d = await start(ws, 400);
    dotEnv(lines());
    const times = await Promise.all(
      [1, 2].map(async () => {
        expect((await device().logIn(USER, "wrong")).status).toBe(401);
        return performance.now();
      }),
    );
    expect(Math.abs((times[0] as number) - (times[1] as number))).toBeGreaterThan(390);
  });

  it("s-7124: lets few wait, and no one who is logged in", async () => {
    d = await start(ws, 150);
    dotEnv(lines());
    const reader = await loggedIn();
    let answered = 0;
    const guesses = Array.from({ length: 7 }, async () => {
      const a = await device().logIn(USER, "wrong");
      answered++;
      return a;
    });
    // The one refused is answered at once, and the first is checked at once; the others wait.
    await vi.waitFor(() => expect(answered).toBeGreaterThan(0), { interval: 5 });
    expect(await reader.reads()).toBe(true);
    expect(answered).toBeLessThan(7);
    const answers = await Promise.all(guesses);
    const refused = answers.filter((a) => a.status === 429);
    expect(refused).toHaveLength(1);
    expect(refused[0]?.text).toMatch(LOGIN_PAGE);
    expect(refused[0]?.text).toContain("Try again");
    expect(answers.filter((a) => a.status === 401)).toHaveLength(6);
    expect((await device().logIn()).status).toBe(303);
  });
});

describe("the size of a request (r-90ed)", () => {
  it("s-888a: refuses a body over 8 KB from elsewhere before it has all arrived", async () => {
    dotEnv(lines());
    const body = "x".repeat(8 * 1024 + 1);
    const post = { method: "POST", headers: { origin: ORIGIN }, unfinished: true };
    const given = { ...post.headers, "content-length": "1000000" };
    expect((await phone(DOC, { ...post, headers: given, body: "x" })).status).toBe(413);
    expect((await phone(DOC, { ...post, body })).status).toBe(413);
    // 8 KB itself is read: it is no login.
    const whole = { ...post, unfinished: false, body: body.slice(1) };
    expect((await phone(DOC, whole)).status).toBe(401);
  });

  it("s-2144: takes an answer of 64 KB from elsewhere, and no more", async () => {
    dotEnv(lines());
    const one = await loggedIn();
    const r = await waitingRequest();
    const answer = (comments: string) => one.go(answerPath(r.id), sent(r, "comments", comments));
    expect((await answer("x".repeat(64 * 1024))).status).toBe(413);
    expect((await ask("/api/waiting")).json.requests).toHaveLength(1);
    const text = "long ".repeat(12 * 1024).trim();
    expect((await answer(text)).status).toBe(200);
    expect((await ask(`/api/tasks/${r.id}`)).json.comments).toContain(text);
  });

  it("s-ae1c: takes a long comment on this computer", async () => {
    const title = JSON.stringify({ area: "misc", title: "long" });
    const { id } = (await ask("/api/tasks", { method: "POST", body: title })).json;
    const text = "long ".repeat(20_000).trim();
    const body = JSON.stringify({ text, author: "t" });
    const a = await ask(`/api/tasks/${id}/comments`, { method: "POST", body });
    expect(a.status).toBe(200);
    expect((await ask(`/api/tasks/${id}`)).json.comments).toContain(text);
  });
});
