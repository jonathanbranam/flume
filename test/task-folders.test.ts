// Task folders: names, places, renames and the links that follow (fl-rpz9). Specs: task-files, api,
// cli and workflow. The migration to them is in migrations.test.ts.
import { execFile } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  checkProject,
  createTask,
  listTaskFiles,
  type NewTask,
  relink,
  reopenTask,
  resolveTask,
  type TaskEntry,
  type TaskPatch,
  updateTask,
} from "../src/core/index.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { startText } from "../src/migrations/format.ts";
import { bin, git, repo, sandbox, write } from "./layout-fixture.ts";

const { top, env } = sandbox("flume-folders-");
afterAll(() => rmSync(top, { recursive: true, force: true }));

let count = 0;
let root: string;
beforeEach(() => {
  root = join(top, `r${++count}`);
  repo(root, {
    "flume.yaml": "dir: flume\nprojects:\n  web: {}\n  api: {}\n",
    "flume/migrations.yaml": startText(),
  });
});

const mk = (t: Partial<NewTask>) =>
  createTask(root, {
    title: "Some work",
    kind: "chore",
    ...(t.parent === undefined ? { area: "misc" } : {}),
    ...t,
  });
const set = (e: TaskEntry, patch: TaskPatch) => updateTask(root, e.nameId, patch);
const now = (e: TaskEntry) => listTaskFiles(root).find((x) => x.nameId === e.nameId) as TaskEntry;
/** A task's task.yaml with every value as text, as flume reads it: an ID such as 4e44 stays one. */
const yaml = (e: TaskEntry) => parse(now(e).yaml as string, { schema: "failsafe" });
const read = (path: string) => readFileSync(join(root, path), "latin1");
/** Every file in the flume root, by path. */
const files = () =>
  Object.fromEntries(
    readdirSync(join(root, "flume"), { recursive: true, encoding: "utf8" })
      .sort()
      .filter((p) => statSync(join(root, "flume", p)).isFile())
      .map((p) => [p, read(`flume/${p}`)]),
  );
const unchanged = (f: () => unknown, says: RegExp) => {
  const before = files();
  expect(f).toThrow(says);
  expect(files()).toEqual(before);
};

describe("places", () => {
  it("s-0286 each project has its own task folders", () => {
    const a = mk({ project: "web" });
    const b = mk({});
    expect([dirname(a.path), dirname(b.path)]).toEqual(["flume/projects/web/tasks", "flume/tasks"]);
    for (const e of [a, b]) resolveTask(root, e.nameId);
    expect([now(a).path, now(b).path]).toEqual([
      `flume/projects/web/archive/tasks/${a.stem}`,
      `flume/archive/tasks/${b.stem}`,
    ]);
    expect(listTaskFiles(root)).toHaveLength(2);
    expect(reopenTask(root, a.nameId).path).toBe(a.path);
  });

  it("s-f7ff a folder in another place is still read, closed and reopened where it is", () => {
    const a = mk({ project: "web" });
    const old = `flume/tasks/old-name-${a.nameId}`;
    mkdirSync(join(root, "flume/tasks"), { recursive: true });
    renameSync(join(root, a.path), join(root, old));
    expect(now(a).path).toBe(old);
    expect(yaml(a).project).toBe("web");
    expect(resolveTask(root, a.nameId).path).toBe(`flume/archive/tasks/old-name-${a.nameId}`);
    expect(reopenTask(root, a.nameId).path).toBe(old);
  });
});

