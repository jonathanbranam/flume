import { execFile, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  addComment,
  checkProject,
  createTask,
  formatProblem,
  ID_ALPHABET,
  isValidId,
  listTaskFiles,
  mintId,
  parseTaskYaml,
  reopenTask,
  resolveRef,
  resolveTask,
  retitleTask,
  serializeTaskYaml,
  type TaskEntry,
} from "../src/core/index.ts";
import { startDaemon } from "../src/daemon/index.ts";
import { currentForm, git } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "flume-tasks-"));
  mkdirSync(join(root, ".flume"));
  writeFileSync(join(root, ".flume", "config.yaml"), "root: .\n");
  currentForm(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const ls = (state: string) => {
  try {
    return readdirSync(join(root, state === "open" ? "flume/tasks" : "flume/archive/tasks"));
  } catch {
    return [];
  }
};
/** Write a task folder by hand: task.yaml from `yaml`, body.md from `body`. */
const put = (state: string, name: string, yaml: string, body = "# T\n\n## The ask\n\n") => {
  const d = join(root, state === "open" ? "flume/tasks" : "flume/archive/tasks", name);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, "task.yaml"), yaml);
  writeFileSync(join(d, "body.md"), body);
};
const fm = (id: string, extra = "", kind = "feature") =>
  `id: "${id}"\ntitle: T ${id}\nkind: ${kind}\narea: a\nslug: a\ncreated: 2026-11-20\n${extra}`;
const runCheck = () => {
  const r = spawnSync("node", [bin, "check"], { cwd: root, encoding: "utf8" });
  return { code: r.status, out: r.stdout.split("\n").filter(Boolean) };
};
const read = (e: { path: string }, f: string) => readFileSync(join(root, e.path, f), "utf8");

