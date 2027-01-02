// What waits on the human (umn9): r-ca47 of design/specs/documents.md, and the number in
// /api/changes. The daemon runs in this process, and the requests are made over its API.
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { fileHash } from "../src/core/index.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { asker, builtUi, UI_HOST } from "./documents-fixture.ts";
import { currentForm, git, register, repo, sandbox, write } from "./layout-fixture.ts";
import { resultIsOld } from "./waiting-fixture.ts";

const { top, env } = sandbox("flume-waiting-");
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
let root: string;
let d: Daemon;
const { ask, phone } = asker(() => d.url);

beforeEach(async () => {
  const ws = join(top, `ws${++n}`);
  root = join(ws, "raft-flume");
  repo(root, { ".gitignore": "secret.md\n" });
  currentForm(root);
  register(root, "proj", "other");
  repo(join(ws, "proj"), { "docs/one.md": "one\n" });
  repo(join(ws, "other"), {});
  write(ws, { ".flume/config.yaml": "root: raft-flume\npush_tasks_repo: false\n" });
  d = await startDaemon({ root, workspace: ws, uiDir: builtUi(join(top, `ui${n}`)) });
});
afterEach(() => d.close());

const api = async (method: string, path: string, body: object) => {
  const a = await ask(`/api/tasks${path}`, { method, body: JSON.stringify(body) });
  expect(a.status, a.text).toBeLessThan(300);
  return a.json;
};
const task = async (title: string, project?: string): Promise<string> =>
  (await api("POST", "", { title, area: "misc", assignee: "scout", project })).id;
const part = (id: string, name: string, text: string) =>
  api("PUT", `/${id}/parts/${name}`, { text });
const lend = (id: string, more: object = { standalone: true }, to = "human") =>
  api("POST", `/${id}/ask`, {
    actor: "scout",
    assignee: to,
    for: "decision",
    details: "Go?",
    ...more,
  });
const folder = async (id: string): Promise<string> => (await ask(`/api/tasks/${id}`)).json.path;
const edit = async (id: string, change: (yaml: string) => string) => {
  const file = join(root, await folder(id), "task.yaml");
  writeFileSync(file, change(readFileSync(file, "utf8")));
};
/** Say when the task was lent, or with "" that it was before this was recorded. */
const since = (id: string, at: string) =>
  edit(id, (yaml) => yaml.replace(/^asked_at: .*\n/m, at && `asked_at: ${at}\n`));

const waiting = async () => {
  const a = await ask("/api/waiting");
  expect(a.status, a.text).toBe(200);
  return a.json;
};
const number = async () => (await ask("/api/changes?waiting=1")).json;