describe("names", () => {
  it("s-627e names sort by area and epic", () => {
    const epic = mk({ kind: "epic", area: "boxes", slug: "looks" });
    const inIt = mk({ parent: epic.nameId, slug: "distinct" });
    const free = mk({ area: "boxes", slug: "go-to-code" });
    expect([epic, inIt, free].map((e) => e.stem)).toEqual([
      `boxes-looks-_epic-${epic.nameId}`,
      `boxes-looks-distinct-${inIt.nameId}`,
      `boxes-go-to-code-${free.nameId}`,
    ]);
    expect(checkProject(root)).toEqual([]);
  });

  it("s-48d5 bad areas and slugs are refused", () => {
    for (const area of ["Boxes", "go-to", "abcdefghijk", ""])
      unchanged(() => mk({ area }), /area must be one word of 1 to 10 lowercase/);
    for (const slug of ["Two", "a--b", "-a", "a".repeat(21)])
      unchanged(() => mk({ slug }), /slug must be lowercase.*at most 20 characters/);
    unchanged(() => mk({ kind: "epic", slug: "a".repeat(11) }), /at most 10 characters/);
    expect(listTaskFiles(root)).toEqual([]);
  });

  it("s-119e no area", () => {
    mk({ project: "web", area: "ranges" });
    resolveTask(root, mk({ project: "web", area: "boxes" }).nameId);
    mk({ area: "other" });
    const tell = (project: string) => {
      let said = "";
      try {
        createTask(root, { title: "Fix it", kind: "bug", project });
      } catch (e) {
        said = (e as Error).message;
      }
      expect(said.split("\n")).toHaveLength(2);
      expect(said).toContain("flume task new 'Fix it' --area AREA");
      return said;
    };
    expect(tell("web")).toContain("areas in use: boxes, ranges");
    expect(tell("web")).not.toContain("other");
    expect(tell("api")).toContain("no areas are in use yet");
    expect(listTaskFiles(root)).toHaveLength(3);
  });

  it("s-a272 the epic gives the area", () => {
    const epic = mk({ kind: "epic", area: "boxes" });
    for (const area of [undefined, "boxes"])
      expect(yaml(mk({ parent: epic.nameId, area })).area).toBe("boxes");
    unchanged(
      () => mk({ parent: epic.nameId, area: "ranges" }),
      new RegExp(`epic ${epic.nameId} has boxes`),
    );
  });

  it("quotes an area or slug of digits", () => {
    const e = mk({ area: "2026", slug: "7" });
    expect(now(e).yaml).toContain('area: "2026"\nslug: "7"\n');
  });
});

describe("renames", () => {
  it("s-95f6 area and slug rename the folder", () => {
    const e = mk({ slug: "old" });
    set(e, { area: "boxes" });
    set(e, { slug: "legend" });
    expect(readdirSync(join(root, "flume/tasks"))).toEqual([`boxes-legend-${e.nameId}`]);
    expect(yaml(e)).toMatchObject({ id: e.nameId, area: "boxes", slug: "legend" });
  });

  it("s-a160 a task moves between epics and out", () => {
    const looks = mk({ kind: "epic", area: "boxes", slug: "looks" });
    const speed = mk({ kind: "epic", area: "runs", slug: "speed" });
    const e = mk({ parent: looks.nameId, slug: "legend" });
    set(e, { parent: speed.nameId });
    expect(now(e).stem).toBe(`runs-speed-legend-${e.nameId}`);
    unchanged(() => set(e, { area: "boxes" }), new RegExp(`epic ${speed.nameId} has runs`));
    set(e, { parent: null });
    expect(now(e).stem).toBe(`runs-legend-${e.nameId}`);
    expect(yaml(e).area).toBe("runs");
  });

  it("s-d469 an epic renames its tasks", () => {
    const epic = mk({ kind: "epic", area: "boxes", slug: "looks" });
    const a = mk({ parent: epic.nameId, slug: "one", project: "web" });
    const b = mk({ parent: epic.nameId, slug: "two" });
    resolveTask(root, b.nameId);
    set(epic, { slug: "view" });
    set(epic, { area: "maps" });
    expect([now(a).path, now(b).path, now(epic).path]).toEqual([
      `flume/projects/web/tasks/maps-view-one-${a.nameId}`,
      `flume/archive/tasks/maps-view-two-${b.nameId}`,
      `flume/tasks/maps-view-_epic-${epic.nameId}`,
    ]);
    expect([yaml(a).area, yaml(b).area]).toEqual(["maps", "maps"]);
    expect(checkProject(root)).toEqual([]);
  });

  it("s-2fcf an epic is renamed as a whole or not at all", () => {
    const epic = mk({ kind: "epic", area: "boxes", slug: "looks" });
    mk({ parent: epic.nameId, slug: "one" });
    const b = mk({ parent: epic.nameId, slug: "two" });
    const way = `flume/tasks/boxes-view-two-${b.nameId}`;
    write(root, { [`${way}/notes.txt`]: "x", "flume/roadmap.md": `- [[${epic.stem}]]\n` });
    unchanged(() => set(epic, { slug: "view" }), new RegExp(`${way} is in the way`));
    // Neither does a task of the epic whose task.yaml cannot be read.
    rmSync(join(root, way), { recursive: true });
    writeFileSync(join(root, b.path, "task.yaml"), `parent: ${epic.nameId}\nid: [\n`);
    unchanged(() => set(epic, { slug: "view" }), /task.yaml not parsable/);
  });

  it("s-a228 a project change moves the folder", () => {
    const e = mk({ project: "web" });
    set(e, { project: "api" });
    expect(now(e).path).toBe(`flume/projects/api/tasks/${e.stem}`);
    set(e, { project: "" });
    expect(now(e).path).toBe(`flume/tasks/${e.stem}`);
    expect(yaml(e).project).toBeUndefined();
    unchanged(() => set(e, { project: "../x" }), /plain name/);
  });

  it("s-4de5 kind to and from epic", () => {
    const long = mk({ slug: "long-slug-name" });
    const short = mk({ slug: "short" });
    unchanged(() => set(long, { kind: "epic" }), /at most 10 characters.*set another slug first/);
    set(short, { kind: "epic" });
    expect(now(short).stem).toBe(`misc-short-_epic-${short.nameId}`);
    set(short, { kind: "chore" });
    expect(now(short).stem).toBe(`misc-short-${short.nameId}`);
    // Both at once is fine.
    set(long, { kind: "epic", slug: "long" });
    expect(now(long).stem).toBe(`misc-long-_epic-${long.nameId}`);
  });

  it("a title and a slug in one change", () => {
    const e = mk({ title: "Old title" });
    set(e, { title: "New title", slug: "new" });
    expect(now(e).body).toBe("# New title\n\n## The ask\n\n");
    expect(now(e).stem).toBe(`misc-new-${e.nameId}`);
  });

  it("a refused change leaves the folder and the fields", () => {
    const a = mk({});
    unchanged(() => set(a, { slug: "new", blocked_by: ["zzzz"] }), /names no task/);
  });
});