describe("task files", () => {
  it("s-75e6 a new task lands in open", () => {
    createTask(root, { area: "misc", title: "Fix the login redirect", kind: "bug" });
    expect(ls("open").length).toBe(1);
    const d = join(root, "flume/tasks", ls("open")[0] as string);
    expect(readdirSync(d).sort()).toEqual(["body.md", "task.yaml"]);
    expect(ls("resolved").length).toBe(0);
  });

  const slugOf = (title: string, kind = "chore") => {
    const e = createTask(root, { area: "web", title, kind });
    return /^web-(.*?)(-_epic)?-[a-z0-9]{4}$/.exec(e.stem)?.[1];
  };

  it("s-de2d slug punctuation and case", () => {
    expect(slugOf(" Login page: drops the redirect (SSO)! ")).toBe("login-page-drops-the");
  });

  it("s-e99a a long title is not cut in a word", () => {
    expect(slugOf("Internationalization of everything")).toBe("internationalization");
    expect(slugOf("An unreasonably-long-single-word")).toBe("an-unreasonably-long");
    expect(slugOf("Authentication overhaul", "epic")).toBe("overhaul");
  });

  it("s-7844 letters outside ASCII", () => {
    expect(slugOf("Caf\u00e9 \u00dcber")).toBe("cafe-uber");
    expect(slugOf("Don't cut")).toBe("dont-cut");
    expect(slugOf("\u65e5\u672c\u8a9e\u306e\u984c")).toBe("task");
  });

  it("s-7ceb a new ID is well formed", () => {
    for (let i = 0; i < 50; i++) createTask(root, { area: "misc", title: `t${i}`, kind: "chore" });
    for (const e of listTaskFiles(root)) {
      expect(e.nameId).toHaveLength(4);
      expect([...e.nameId].every((c) => ID_ALPHABET.includes(c))).toBe(true);
      expect(["xxxx", "back"]).not.toContain(e.nameId);
    }
    expect(isValidId("xxxx")).toBe(false);
    expect(isValidId("a0bc")).toBe(false);
    expect(mintId(new Set())).toMatch(/^[a-hjkmnp-z2-9]{4}$/);
  });

  it("s-96f3 IDs of resolved tasks stay taken", () => {
    for (let i = 0; i < 200; i++) {
      createTask(root, { area: "misc", title: `t${i}`, kind: "chore" });
    }
    for (const e of listTaskFiles(root)) resolveTask(root, e.nameId);
    for (let i = 0; i < 200; i++) createTask(root, { area: "misc", title: `u${i}`, kind: "chore" });
    const ids = new Set(listTaskFiles(root).map((e) => e.nameId));
    expect(ids.size).toBe(400);
    // 30s: 400 sequential creates are slow under parallel load
  }, 30000);

  it("s-b4b4 retitle keeps the name", () => {
    const e = createTask(root, { area: "misc", title: "Old title", kind: "chore" });
    retitleTask(root, e.nameId, "Brand new title");
    expect(ls("open")).toEqual([e.stem]);
    expect(read(e, "task.yaml")).toContain("title: Brand new title\n");
  });

  it("s-3f1d a new task has only the minimal fields", () => {
    const e = createTask(root, {
      area: "docs",
      title: "Add a roadmap",
      kind: "feature",
      now: new Date("2026-11-20T10:00:00Z"),
    });
    const r = parseTaskYaml(read(e, "task.yaml"));
    if (!r.ok) throw new Error(r.error);
    expect(r.file.doc.toJS()).toEqual({
      id: e.nameId,
      title: "Add a roadmap",
      kind: "feature",
      area: "docs",
      slug: "add-a-roadmap",
      created: "2026-11-20",
    });
  });

  it("s-9e99 IDs in task.yaml are bare", () => {
    put("open", "a-a-_epic-q3rp", fm("q3rp", "", "epic"));
    const e = createTask(root, { title: "Part", kind: "feature", parent: "[[a-a-_epic-q3rp]]" });
    expect(read(e, "task.yaml").split("\n")).toContain('parent: "q3rp"');
  });

  it("s-9611 every ID is in double quotes", () => {
    put("open", "a-a-_epic-3e45", fm("3e45", "", "epic"));
    put("open", "a-a-6646", fm("6646"));
    put("open", "a-a-k7tm", fm("k7tm"));
    const e = createTask(root, {
      title: "Part",
      kind: "feature",
      parent: "3e45",
      blockedBy: ["6646", "3e45"],
      related: ["k7tm"],
    });
    const text = read(e, "task.yaml");
    expect(text).toContain(`id: "${e.nameId}"\n`);
    expect(text).toContain(
      'parent: "3e45"\nblocked_by:\n  - "6646"\n  - "3e45"\nrelated:\n  - "k7tm"\n',
    );
    expect(parse(text)).toMatchObject({
      id: e.nameId,
      parent: "3e45",
      blocked_by: ["6646", "3e45"],
      related: ["k7tm"],
    });
  });

  it("s-94d2 titles that YAML would misread", () => {
    for (const [title, line] of [
      ["3.10", 'title: "3.10"'],
      ["1e3", 'title: "1e3"'],
      ["true", 'title: "true"'],
      ["null", 'title: "null"'],
      ["yes", "title: yes"],
      ["Add a roadmap", "title: Add a roadmap"],
    ] as const) {
      const now = new Date("2026-11-20T10:00:00Z");
      const e = createTask(root, { area: "misc", title, kind: "chore", now });
      const text = read(e, "task.yaml");
      expect(text.split("\n")).toEqual(expect.arrayContaining([line, "created: 2026-11-20"]));
      expect(parse(text).title).toBe(title);
    }
  });

  it("s-e2a2 an ID typed without quotes", () => {
    put("open", "a-a-6646", fm("6646"));
    const typed = (title: string, id: string, blocker: string) =>
      `# why\nid: ${id} # mine\ntitle: ${title}\nkind: bug\narea: a\nslug: a\ncreated: 2026-11-20\nblocked_by:\n  - ${blocker} # first\nextra: x\n`;
    put("open", "a-a-3e45", typed("Old", "3e45", "6646"));
    const e = resolveRef(listTaskFiles(root), "3e45") as TaskEntry;
    const r = parseTaskYaml(e.yaml as string);
    if (!r.ok) throw new Error(r.error);
    expect(r.file.doc.toJS()).toMatchObject({ id: "3e45", blocked_by: ["6646"] });
    retitleTask(root, "3e45", "New");
    expect(read(e, "task.yaml")).toBe(typed("New", '"3e45"', '"6646"'));
  });

  it("s-ad67 an unknown kind is refused", () => {
    expect(() => createTask(root, { area: "misc", title: "x", kind: "idea" })).toThrow(
      /feature, bug, chore/,
    );
    expect(ls("open").length).toBe(0);
  });

  it("s-8719 resolve then reopen", () => {
    const e = createTask(root, { area: "misc", title: "Thing", kind: "chore" });
    const r = resolveTask(root, e.nameId, new Date("2026-11-21T01:02:03.456Z"));
    expect(r.state).toBe("resolved");
    expect(read(r, "task.yaml")).toContain("resolved: 2026-11-21T01:02:03Z\n");
    expect(read(r, "task.yaml")).toContain("resolution: done\n");
    expect(ls("open")).toEqual([]);
    expect(r.stem).toBe(e.stem);
    const o = reopenTask(root, e.nameId);
    expect(o.state).toBe("open");
    expect(read(o, "task.yaml")).not.toContain("resolved:");
    expect(read(o, "task.yaml")).not.toContain("resolution");
    expect(read(o, "task.yaml")).not.toContain("status");
  });

  it("s-a614 a parent must be an epic", () => {
    const f = createTask(root, { area: "misc", title: "Feat", kind: "feature" });
    expect(() =>
      createTask(root, { area: "misc", title: "Kid", kind: "feature", parent: f.nameId }),
    ).toThrow(/not an epic/);
    expect(ls("open").length).toBe(1);
  });

  it("s-3437 default body", () => {
    const e = createTask(root, { area: "misc", title: "Plain", kind: "chore" });
    expect(read(e, "body.md")).toBe("# Plain\n\n## The ask\n\n");
  });

  it("s-1c69 first and second comment", () => {
    const e = createTask(root, { area: "misc", title: "Plain", kind: "chore" });
    addComment(root, e.stem, "First", "scout", new Date(2026, 10, 17, 14, 5));
    const u = addComment(root, e.stem, "Second", "remus", new Date(2026, 10, 17, 14, 6));
    expect(read(u, "comments.md")).toMatch(
      /^# Comments\n\n## 2026-11-17 14:05 [+-]\d\d:\d\d, scout\n\nFirst\n\n## 2026-11-17 14:06 [+-]\d\d:\d\d, remus\n\nSecond\n$/,
    );
    expect(read(u, "body.md")).toBe("# Plain\n\n## The ask\n\n");
  });

  it("s-b2c3 other files stay and travel", () => {
    const e = createTask(root, { area: "misc", title: "Plain", kind: "chore" });
    writeFileSync(join(root, e.path, "notes.csv"), "a,b\n1,2\n");
    addComment(root, e.stem, "Hi", "scout");
    const r = resolveTask(root, e.stem);
    expect(readFileSync(join(root, r.path, "notes.csv"), "utf8")).toBe("a,b\n1,2\n");
    expect(r.path).toContain("/archive/tasks/");
    expect(read(r, "body.md")).toBe("# Plain\n\n## The ask\n\n");
  });

  it("s-daad tasks at the top of the repository", () => {
    writeFileSync(join(root, "flume.yaml"), "dir: .\n");
    const e = createTask(root, { area: "misc", title: "Top", kind: "chore" });
    expect(e.path).toBe(`tasks/${e.stem}`);
    expect(existsSync(join(root, "tasks", e.stem, "task.yaml"))).toBe(true);
    expect(existsSync(join(root, "flume", "tasks"))).toBe(false);
  });

  it("s-ed18 a task with a project", () => {
    const a = createTask(root, { area: "misc", title: "Mine", kind: "chore", project: "backend" });
    const b = createTask(root, { area: "misc", title: "Free", kind: "chore" });
    expect(read(a, "task.yaml")).toContain("project: backend\n");
    expect(read(b, "task.yaml")).not.toContain("project");
  });

  it("s-fa81 a link stays valid after a move", () => {
    const b = createTask(root, { area: "misc", title: "Bee", kind: "chore" });
    createTask(root, {
      area: "misc",
      title: "Aye",
      kind: "chore",
      body: `See [[${b.stem}|bee]].\n`,
    });
    expect(checkProject(root)).toEqual([]);
    resolveTask(root, b.nameId);
    expect(checkProject(root)).toEqual([]);
  });
});

