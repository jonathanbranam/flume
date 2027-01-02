// What reading costs (dmqu): r-dc0e of design/specs/documents.md. Work is counted, never timed.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  utimesSync,
} from "node:fs";
import { request } from "node:http";
import { basename, dirname, join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  fileAt,
  folderAt,
  listedPaths,
  lookup,
  repoPaths,
  shownFile,
  shownFolder,
} from "../src/core/showable.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { createWholeRepo, sharedRuns } from "../src/daemon/whole-repo.ts";
import { startText } from "../src/migrations/format.ts";
import { filesOpened, type Processes, standIns } from "./count-work.ts";
import { asker, builtUi } from "./documents-fixture.ts";
import { git, register, repo, sandbox, write } from "./layout-fixture.ts";
import { resultIsOld } from "./waiting-fixture.ts";

const { top } = sandbox("flume-reading-");
const path = process.env.PATH;
afterAll(() => rmSync(top, { recursive: true, force: true }));

let n = 0;
let ws: string;
let proj: string;
let processes: Processes;
let d: Daemon;
const { ask } = asker(() => d.url);

beforeEach(async () => {
  ws = join(top, `ws${++n}`);
  proj = join(ws, "proj");
  const root = join(ws, "raft-flume");
  repo(root, { "flume/migrations.yaml": startText() });
  register(root, "proj");
  write(ws, { ".flume/config.yaml": "root: raft-flume\npush_tasks_repo: false\n" });
  repo(proj, { "docs/one.md": "one\n", "docs/sub/two.md": "two\n" });
  processes = standIns(join(top, `work${n}`));
  process.env.PATH = processes.path;
  d = await startDaemon({ root, workspace: ws, uiDir: builtUi(join(top, `ui${n}`)) });
});
afterEach(async () => {
  processes.release();
  await d.close();
  process.env.PATH = path;
});

const api = (what: string, query: Record<string, string>) =>
  `/api/documents/${what}?${new URLSearchParams(query)}`;
const until = async (done: () => boolean) => {
  while (!done()) await new Promise((r) => setTimeout(r, 10));
};

/** The calls of git that name no path: they list the whole repo. */
const wholeLists = () =>
  processes.calls("git").filter((c) => c.includes("ls-files") && !/ -- \S/.test(c));

describe("counting work", () => {
  it("counts the calls of a program and the files opened, and puts everything back", async () => {
    processes.clear();
    git(proj, "status");
    git(proj, "log", "-1");
    expect(processes.calls()).toEqual(["git status", "git log -1"]);
    expect(processes.calls("ps")).toEqual([]);
    const file = join(proj, "docs/one.md");
    const own = readFileSync;
    const opened = await filesOpened(proj, () => {
      readFileSync(file);
      fileAt(proj, "docs/one.md");
      readFileSync(join(top, `work${n}/calls.log`));
    });
    expect(opened).toEqual([file, file]);
    expect(readFileSync).toBe(own);
  });
});