describe("links follow a rename", () => {
  it("s-b267 every form of link", () => {
    const e = mk({ slug: "old-name" });
    const n = e.stem;
    const text = (x: string) =>
      [
        `[[${x}]] [[${x}|label ${n}]] [[${x}#A heading]] [[${x}/design]] [[flume/tasks/${x}]]`,
        `![[${x}]] [[ ${x} |spaced]] [[flume/tasks/${x}/body#^block|b]]\r`,
        `| [[${x}\\|cell]] | [[other]] [[${x}`, // the last one is not closed
        `\`\`\`\n[[${x}]]\n\`\`\``,
        `[md](${n}/body.md) ${n} [[${n}-more]] [[x${n}]] [[note|${n}]]`,
        "caf\xe9 \xff\xfe not UTF-8",
        "",
      ].join("\n");
    // The unclosed one stays.
    const unclosed = (x: string) => text(x).replace(`[[other]] [[${x}\n`, `[[other]] [[${n}\n`);
    const other = mk({});
    const body = `${resolveTask(root, other.nameId).path}/body.md`;
    const deep = `${other.path.replace("/tasks/", "/archive/tasks/")}/sub/deep.md`;
    mkdirSync(join(root, dirname(deep)));
    for (const p of [body, deep, "flume/roadmap.md"])
      writeFileSync(join(root, p), unclosed(n), "latin1");
    write(root, { "flume/workspace/guides/g.md": `[[${n}]]\n` });
    set(e, { slug: "new-name" });
    const to = `misc-new-name-${e.nameId}`;
    expect(now(e).stem).toBe(to);
    for (const p of [body, deep, "flume/roadmap.md"]) expect(read(p)).toBe(unclosed(to));
    expect(read("flume/workspace/guides/g.md")).toBe(`[[${n}]]\n`);
  });

  it("a project change keeps the links as they are", () => {
    const e = mk({});
    write(root, { "flume/roadmap.md": `- [[${e.stem}]]\n` });
    set(e, { project: "web" });
    expect(read("flume/roadmap.md")).toBe(`- [[${e.stem}]]\n`);
  });

  it("changes several names at once, and no others", () => {
    const names = new Map([
      ["a-x-aaaa", "b-x-aaaa"],
      ["a-y-bbbb", "a-x-aaaa"],
    ]);
    expect(relink("[[a-x-aaaa]][[a-y-bbbb|$&]] [[a-x-aaaab]] [[]] [[/]]", names)).toBe(
      "[[b-x-aaaa]][[a-x-aaaa|$&]] [[a-x-aaaab]] [[]] [[/]]",
    );
  });
});