describe("what waits on the human (r-ca47)", () => {
  it("s-2a10: lists every request, the longest waiting first", async () => {
    const [late, a, b, old, lent, done, bad] = [
      await task("Late", "proj"),
      await task("One", "other"),
      await task("Two"),
      await task("From before"),
      await task("With an agent"),
      await task("Resolved"),
      await task("Not to be read"),
    ];
    await part(a, "design", "# Design\n\n## Risks\n\nSome.\n");
    await lend(a, { document: "design", headings: ["Risks"] });
    for (const id of [late, b, old, done, bad]) await lend(id);
    await lend(lent, { standalone: true }, "helper");
    await since(late, "2027-01-01T10:00:00Z");
    for (const id of [a, b]) await since(id, "2027-01-01T09:00:00Z");
    await since(old, "");
    await api("POST", `/${done}/close`, {});
    await edit(bad, (yaml) => `${yaml}title: [\n`);

    const { requests } = await waiting();
    expect(requests.map((r: any) => r.id)).toEqual([old, ...[a, b].sort(), late]);
    const one = requests.find((r: any) => r.id === a);
    const path = await folder(a);
    expect(one).toEqual({
      id: a,
      key: expect.stringMatching(/^[0-9a-f]{32}$/),
      title: "One",
      project: "other",
      request: {
        asked_for: "decision",
        approval: true,
        by: "scout",
        since: "2027-01-01T09:00:00Z",
        question: "Go?",
        document: "design",
        headings: ["Risks"],
        change: "",
        missing_headings: [],
      },
      folder: `/docs/raft-flume/${path}/`,
      address: `/docs/raft-flume/${path}/design.md#risks`,
      repo: "raft-flume",
      path: `${path}/design.md`,
      text: "# Design\n\n## Risks\n\nSome.\n",
      truncated: false,
      sections: [{ from_line: 3, to_line: 5 }],
      sha256: fileHash(join(root, path, "design.md")),
    });
    const alone = requests.find((r: any) => r.id === b);
    expect(alone).toMatchObject({ project: "", path: "", sections: [], sha256: "" });
    expect(alone.text).toBeUndefined();
    expect(alone.address).toBe(alone.folder);
    expect(await number()).toEqual({ waiting: 4, waiting_version: (await waiting()).version });
  });

  it("s-3fa1: gives the lines of each named heading", async () => {
    const text = [
      ...["---", "a: 1", "---", "# Top", "", "## One", "x", "### Inside", "y"],
      ...["```", "## no heading", "```", "", "## Two", "z", "### Deep", "#### Deeper", "end"],
    ].join("\n");
    const sections = async (headings: string[], now = text) => {
      const id = await task("Lines");
      await part(id, "design", text);
      await lend(id, { document: "design", headings });
      if (now !== text) writeFileSync(join(root, await folder(id), "design.md"), now);
      const { requests } = await waiting();
      const found = requests.find((r: any) => r.id === id).sections;
      return found.map((s: any) => [s.from_line, s.to_line]);
    };
    expect(await sections(["One"])).toEqual([[6, 13]]);
    expect(await sections(["Inside", "One"])).toEqual([[6, 13]]);
    expect(await sections(["Deep", "Inside"])).toEqual([
      [8, 13],
      [16, 18],
    ]);
    expect(await sections(["Top"])).toEqual([[4, 18]]);
    expect(await sections([])).toEqual([]);
    expect(await sections(["Two"], text.replace("## Two", "## Three"))).toEqual([]);
    expect(await sections(["One", "Two"], text.replace("## Two", "## Three"))).toEqual([[6, 13]]);
  });

  it("s-fa0c: gives no text of a document that is gone or ignored, and the start of a long one", async () => {
    const gone = await task("Gone");
    const secret = await task("Secret");
    const long = await task("Long");
    const unreadable = await task("Unreadable");
    for (const [id, name] of [
      [gone, "design"],
      [unreadable, "design"],
      [secret, "secret"],
      [long, "design"],
    ] as const) {
      await part(id, name, "# Design\n\n## Risks\n\nTHE TEXT\n");
      await lend(id, { document: name, headings: ["Risks"] });
    }
    rmSync(join(root, await folder(gone), "design.md"));
    // A folder of that name can be read by nobody, whoever runs the test.
    const design = join(root, await folder(unreadable), "design.md");
    rmSync(design);
    mkdirSync(design);
    // Tracked until now, so that git ignores it only once it has forgotten it.
    git(root, "rm", "-q", "--cached", "--ignore-unmatch", `${await folder(secret)}/secret.md`);
    const big = `# Design\n\n${"word \n".repeat(200_000)}\n## Risks\n\nend\n`;
    writeFileSync(join(root, await folder(long), "design.md"), big);

    const { requests } = await waiting();
    const of = (id: string) => requests.find((r: any) => r.id === id);
    expect(of(gone)).toMatchObject({ request: { change: "removed" }, sections: [], sha256: "" });
    expect(of(secret)).toMatchObject({ sections: [], sha256: "", truncated: false });
    expect(of(unreadable)).toMatchObject({ sections: [], sha256: "", truncated: false });
    expect(of(unreadable).request).toMatchObject({ change: "", missing_headings: [] });
    for (const id of [gone, secret, unreadable]) expect(of(id).text).toBeUndefined();
    expect(of(long)).toMatchObject({ truncated: true, sections: [] });
    expect(of(long).text).toBe(big.slice(0, 1024 * 1024));
    expect(of(long).request.missing_headings).toEqual([]);
  });

  it("s-e405: has another version after each change, and the same without one", async () => {
    let last = "";
    /** What is given after `make`: another version than before, in both replies. */
    const changed = async (make: () => Promise<unknown>, count: number) => {
      await make();
      await resultIsOld();
      const now = await number();
      expect(now.waiting_version).not.toBe(last);
      last = now.waiting_version;
      expect(now.waiting).toBe(count);
      // This one looks anew.
      expect((await waiting()).version).toBe(now.waiting_version);
    };
    const one = await task("One");
    const two = await task("Two");
    await part(one, "design", "# Design\n");
    await changed(async () => {}, 0);
    await changed(() => lend(one, { document: "design" }), 1);
    await changed(() => lend(two), 2);
    await changed(() => api("POST", `/${two}/return`, { consent: "yes", answer: "approved" }), 1);
    await changed(() => lend(two, { standalone: true, details: "Again?" }), 2);
    await changed(() => lend(two, { actor: undefined, details: "Changed?", standalone: true }), 2);
    const file = join(root, await folder(one), "design.md");
    await changed(async () => appendFileSync(file, "more\n"), 2);
    expect((await waiting()).requests[0].request.change).toBe("changed");
    // One who cannot answer is shown something else.
    const config = join(top, `ws${n}`, ".flume/config.yaml");
    appendFileSync(config, `ui_url: https://${UI_HOST}\n`);
    const there = (await phone("/api/changes?waiting=1")).json;
    expect([there.waiting, there.waiting_version === last]).toEqual([2, false]);
    const all = (await phone("/api/waiting")).json;
    expect([all.version, all.can_answer]).toEqual([there.waiting_version, false]);
    expect((await waiting()).can_answer).toBe(true);
  });

  it("gives the number of the newest look, whichever reply it was for", async () => {
    const id = await task("One");
    expect((await number()).waiting).toBe(0);
    await lend(id);
    expect((await waiting()).requests).toHaveLength(1);
    expect((await number()).waiting).toBe(1);
  });

  it("s-013d: answers 409 in another form, and still says whether a file changed", async () => {
    await lend(await task("One"));
    const file = "/api/changes?repo=proj&file=docs/one.md";
    const plain = (await ask(file)).json;
    expect((await ask(`${file}&waiting=1`)).json).toEqual({ ...plain, ...(await number()) });
    const record = join(root, "flume/migrations.yaml");
    for (const form of ["0.1.0", "99.0.0"]) {
      writeFileSync(record, `- {name: start, to: ${form}}\n`);
      await resultIsOld();
      for (const path of ["/api/waiting", "/api/changes?waiting=1"]) {
        const a = await ask(path);
        expect([path, a.status]).toEqual([path, 409]);
        expect(a.json.error).toContain("restart flume serve");
        expect(a.json.error).not.toContain(top);
      }
      const both = await ask(`${file}&waiting=1`);
      expect([both.status, both.json]).toEqual([200, plain]);
    }
  });

  it("gives the number only where it is asked for, and for a repo that is there", async () => {
    expect((await ask("/api/changes?repo=nope&file=a&waiting=1")).status).toBe(404);
    expect((await ask("/api/changes?repo=proj&waiting=1")).status).toBe(404);
    expect((await ask("/api/changes?waiting=0")).status).toBe(404);
    expect((await ask("/api/changes?repo=proj&folder=docs")).json).not.toHaveProperty("waiting");
  });
});