describe("one path at a time (r-dc0e)", () => {
  /** A repo with everything that could make a path's own answer differ from the whole list's. */
  function oddRepo(): string {
    const dir = join(top, `odd${n}`);
    repo(dir, {
      ".gitignore": "ignored/\nsecret.txt\n",
      "docs/one.md": "one\n",
      "docs/CLI.md": "CLI\n",
      "notes/cli.md": "cli\n",
      "notes/\u00dcber uns.md": "u\n",
      "moved/one.md": "was here\n",
      "a*b.md": "star\n",
      "axb.md": "x\n",
      "[x].md": "brackets\n",
      ":colon.md": "colon\n",
      ":(top)odd.md": "magic\n",
      ".hidden/h.md": "h\n",
      "data.bin": "x\u0000y",
      "gone.md": "gone\n",
    });
    write(dir, {
      "ignored/deep.md": "THE SECRET\n",
      "ignored/kept.md": "tracked\n",
      "secret.txt": "THE SECRET\n",
      "new/\u6587\u66f8.md": "new\n",
    });
    git(dir, "add", "-f", "ignored/kept.md");
    git(dir, "commit", "-qm", "tracked and ignored");
    repo(join(dir, "nested"), { "in.md": "nested\n" });
    write(dir, { "bare-nested/in.md": "nested\n" });
    git(join(dir, "bare-nested"), "init", "-q");
    rmSync(join(dir, "gone.md"));
    write(top, { [`out${n}/out.md`]: "THE SECRET\n" });
    // A folder git knows, now a link to another folder of the repo with the same name in it.
    rmSync(join(dir, "moved"), { recursive: true });
    const links: [string, string][] = [
      ["docs", "moved"],
      ["../docs/one.md", "notes/in.md"],
      ["../secret.txt", "notes/to-ignored.txt"],
      ["../.git/config", "notes/to-git.txt"],
      [join(top, `out${n}/out.md`), "notes/out.md"],
      [join(top, `out${n}`), "outside"],
      ["ignored", "to-ignored"],
      ["nowhere", "broken.md"],
      ["docs/one.md", "only/link.md"],
    ];
    for (const [to, at] of links) {
      mkdirSync(dirname(join(dir, at)), { recursive: true });
      symlinkSync(at.startsWith("only/") ? `../${to}` : to, join(dir, at));
    }
    return realpathSync(dir);
  }

  const extra = [
    "ignored",
    "ignored/deep.md",
    "secret.txt",
    "nested",
    "nested/",
    "nested/in.md",
    "bare-nested/in.md",
    "moved",
    "moved/one.md",
    "moved/CLI.md",
    "outside/out.md",
    "to-ignored/kept.md",
    ".git",
    ".git/config",
    ".git/HEAD",
    "docs/",
    "./docs",
    "docs/../docs/one.md",
    "../raft-flume",
    "..",
    ".",
    "/",
    "a?b.md",
    "*.md",
    ":/docs",
    "nothing.md",
    "docs\\one.md",
  ];

  it("s-64e2: a path's own answer is the whole list's", async () => {
    const dir = oddRepo();
    const whole = repoPaths(dir);
    const every = new Set<string>(extra);
    for (const p of whole)
      for (let at = p; at !== "" && at !== "."; at = dirname(at)) every.add(at);
    let shown = 0;
    for (const p of every) {
      const file = shownFile(dir, whole, p);
      if (file) shown++;
      expect([p, fileAt(dir, p)]).toEqual([p, file]);
      const plain = p.endsWith("/") ? undefined : shownFolder(dir, p, whole);
      expect([p, folderAt(dir, p)]).toEqual([p, plain]);
      const found = { files: file ? [{ path: p, kind: file.kind }] : [], folders: [] as string[] };
      if (plain) found.folders.push(p);
      expect([p, lookup(dir, [p], [])]).toEqual([p, found]);
    }
    expect(shown).toBeGreaterThan(12);
    expect(folderAt(dir, "")).toEqual(shownFolder(dir, "", whole));
    // All at once give what each gives.
    const all = lookup(dir, [...every], []);
    expect(all.files.map((f) => f.path)).toEqual([...every].filter((p) => fileAt(dir, p)));
    expect(all.folders).toEqual([...every].filter((p) => folderAt(dir, p)));
    // Names: every Markdown file that has it, whatever the case of its letters.
    const names = ["cli", "CLI.md", "\u00fcBER UNS", "\u6587\u66f8", "a*b", "[x]", ":colon", "one"];
    for (const name of [...names, "*", "a?b", "secret", "out", "deep", "h", "in", "docs/one", ""]) {
      const bare = (p: string) => p.slice(p.lastIndexOf("/") + 1).toLowerCase();
      const same = [...whole].filter(
        (p) =>
          bare(p) === `${name.toLowerCase().replace(/\.md$/, "")}.md` &&
          shownFile(dir, whole, p)?.kind === "markdown",
      );
      const { files, folders } = lookup(dir, [], [name]);
      expect([name, files.map((f) => f.path).sort(), folders]).toEqual([name, same.sort(), []]);
      if (names.includes(name)) expect(files.length, name).toBeGreaterThan(0);
    }
  });

  it("s-64e2: the top folder's own answer is the whole list's", () => {
    const dir = join(top, `tops${n}`);
    const many = Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`many/${i}.bin`, "x"]));
    repo(dir, {
      ".gitignore": "node_modules/\nsecret*\n",
      "README.md": "r\n",
      "gone.md": "gone\n",
      "plain/deep/er/a.md": "a\n",
      "binary/a.txt": "x\u0000y",
      "binary/b.txt": "b\n",
      "onlybinary/a.txt": "x\u0000y",
      ...many,
      "many/zz.md": "last\n",
      "a*b/x.md": "star\n",
      ":colon/x.md": "colon\n",
      "was/one.md": "was here\n",
    });
    write(dir, {
      "first/a-secret.md": "-\n",
      "first/secret.md": "THE SECRET\n",
      "first/z.md": "z\n",
      "ignored/secret.md": "THE SECRET\n",
      "dots/.hidden.md": "h\n",
      "node_modules/x/readme.md": "x\n",
      "bare-nested/in.md": "nested\n",
    });
    repo(join(dir, "nested"), { "in.md": "nested\n" });
    git(join(dir, "bare-nested"), "init", "-q");
    rmSync(join(dir, "gone.md"));
    rmSync(join(dir, "was"), { recursive: true });
    mkdirSync(join(dir, "empty"));
    mkdirSync(join(dir, "linked"));
    const links: [string, string][] = [
      ["../plain/deep/er/a.md", "linked/a.md"],
      ["plain/deep/er/a.md", "top-link.md"],
      ["node_modules/x/readme.md", "to-ignored.md"],
      ["plain", "to-folder"],
      ["first", "was"],
      ["nowhere", "broken.md"],
    ];
    for (const [to, at] of links) symlinkSync(to, join(dir, at));
    const real = realpathSync(dir);
    const found = folderAt(real, "");
    expect(found).toEqual(shownFolder(real, "", repoPaths(real)));
    const folders = [":colon", "a*b", "binary", "first", "linked", "many", "plain"];
    expect(found?.folders.toSorted()).toEqual(expect.arrayContaining(folders));
    for (const not of ["ignored", "dots", "node_modules", "onlybinary", "empty", "nested"])
      expect(found?.folders).not.toContain(not);
    expect(found?.files.map((f) => f.name)).toEqual(["README.md", "top-link.md"]);
  });

  it("s-4a74: asks in several calls when the top's files do not fit on a command line", async () => {
    const names = Array.from({ length: 700 }, (_, i) => `${"n".repeat(200)}${i}.md`);
    write(proj, Object.fromEntries(names.map((name) => [name, "x\n"])));
    processes.clear();
    const found = await ask(api("folder", { repo: "proj", path: "" }));
    expect(found.json.files.map((f: any) => f.name).sort()).toEqual(names.toSorted());
    expect(found.json.folders).toEqual([{ name: "docs" }]);
    expect(processes.calls()).toHaveLength(2);
    expect(wholeLists()).toEqual([]);
  });

  it("s-4a74: starts one git for the top folder, and one more for what it ignores", async () => {
    const visit = async () => {
      processes.clear();
      expect((await ask(api("folder", { repo: "proj", path: "" }))).status).toBe(200);
      expect(wholeLists()).toEqual([]);
      return processes.calls().length;
    };
    expect(await visit()).toBe(1);
    symlinkSync("docs/one.md", join(proj, "link.md"));
    expect(await visit()).toBe(1);
    write(proj, { ".gitignore": "node_modules/\n", "node_modules/x/a.md": "x\n" });
    expect(await visit()).toBe(2);
    mkdirSync(join(proj, "links"));
    symlinkSync("../docs/sub/two.md", join(proj, "links/a.md"));
    expect(await visit()).toBe(3);
  });

  it("s-64e2: a file is 404 as soon as it is ignored", async () => {
    write(proj, { "docs/new.md": "new\n" });
    const file = api("file", { repo: "proj", path: "docs/new.md" });
    expect((await ask(file)).status).toBe(200);
    appendFileSync(join(proj, ".gitignore"), "new.md\n");
    expect((await ask(file)).status).toBe(404);
    expect((await ask("/docs/proj/docs/new.md")).status).toBe(404);
    const found = await ask(`${api("lookup", { repo: "proj", path: "docs/new.md" })}&name=new`);
    expect(found.json).toEqual({ files: [], folders: [] });
  });

  it("s-4a74: starts one git for a path, and one more for links that lead out of it", async () => {
    write(proj, { "links/own.md": "own\n" });
    symlinkSync("../docs/one.md", join(proj, "links/a.md"));
    symlinkSync("../docs/sub/two.md", join(proj, "links/b.md"));
    const counts: [string, string, number][] = [
      ["file", "docs/one.md", 1],
      ["file", "links/a.md", 1],
      ["folder", "docs", 1],
      ["folder", "links", 2],
      ["file", "docs/none.md", 0],
      ["folder", "none", 0],
      ["folder", "..", 0],
      ["lookup", "docs/one.md", 1],
      ["lookup", "docs/none.md", 0],
    ];
    for (const [what, at, count] of counts) {
      const there = count > 0 || what === "lookup" ? 200 : 404;
      const addresses = [api(what, { repo: "proj", path: at })];
      if (what !== "lookup") addresses.push(`/docs/proj/${at}`);
      for (const address of addresses) {
        processes.clear();
        expect([address, (await ask(address)).status]).toEqual([address, there]);
        expect([address, processes.calls()], address).toEqual([
          address,
          Array(count).fill(expect.stringContaining("ls-files")),
        ]);
      }
    }
  });
});