describe("flume check on names", () => {
  it("reports each, with a command that corrects it", () => {
    const epic = mk({ kind: "epic", area: "boxes", slug: "looks" });
    const kid = mk({ parent: epic.nameId, slug: "one" });
    const edit = (e: TaskEntry, a: string | RegExp, b: string) => {
      const p = join(root, now(e).path, "task.yaml");
      writeFileSync(p, readFileSync(p, "utf8").replace(a, b));
    };
    const says = () => checkProject(root).map((p) => p.message);
    const up = `flume task update ${kid.nameId}`;
    edit(kid, "area: boxes", "area: misc");
    expect(says()).toEqual([`area misc is not that of its epic ${epic.nameId}: ${up} area boxes`]);
    set(kid, { area: "boxes" });
    edit(kid, "slug: one", "slug: One Two");
    expect(says()).toEqual([expect.stringMatching(new RegExp(`'One Two': ${up} slug some-work$`))]);
    set(kid, { slug: "some-work" });
    edit(kid, /$/, "project: ../x\n");
    expect(says()).toEqual([expect.stringContaining(`${up} project PROJECT`)]);
    edit(kid, "project: ../x\n", "");
    edit(epic, "area: boxes\n", "");
    const fix = `flume task update ${epic.nameId} area AREA`;
    expect(says()).toEqual([`has no area: ${fix}`, expect.stringContaining(fix)]);
    // A task that has no name yet can still change its other fields.
    set(kid, { title: "T" });
    unchanged(() => set(epic, { slug: "new" }), /no area yet/);
    set(epic, { area: "maps" });
    expect(now(kid).stem).toBe(`maps-looks-some-work-${kid.nameId}`);
    expect(says()).toEqual([]);
  });
});