describe("wiki links in task files are not checked", () => {
  it("s-3fc3 check with links to no task", () => {
    const text = "# T\n\n[[some-other-page]] and `[[some-other-page]]`\n";
    put("open", "a-a-k7tm", fm("k7tm"), text);
    const d = join(root, "flume/tasks/a-a-k7tm");
    writeFileSync(join(d, "comments.md"), text);
    writeFileSync(join(d, "plan.md"), text);
    expect(runCheck()).toEqual({ code: 0, out: [] });
  });
});

describe("flume check", () => {
  it("s-5496 a clean project", () => {
    createTask(root, { area: "misc", title: "one", kind: "epic" });
    const b = createTask(root, { area: "misc", title: "two", kind: "chore" });
    createTask(root, { area: "misc", title: "three", kind: "chore" });
    resolveTask(root, b.nameId);
    expect(runCheck()).toEqual({ code: 0, out: [] });
  });

  it("s-d5a6 a hand edit breaks the ID", () => {
    const e = createTask(root, { area: "misc", title: "one", kind: "chore" });
    const p = join(root, e.path, "task.yaml");
    writeFileSync(
      p,
      readFileSync(p, "utf8").replace(new RegExp(`id: "?${e.nameId}"?`), 'id: "zzzz"'),
    );
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(1);
    expect(r.out[0]).toMatch(new RegExp(`^${e.path}: id zzzz differs from the id`));
  });

  it("s-8749 IDs without double quotes", async () => {
    put("open", "a-a-k7tm", fm("k7tm"));
    put("open", "a-a-n3pq", fm("n3pq"));
    const typed = fm("3e45", "blocked_by: [k7tm, n3pq]\n").replace('"3e45"', "3e45");
    put("open", "a-a-3e45", typed);
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(2);
    expect(r.out[0]).toMatch(/^flume\/tasks\/a-a-3e45: id .*double quotes/);
    expect(r.out[1]).toMatch(/^flume\/tasks\/a-a-3e45: blocked_by .*double quotes/);
    // Show and update go through a daemon, which needs a git repository.
    git(root, "init", "-q");
    git(root, "config", "user.email", "t@example.com");
    git(root, "config", "user.name", "t");
    git(root, "add", "-A");
    git(root, "commit", "-qm", "tasks");
    const d = await startDaemon({ root });
    try {
      const env = { ...process.env, FLUME_URL: d.url };
      const flume = async (...args: string[]) =>
        (await promisify(execFile)("node", [bin, ...args], { cwd: root, env })).stdout;
      expect(await flume("task", "show", "3e45")).toContain("id: 3e45\n");
      await flume("task", "update", "k7tm", "title", "New");
    } finally {
      await d.close();
    }
    expect(readFileSync(join(root, "flume/tasks/a-a-k7tm/task.yaml"), "utf8")).toContain(
      "title: New\n",
    );
    expect(readFileSync(join(root, "flume/tasks/a-a-3e45/task.yaml"), "utf8")).toBe(typed);
  });

  it("s-b0d8 duplicate IDs", () => {
    put("open", "a-a-k7tm", fm("k7tm"));
    put("resolved", "a-a-k7tm", fm("k7tm", "resolved: 2026-11-21T00:00:00Z\nresolution: done\n"));
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out.filter((l) => l.includes("duplicate id"))).toHaveLength(2);
    expect(r.out.some((l) => l.startsWith("flume/tasks/a-a-k7tm:"))).toBe(true);
    expect(r.out.some((l) => l.startsWith("flume/archive/tasks/a-a-k7tm:"))).toBe(true);
  });

  it("s-b427 a broken reference", () => {
    put("open", "a-a-k7tm", fm("k7tm", 'blocked_by: ["mmmm"]\n'), "# T\n\n[[no-such-task-abcd]]\n");
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(1);
    expect(r.out[0]).toContain("blocked_by mmmm names no task");
  });

  it("s-a4c6 wrong folder", () => {
    put("open", "a-a-k7tm", fm("k7tm", "resolved: 2026-11-21T00:00:00Z\n"));
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(1);
    expect(r.out[0]).toContain("a-a-k7tm");
    put("open", "a-a-k7tm", fm("k7tm"));
    put("resolved", "a-a-n3pq", fm("n3pq", "resolution: done\n"));
    expect(checkProject(root).map(formatProblem).join("\n")).toContain("no resolved field");
  });

  it("s-cb3b a bad file name", () => {
    put("open", "Bad Name", fm("k7tm"));
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out.some((l) => l.startsWith("flume/tasks/Bad Name:"))).toBe(true);
  });

  it("s-258c a dependency cycle", () => {
    put("open", "a-a-k7tm", fm("k7tm", 'blocked_by: ["n3pq"]\n'));
    put("open", "a-a-n3pq", fm("n3pq", 'blocked_by: ["k7tm"]\n'));
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(2);
  });

  it("s-8645 check offline", () => {
    put("open", "a-a-k7tm", fm("n3pq"));
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(1);
    expect(r.out[0]).toContain("flume/tasks/a-a-k7tm");
  });

  it("s-da82 resolution disagrees with the folder", () => {
    put("open", "a-a-k7tm", fm("k7tm", "resolution: done\n"));
    put("resolved", "a-a-n3pq", fm("n3pq", "resolved: 2026-11-21T00:00:00Z\n"));
    put("resolved", "a-a-d4ef", fm("d4ef", "resolved: 2026-11-21T00:00:00Z\nresolution: maybe\n"));
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out).toHaveLength(3);
    expect(r.out.every((l) => l.includes("resolution"))).toBe(true);
  });

  it("a folder tasks/open or tasks/resolved is an ordinary folder that is not a task", () => {
    for (const old of ["open", "resolved"]) {
      const d = join(root, "flume/tasks", old, "x-k7tm");
      mkdirSync(d, { recursive: true });
      writeFileSync(join(d, "task.yaml"), fm("k7tm"));
      writeFileSync(join(d, "body.md"), "b\n");
    }
    const r = runCheck();
    expect(r.code).toBe(1);
    expect(r.out.some((l) => l.startsWith("flume/tasks/open: task.yaml missing"))).toBe(true);
    expect(r.out.some((l) => l.startsWith("flume/tasks/resolved: task.yaml missing"))).toBe(true);
    expect(listTaskFiles(root).map((e) => e.path)).toEqual([
      "flume/tasks/open",
      "flume/tasks/resolved",
    ]);
  });

  it("reports missing files, kind, parent and field problems", () => {
    put("open", "a-k7tm", "id: [\n");
    put("open", "b-n3pq", 'id: "n3pq"\ntitle: x\n');
    put("open", "c-d4ef", fm("d4ef", "", "idea"));
    put("open", "d-g5hj", fm("g5hj", 'parent: "d4ef"\n'));
    mkdirSync(join(root, "flume/tasks/e-m2np"));
    const text = checkProject(root).map(formatProblem).join("\n");
    expect(text).toContain("task.yaml not parsable");
    expect(text).toContain("required field kind missing");
    expect(text).toContain("kind idea is not one of");
    expect(text).toContain("parent d4ef is not an epic");
    expect(text).toContain("flume/tasks/e-m2np: task.yaml missing");
    expect(text).toContain("flume/tasks/e-m2np: body.md missing");
  });
});

describe("task file format", () => {
  it("round-trips without reordering", () => {
    const text =
      'kind: bug\nid: "k7tm"\ntitle: "A: tricky"\nrelated:\n  - "n3pq"\ncreated: 2026-11-20\n';
    const r = parseTaskYaml(text);
    if (!r.ok) throw new Error(r.error);
    expect(serializeTaskYaml(r.file)).toBe(text);
  });

  it("resolves bare IDs, stems and links", () => {
    const e = createTask(root, { area: "misc", title: "Find me", kind: "chore" });
    const all = listTaskFiles(root);
    expect(resolveRef(all, e.nameId)?.stem).toBe(e.stem);
    expect(resolveRef(all, e.stem)?.stem).toBe(e.stem);
    expect(resolveRef(all, `[[${e.stem}|label]]`)?.stem).toBe(e.stem);
    expect(resolveRef(all, "zzzz")).toBeUndefined();
    expect(e.path.slice(-4)).toBe(e.nameId);
  });
});