describe("a large repository (r-dc0e)", () => {
  it("s-fdd5: costs a document the same as a small one", async () => {
    write(proj, { "docs/page.md": "[one](one.md), [[two]] and [sub](sub)\n" });
    write(proj, { "README.md": "[one](docs/one.md)\n" });
    const visit = async (path: string, links: string) => {
      processes.clear();
      const opened = await filesOpened(ws, async () => {
        for (const address of [
          `/docs/proj/${path}`,
          api("file", { repo: "proj", path }),
          api("folder", { repo: "proj", path: path.includes("/") ? "docs" : "" }),
          `/api/documents/lookup?repo=proj&${links}`,
        ])
          expect((await ask(address)).status).toBe(200);
      });
      expect(wholeLists()).toEqual([]);
      return { opened, calls: processes.calls() };
    };
    const paths = ["docs/one.md", "one.md", "docs/sub", "sub", "docs/two", "docs/two.md"];
    const inFolder = () =>
      visit("docs/page.md", [...paths.map((p) => `path=${p}`), "name=two"].join("&"));
    const atTop = () => visit("README.md", "path=docs/one.md");
    const more = (from: number, to: number) => {
      const files: Record<string, string> = {};
      for (let i = from; i < to; i++) files[`many/${i % 50}/file${i}.md`] = `${i}\n`;
      write(proj, files);
    };
    more(0, 100);
    const small = [await inFolder(), await atTop()] as const;
    more(100, 10_000);
    const large = [await inFolder(), await atTop()];
    expect(large).toEqual(small);
    expect(small[0].calls.length).toBeLessThanOrEqual(4);
    expect(small[0].opened).toContain(join(proj, "docs/page.md"));
    expect(small[0].opened.filter((f) => f.includes("/many/"))).toEqual([]);
    expect(small[1].calls.length).toBeLessThanOrEqual(5);
    expect(small[1].opened).toContain(join(proj, "README.md"));
  });
});