describe("through the daemon", () => {
  let d: Daemon;
  beforeEach(async () => {
    d = await startDaemon({ root });
  });
  afterEach(() => d.close());

  // biome-ignore lint/suspicious/noExplicitAny: JSON from the daemon
  type Answer = { status: number; body: any };
  const call = async (method: string, path: string, body?: unknown, by = ""): Promise<Answer> => {
    const r = await fetch(`${d.url}${path}`, {
      method,
      headers: by === "" ? {} : { "x-flume-agent": by },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, body: await r.json() };
  };
  const post = async (t: object) => (await call("POST", "/api/tasks", { area: "misc", ...t })).body;
  const patch = (t: { id: string }, body: object, by = "") =>
    call("PATCH", `/api/tasks/${t.id}`, body, by);
  const flume = (...args: string[]) =>
    new Promise<{ status: number; stdout: string; stderr: string }>((done) => {
      const e = { ...env, FLUME_URL: d.url, CLAUDECODE: "", CLAUDE_CODE_SESSION_ID: "" };
      execFile("node", [bin, ...args], { cwd: top, env: e }, (err, stdout, stderr) =>
        done({ status: err ? Number(err.code) : 0, stdout, stderr }),
      );
    });
  const commits = () => Number(git(root, "rev-list", "--count", "HEAD"));
  const commitAll = () => {
    git(root, "add", "-A");
    git(root, "commit", "-qm", "by hand");
  };
  const status = () =>
    git(root, "status", "--porcelain", "--no-renames", "--untracked-files=all").split("\n");
  const inCommit = () =>
    git(root, "show", "--format=", "--name-only", "--no-renames", "HEAD").split("\n");
  const history = (path: string) =>
    read(`${path}/history.jsonl`)
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));

  it("s-e912 area, slug and project", async () => {
    const t = await post({ title: "T" });
    const r = await patch(t, { area: "web", slug: "login", project: "backend" });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      area: "web",
      slug: "login",
      project: "backend",
      name: `web-login-${t.id}`,
      path: `flume/projects/backend/tasks/web-login-${t.id}`,
    });
    const ids = async (area: string) =>
      (await call("GET", `/api/tasks?area=${area}`)).body.map((x: { id: string }) => x.id);
    expect([await ids("web"), await ids("misc")]).toEqual([[t.id], []]);
    expect(status()).toEqual([""]);
  });

  it("s-fe22 an update that changes nothing", async () => {
    const t = await post({ title: "Same" });
    const n = commits();
    expect((await patch(t, { title: "Same" })).status).toBe(200);
    expect((await patch(t, { area: "misc" })).status).toBe(200);
    expect([commits(), status()]).toEqual([n, [""]]);
  });

  it("s-60f4 a rename is one commit", async () => {
    const epic = await post({ title: "Looks", kind: "epic" });
    const a = await post({ title: "One", parent: epic.id });
    const b = await post({ title: "Two", parent: epic.id });
    const links = `[[${epic.name}]] [[${a.name}]]\n`;
    const c = await post({ title: "Three", body: links });
    write(root, { "flume/roadmap.md": `# Roadmap\n\n- ${links}`, ".gitignore": "*.log\n" });
    commitAll();
    write(root, { [`${c.path}/open.txt`]: "x", [`${epic.path}/my.log`]: "x" });
    const n = commits();
    const r = await patch(epic, { slug: "view" });
    expect(r.status, r.body.error).toBe(200);
    expect(commits()).toBe(n + 1);
    const now = [
      r.body,
      ...(await Promise.all([a, b].map((x) => call("GET", `/api/tasks/${x.id}`)))),
    ].map((x) => (x.body?.path ?? x.path) as string);
    const folders = new Set(inCommit().map((p) => (p.endsWith("roadmap.md") ? p : dirname(p))));
    expect([...folders].sort()).toEqual(
      ["flume/roadmap.md", epic.path, a.path, b.path, c.path, ...now].sort(),
    );
    expect(inCommit().filter((p) => p.startsWith(c.path))).toEqual([`${c.path}/body.md`]);
    expect(status()).toEqual([`?? ${c.path}/open.txt`]);
    expect(existsSync(join(root, r.body.path, "my.log"))).toBe(true);
    expect((await call("GET", "/api/check")).body.problems).toEqual([]);
  });

  it("s-7470 the commit of a rename fails", async () => {
    const t = await post({ title: "T" });
    write(root, { "flume/roadmap.md": `- [[${t.name}]]\n` });
    commitAll();
    const hook = join(root, ".git/hooks/pre-commit");
    write(root, { ".git/hooks/pre-commit": "#!/bin/sh\necho the hook says no >&2\nexit 1\n" });
    chmodSync(hook, 0o755);
    const r = await patch(t, { slug: "new" });
    const to = `flume/tasks/misc-new-${t.id}`;
    expect(r.status).toBe(500);
    for (const x of ["the hook says no", `\n  ${t.path}\n`, `\n  ${to}\n`, "\n  flume/roadmap.md"])
      expect(r.body.error).toContain(x);
    rmSync(hook);
    expect((await patch(t, { slug: "new" })).status).toBe(200);
    expect(inCommit().every((p) => p.startsWith(`${to}/`))).toBe(true);
    // What the human is left with, staged: the old folder's removal and the roadmap's new link.
    expect(status()).toEqual([
      "M  flume/roadmap.md",
      ...["body.md", "history.jsonl", "task.yaml"].map((f) => `D  ${t.path}/${f}`),
    ]);
    expect(read("flume/roadmap.md")).toBe(`- [[misc-new-${t.id}]]\n`);
  });

  it("s-909b closing a task that git never had", async () => {
    const e = mk({});
    const r = await call("POST", `/api/tasks/${e.nameId}/close`);
    expect(r.status, r.body.error).toBe(200);
    expect(new Set(inCommit().map(dirname))).toEqual(new Set([`flume/archive/tasks/${e.stem}`]));
    expect(status()).toEqual([""]);
  });

  it("s-4532 a file with uncommitted changes", async () => {
    const t = await post({ title: "T" });
    write(root, { "flume/roadmap.md": `- [[${t.name}]]\n` });
    commitAll();
    appendFileSync(join(root, "flume/roadmap.md"), "by hand\n");
    const before = files();
    const r = await patch(t, { slug: "new" });
    expect([r.status, files()]).toEqual([400, before]);
    expect(r.body.error).toContain("flume/roadmap.md");
    commitAll();
    expect((await patch(t, { slug: "new" })).status).toBe(200);
    expect(read("flume/roadmap.md")).toBe(`- [[misc-new-${t.id}]]\nby hand\n`);
    expect(status()).toEqual([""]);
  });

  it("leaves a file that git ignores as it is", async () => {
    const t = await post({ title: "T" });
    write(root, { ".gitignore": "roadmap.md\n", "flume/roadmap.md": `- [[${t.name}]]\n` });
    commitAll();
    expect((await patch(t, { slug: "new" })).status).toBe(200);
    expect(read("flume/roadmap.md")).toBe(`- [[${t.name}]]\n`);
  });

  it("s-69e7 a rename is recorded in each folder", async () => {
    const epic = await post({ title: "Looks", kind: "epic" });
    const a = await post({ title: "One", parent: epic.id });
    const c = await post({ title: "Three", body: `[[${epic.name}]]\n` });
    const r = await patch(epic, { slug: "view" }, "scout");
    const own = { by: "scout", action: "rename", from: epic.name, to: r.body.name };
    expect(history(r.body.path).slice(1)).toMatchObject([
      { by: "scout", action: "update", field: "slug", from: "looks", to: "view" },
      own,
    ]);
    const kid = (await call("GET", `/api/tasks/${a.id}`)).body;
    expect(history(kid.path).slice(1)).toMatchObject([{ ...own, from: a.name, to: kid.name }]);
    expect(history(c.path)).toHaveLength(1);
    expect(read(`${c.path}/body.md`)).toContain(`[[${r.body.name}]]`);
  });

  it("s-61e0 no area and no parent, from the command line", async () => {
    await post({ title: "T", area: "web" });
    const r = await flume("task", "new", "Add search");
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr.trimEnd().split("\n")).toHaveLength(2);
    expect(r.stderr).toContain("areas in use: web");
    const line = /flume (task new '(.*)' --area) AREA/.exec(r.stderr);
    const again = await flume("task", "new", line?.[2] as string, "--area", "web");
    expect(again.stdout).toMatch(/^[a-z0-9]{4}\n$/);
  });

  it("s-f522 filter by area", async () => {
    const t = await post({ title: "T", area: "web" });
    await post({ title: "U", area: "docs" });
    const web = await flume("task", "list", "--area", "web");
    expect(web.stdout.trim().split("\n")).toHaveLength(2);
    expect(web.stdout).toContain(t.id);
    const none = await flume("task", "list", "--area", "none");
    expect([none.status, none.stdout.trim().split("\n").length]).toEqual([0, 1]);
  });

  it("s-0713 update the project", async () => {
    const t = await post({ title: "T", project: "web" });
    const up = (p: string) => flume("task", "update", t.id, "project", p);
    const at = async () => (await call("GET", `/api/tasks/${t.id}`)).body;
    expect((await up("api")).status).toBe(0);
    expect((await at()).path).toBe(`flume/projects/api/tasks/${t.name}`);
    const bad = await up("nope");
    expect(bad.status).toBe(1);
    expect(bad.stderr).toContain("nope");
    expect((await at()).project).toBe("api");
    expect((await up("")).status).toBe(0);
    expect((await at()).project).toBeNull();
  });

  it("s-bc70 a folder from an older branch", async () => {
    const right = await post({ title: "Right" });
    const moved = `flume/tasks/by-hand-${right.id}`;
    renameSync(join(root, right.path), join(root, moved));
    const old = "flume/tasks/an-old-long-name-k7tm";
    write(root, {
      [`${old}/task.yaml`]:
        "id: k7tm\ntitle: An old long name\nkind: bug\ncreated: 2026-11-20\nproject: web\n",
      [`${old}/body.md`]: "# An old long name\n",
    });
    commitAll();
    const check = async () =>
      (await call("GET", "/api/check")).body.problems as { path: string; message: string }[];
    const first = await check();
    expect(first.map((p) => p.path).sort()).toEqual([old, moved]);
    for (const { message } of first) {
      const args = /: flume (task update .*)$/.exec(message)?.[1]?.replace("AREA", "web");
      const r = await flume(...(args as string).split(" "));
      expect(r.stderr).toBe("");
    }
    expect(await check()).toEqual([]);
    expect((await call("GET", "/api/tasks/k7tm")).body.path).toBe(
      "flume/projects/web/tasks/web-an-old-long-name-k7tm",
    );
    expect(basename((await call("GET", `/api/tasks/${right.id}`)).body.path)).toBe(right.name);
    expect(status()).toEqual([""]);
  });
});