describe("whether something changed (r-3817)", () => {
  it("s-991f: costs no process and opens no file", async () => {
    write(proj, { "README.md": "r\n", "docs/new.md": "new\n" });
    processes.clear();
    const opened = await filesOpened(proj, async () => {
      for (const query of ["file=docs/one.md", "file=README.md", "folder=docs", "folder="])
        expect((await ask(`/api/changes?repo=proj&${query}`)).status).toBe(200);
    });
    expect({ opened, calls: processes.calls() }).toEqual({ opened: [], calls: [] });
  });

  it("s-a0dc: looks at the tasks once for 20 questions, and asks git once for all texts", async () => {
    const root = join(ws, "raft-flume");
    const task = (id: string, more = "") =>
      write(root, {
        [`flume/tasks/t-${id}/task.yaml`]: `id: "${id}"\ntitle: T\n${more}`,
        [`flume/tasks/t-${id}/body.md`]: "# T\n",
        [`flume/tasks/t-${id}/design.md`]: "# D\n",
      });
    const lent = "assignee: human\nasked_for: decision\nasked_document: design\n";
    for (let i = 0; i < 5; i++) task(`aaa${i}`);
    let made = 0;
    for (const count of [1, 20]) {
      for (; made < count; made++) task(`b${made + 100}`, lent);
      await resultIsOld();
      processes.clear();
      const opened = await filesOpened(root, async () => {
        const all = await Promise.all(
          Array.from({ length: 20 }, () => ask("/api/changes?waiting=1")),
        );
        for (const a of all) expect([a.status, a.json.waiting]).toEqual([200, count]);
      });
      expect(processes.calls()).toEqual([]);
      const yamls = opened.filter((file) => file.endsWith("task.yaml"));
      expect([yamls.length, new Set(yamls).size]).toEqual([count + 5, count + 5]);
      expect(opened.filter((file) => file.endsWith("body.md"))).toEqual([]);
      const { requests } = (await ask("/api/waiting")).json;
      expect(requests.map((r: any) => r.text)).toEqual(Array(count).fill("# D\n"));
      expect(processes.calls()).toHaveLength(1);
    }
    // Agents with something unread: only the one of an answer is looked at any further.
    const kept = (text: string, kind: string) =>
      `- {id: 1, at: "2027-01-01T00:00:00Z", kind: ${kind}, task: aaa0, by: human, text: ${text}, read: ""}\n`;
    const home = process.env.HOME;
    process.env.HOME = join(ws, "home");
    try {
      const entry = (name: string) =>
        `name: ${name}\nproject: ""\nrole: ""\npane: ""\nfolder: ${ws}\ncreated: x\nlast_launch: x\n`;
      for (const [name, kind] of [
        ["one", "answered"],
        ["two", "comment"],
        ["three", "assigned"],
      ] as const)
        write(ws, {
          [`home/.flume/agents/${name}.yaml`]: entry(name),
          [`.flume/notifications/${name}.yaml`]: kept("x", kind),
        });
      task("aaa0", "assignee: one\nowner: one\n");
      await resultIsOld();
      processes.clear();
      const opened = await filesOpened(ws, async () => {
        expect((await ask("/api/changes?waiting=1")).json.waiting).toBe(20);
      });
      expect(processes.calls()).toEqual([]);
      const of = (folder: string) =>
        opened.filter((f) => f.includes(folder)).map((f) => basename(f));
      expect(of("notifications/").sort()).toEqual(["one.yaml", "three.yaml", "two.yaml"]);
      expect(new Set(of(".flume/agents/"))).toEqual(new Set(["one.yaml"]));
      expect((await ask("/api/waiting")).json.untold).toMatchObject([
        { id: "aaa0", agent: "one", state: "not running" },
      ]);
    } finally {
      process.env.HOME = home;
    }
  });
});

/** The last argument of git when it lists a whole repo. */
const WHOLE = "--exclude-standard";

describe("whole repos (r-dc0e)", () => {
  it("s-b346: lists a repo at most twice for 20 requests whose connections are cut", async () => {
    processes.clear();
    processes.hold(WHOLE);
    const u = new URL(d.url);
    const gone = Array.from({ length: 20 }, () => {
      const req = request({ host: u.hostname, port: u.port, path: api("files", { repo: "proj" }) });
      const closed = new Promise((r) => req.on("close", r));
      req.on("error", () => {});
      req.end();
      return { req, closed };
    });
    await until(() => processes.calls().length > 0);
    // Answered after all of them have arrived.
    expect((await ask("/api/documents/repos")).status).toBe(200);
    for (const { req } of gone) req.destroy();
    await Promise.all(gone.map((g) => g.closed));
    processes.release();
    // This one waits for the run that the others wait for, or starts one after it.
    expect((await ask(api("files", { repo: "proj" }))).status).toBe(200);
    expect(processes.calls().length).toBeLessThanOrEqual(2);
    const calls = processes.calls();
    await new Promise((r) => setTimeout(r, 300));
    expect(processes.calls()).toEqual(calls);
  });

  it("s-8734: answers for a file while a whole repo is listed", async () => {
    for (const what of ["files", "recent"]) {
      processes.clear();
      processes.hold(WHOLE);
      let done = false;
      const long = ask(api(what, { repo: "proj" })).then((a) => {
        done = true;
        return a;
      });
      await until(() => processes.calls().length > 0);
      const file = await ask(api("file", { repo: "proj", path: "docs/one.md" }));
      expect([file.status, done]).toEqual([200, false]);
      processes.release();
      expect((await long).status).toBe(200);
    }
  });

  it("s-52cc: opens only the files it lists as changed last", async () => {
    const files = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`m/${i}.md`, "x\n"]));
    write(proj, files);
    for (let i = 0; i < 300; i++) {
      const at = new Date(Date.UTC(2030, 0, 1) + i * 1000);
      utimesSync(join(proj, `m/${i}.md`), at, at);
    }
    let listed: string[] = [];
    const opened = await filesOpened(proj, async () => {
      listed = (await ask(api("recent", { repo: "proj" }))).json.map((f: any) => f.path);
    });
    expect(listed).toEqual(Array.from({ length: 10 }, (_, i) => `m/${299 - i}.md`));
    expect(opened.sort()).toEqual(listed.map((p) => join(proj, p)).sort());
  });

  it("joins requests that arrive during a run, and fails only those of a failed one", async () => {
    const share = sharedRuns<number>();
    const ends: { end: (v: number) => void; fail: (e: Error) => void }[] = [];
    const work = () =>
      new Promise<number>((end, fail) => {
        ends.push({ end, fail });
      });
    const first = share("a", work);
    const later = [share("a", work), share("a", work)];
    const other = share("b", work);
    expect(ends.length).toBe(2);
    ends[1]?.end(20);
    expect(await other).toBe(20);
    ends[0]?.fail(new Error("no"));
    await expect(first).rejects.toThrow("no");
    await until(() => ends.length === 3);
    const last = share("a", work);
    ends[2]?.end(30);
    expect(await Promise.all(later)).toEqual([30, 30]);
    await until(() => ends.length === 4);
    ends[3]?.end(40);
    expect(await last).toBe(40);
    const again = share("a", work);
    expect(ends.length).toBe(5);
    ends[4]?.end(50);
    expect(await again).toBe(50);
  });

  it("ends a git that still runs when it closes", async () => {
    processes.clear();
    processes.hold(WHOLE);
    const whole = createWholeRepo();
    const repos = [{ name: "proj", kind: "project" as const, dir: realpathSync(proj) }];
    const asked = [whole.files(repos), whole.files(repos), whole.recent(repos)];
    const ended = Promise.allSettled(asked);
    await until(() => processes.calls().length === 2);
    whole.close();
    expect((await ended).map((r) => r.status)).toEqual(["rejected", "rejected", "rejected"]);
    await expect(whole.files(repos)).rejects.toThrow("stopping");
    expect(processes.calls().length).toBe(2);
  });

  it("leaves out nothing but hidden files and what cannot be shown", async () => {
    write(proj, { ".notes/a.md": "a\n", "b.bin": "x\u0000" });
    const dir = realpathSync(proj);
    const paths = repoPaths(dir);
    const list = (await ask(api("files", { repo: "proj" }))).json.map((f: any) => f.path);
    expect(list).toEqual(listedPaths(paths).filter((p) => shownFile(dir, paths, p)));
    expect(existsSync(join(proj, "b.bin")) && list.includes("b.bin")).toBe(false);
  });
});
