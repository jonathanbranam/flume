import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { currentForm, register } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();

const dirs: string[] = [];
const pids: number[] = [];
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}
const flume = (cwd: string, args: string[], input?: string, extra: NodeJS.ProcessEnv = {}): Run =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env: { ...env, ...extra }, input });

function tempRepo(): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-taskcli-")));
  dirs.push(d);
  git(d, "init", "-q", "-b", "main");
  writeFileSync(join(d, "README.md"), "x\n");
  git(d, "add", "-A");
  git(d, "commit", "-qm", "init");
  return d;
}

/** A repo with a real `flume serve` process (stopped by pid in afterAll). */
async function project(): Promise<string> {
  const repo = tempRepo();
  spawnSync("node", [bin, "init"], { cwd: repo, env });
  register(repo, "backend");
  const child = spawn("node", [bin, "serve"], { cwd: repo, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
  return repo;
}

/** The rows of a list's text, without the header row, split at the column gaps. */
const rowsOf = (text: string) =>
  text
    .split("\n")
    .slice(1)
    .filter(Boolean)
    .map((l) => l.split(/ {2,}/));
const ls = (repo: string, state: string) => {
  const p = join(repo, state === "open" ? "flume/tasks" : "flume/archive/tasks");
  return existsSync(p) ? readdirSync(p).sort() : [];
};
const readFile = (repo: string, folder: string, f: string) =>
  readFileSync(join(repo, folder, f), "utf8");
/** What flume task show prints for the task folder: task.yaml, body.md, then comments.md if any. */
const read = (repo: string, folder: string) => {
  const c = existsSync(join(repo, folder, "comments.md"))
    ? readFile(repo, folder, "comments.md")
    : "";
  return `${readFile(repo, folder, "task.yaml")}\n${readFile(repo, folder, "body.md")}${c ? `\n${c}` : ""}`;
};
/** Create a task through the CLI; returns its id and path. */
function mk(repo: string, ...args: string[]): { id: string; path: string } {
  const r = flume(repo, ["task", "new", "--area", "misc", ...args]);
  expect(r.status).toBe(0);
  const id = r.stdout.trim();
  const path = JSON.parse(flume(repo, ["task", "show", id, "--json"]).stdout).path as string;
  return { id, path };
}

/** The line about the workflow of a task nobody has held, in a workspace that chooses none. */
const FOLLOWS = "follows: standard (the default, once it starts)\n";

describe("flume task commands", () => {
  it("s-0ab5 what a task blocks, and a resolved blocker is marked", async () => {
    const repo = await project();
    const a = mk(repo, "A").id;
    const b = mk(repo, "B").id;
    const bug = mk(repo, "Bug", "-k", "bug", "--blocked-by", a).id;
    const both = mk(repo, "Both", "--blocked-by", `${a},${b}`).id;
    const done = mk(repo, "Done", "--blocked-by", a).id;
    expect(flume(repo, ["task", "close", done]).status).toBe(0);
    const list = (...args: string[]) => flume(repo, ["task", "list", ...args]).stdout;

    const blocked = list("--blocked-by", a);
    expect(blocked.split("\n")[0]).toMatch(/TITLE +BLOCKED-BY$/);
    expect(
      rowsOf(blocked)
        .map((r) => r[0])
        .sort(),
    ).toEqual([bug, both].sort());
    expect(rowsOf(list("--blocked-by", a, "--kind", "bug")).map((r) => r[0])).toEqual([bug]);
    const json = JSON.parse(list("--blocked-by", a, "--json"));
    expect(json.map((t: any) => t.id).sort()).toEqual([bug, both].sort());

    // s-7a64: a resolved blocker is marked.
    expect(flume(repo, ["task", "close", a]).status).toBe(0);
    expect(list()).toContain(`${a} (resolved), ${b}\n`);
    const shown = flume(repo, ["task", "show", both]).stdout;
    expect(shown).toMatch(
      new RegExp(`parts: body\nfollows: .*\nblocked-by: ${a} \\(resolved\\), ${b}\n$`),
    );
    for (const t of [
      JSON.parse(flume(repo, ["task", "show", both, "--json"]).stdout),
      JSON.parse(list("--json")).find((x: any) => x.id === both),
    ]) {
      expect(t.blocked_by).toEqual([a, b]);
      expect(t.blocked_by_resolved).toEqual([a]);
    }
    flume(repo, ["serve", "stop"]);
  });

  it("s-1cf2 s-2b7e s-342a s-09f3 s-cb7d claim and assign warn about open blockers", async () => {
    const repo = await project();
    const me = { AGENT_NAME: "blockwarn" };
    const claim = (id: string, ...args: string[]) =>
      flume(repo, ["task", "claim", id, ...args], undefined, me);
    const warning = (id: string, open: string) =>
      `warning: ${id} is blocked by open ${open} before starting on it\n`;
    const a = mk(repo, "A").id;
    const b = mk(repo, "B", "--blocked-by", a).id;

    // s-1cf2: claim and assign both warn, and both still take the task.
    const took = (r: Run, who: string) => {
      expect(r.status).toBe(0);
      expect(r.stderr).toBe(warning(b, `task: ${a}; finish it`));
      const t = JSON.parse(flume(repo, ["task", "show", b, "--json"]).stdout);
      expect(t.assignee).toBe(who);
      expect(t.blocked_by).toEqual([a]);
    };
    const claimed = claim(b);
    took(claimed, "blockwarn");
    expect(claimed.stdout).toBe(flume(repo, ["task", "step", b]).stdout);
    const assigned = flume(repo, ["task", "assign", b, "rook", "--force"]);
    took(assigned, "rook");
    expect(assigned.stdout).toBe("");

    // s-cb7d: standard output is the task's JSON and nothing else.
    const json = claim(mk(repo, "Json", "--blocked-by", a).id, "--json");
    expect(json.status).toBe(0);
    const id = JSON.parse(json.stdout).id as string;
    expect(json.stdout).toBe(flume(repo, ["task", "show", id, "--json"]).stdout);
    expect(json.stderr).toBe(warning(id, `task: ${a}; finish it`));

    // s-342a
    const free = claim(mk(repo, "Free").id);
    expect([free.status, free.stderr]).toEqual([0, ""]);

    // s-09f3: of A (resolved), C and E only the open ones are named.
    const c = mk(repo, "C").id;
    const e = mk(repo, "E").id;
    const mix = mk(repo, "Mix", "--blocked-by", `${a},${c},${e}`).id;
    const only = mk(repo, "Only", "--blocked-by", a).id;
    expect(flume(repo, ["task", "close", a]).status).toBe(0);
    expect(claim(mix).stderr).toBe(warning(mix, `tasks: ${c}, ${e}; finish them`));

    // s-2b7e
    const quiet = claim(only);
    expect([quiet.status, quiet.stderr]).toEqual([0, ""]);
    expect(JSON.parse(flume(repo, ["task", "show", only, "--json"]).stdout).blocked_by).toEqual([
      a,
    ]);
    flume(repo, ["serve", "stop"]);
  });

  it("s-b7e3 close warns of dependents", async () => {
    const repo = await project();
    const a = mk(repo, "A").id;
    const deps = [mk(repo, "B", "--blocked-by", a), mk(repo, "C", "--blocked-by", a)];
    const r = flume(repo, ["task", "close", a]);
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(r.stderr).toContain(`2 open tasks list ${a} as blocked-by: `);
    for (const d of deps) {
      expect(r.stderr).toContain(d.id);
      expect(readFile(repo, d.path, "task.yaml")).toContain(a);
    }
    flume(repo, ["serve", "stop"]);
  });

  it("s-6628 close and unblock", async () => {
    const repo = await project();
    const a = mk(repo, "A").id;
    const b = mk(repo, "B").id;
    const one = mk(repo, "One", "--blocked-by", a);
    const two = mk(repo, "Two", "--blocked-by", `${a},${b}`);
    const before = Number(git(repo, "rev-list", "--count", "HEAD"));
    const r = flume(repo, ["task", "close", a, "--unblock"]);
    expect(r.status).toBe(0);
    expect(r.stderr).toContain(`removed ${a} from blocked-by of: `);
    expect(r.stderr).toContain(one.id);
    expect(r.stderr).toContain(two.id);
    expect(readFile(repo, one.path, "task.yaml")).not.toContain("blocked_by");
    const shown = JSON.parse(flume(repo, ["task", "show", two.id, "--json"]).stdout);
    expect(shown.blocked_by).toEqual([b]);
    expect(Number(git(repo, "rev-list", "--count", "HEAD"))).toBe(before + 1);
    expect(git(repo, "status", "--porcelain", "flume")).toBe("");
    flume(repo, ["serve", "stop"]);
  });

  it("s-f5ff help says relations are not enforced", () => {
    const help = flume(tempRepo(), ["task", "update", "--help"]).stdout;
    expect(help).toContain("blocked-by and related are plain records");
    expect(help).toContain("--unblock");
  });

  it("s-41e6 daemon not running", () => {
    const repo = tempRepo();
    spawnSync("node", [bin, "init"], { cwd: repo, env });
    const r = flume(repo, ["task", "list"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toBe(
      "flume: the flume daemon is not running for this workspace.\nAsk the human to start it: flume serve (in its own pane).\n",
    );
  });

  it("s-2c86 unknown command", () => {
    const r = flume(tempRepo(), ["frobnicate"]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/usage/i);
  });

  it("s-0c9d task usage errors", async () => {
    const repo = await project();
    for (const args of [
      ["task", "new"],
      ["task", "list", "--bogus"],
      ["task", "frob"],
    ]) {
      const r = flume(repo, args);
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/error:|flume:/);
    }
    flume(repo, ["serve", "stop"]);
  });

  it("--help for each command lists its options", () => {
    const repo = tempRepo();
    expect(flume(repo, ["task", "--help"]).stdout).toContain("update");
    expect(flume(repo, ["task", "new", "--help"]).stdout).toContain("--blocked-by");
    expect(flume(repo, ["task", "list", "--help"]).stdout).toContain("--closed");
    expect(flume(repo, ["task", "comment", "--help"]).stdout).toContain("--body-file");
  });

  it("s-f616 new with a body from standard input", async () => {
    const repo = await project();
    const r = flume(
      repo,
      ["task", "new", "--area", "misc", "Fix redirect", "-k", "bug", "--body-file", "-"],
      "Users land on the home page",
    );
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/^[a-z0-9]{4}\n$/);
    const path = JSON.parse(flume(repo, ["task", "show", r.stdout.trim(), "--json"]).stdout)
      .path as string;
    expect(readFile(repo, path, "task.yaml")).toMatch(/kind: bug/);
    expect(readFile(repo, path, "body.md").trim()).toBe(
      "# Fix redirect\n\nUsers land on the home page",
    );
    flume(repo, ["serve", "stop"]);
  });

  it("s-ed18 new with a project", async () => {
    const repo = await project();
    const t = mk(repo, "Mine", "--project", "backend");
    expect(readFile(repo, t.path, "task.yaml")).toContain("project: backend\n");
    expect(flume(repo, ["task", "new", "--area", "misc", "Bad", "--project", "../x"]).status).toBe(
      1,
    );
    flume(repo, ["serve", "stop"]);
  });

  it("s-803e default kind", async () => {
    const repo = await project();
    const t = mk(repo, "Add search");
    expect(read(repo, t.path)).toMatch(/kind: feature/);
    flume(repo, ["serve", "stop"]);
  });

  it("s-4896 new as JSON gives the name a link uses", async () => {
    const repo = await project();
    const r = flume(repo, ["task", "new", "--area", "web", "Add search", "--json"]);
    expect(r.status).toBe(0);
    const t = JSON.parse(r.stdout);
    expect(t.name).toBe(`web-add-search-${t.id}`);
    expect(t.path.split("/").pop()).toBe(t.name);
    expect(existsSync(join(repo, t.path, "task.yaml"))).toBe(true);
    flume(repo, ["serve", "stop"]);
  });

  it("s-a33e bad parent", async () => {
    const repo = await project();
    const r = flume(repo, ["task", "new", "--area", "misc", "Child", "--parent", "abcd"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("abcd");
    expect(ls(repo, "open")).toEqual([]);
    flume(repo, ["serve", "stop"]);
  });

  it("s-5a1c links and a body argument", async () => {
    const repo = await project();
    const a = mk(repo, "A");
    const b = mk(repo, "B");
    const c = mk(
      repo,
      "Follow up",
      "--blocked-by",
      a.id,
      "--related",
      b.id,
      "--body",
      "Details here",
    );
    const text = read(repo, c.path);
    expect(text).toMatch(new RegExp(`blocked_by:\\n  - "?${a.id}"?`));
    expect(text).toMatch(new RegExp(`related:\\n  - "?${b.id}"?`));
    expect(text.trim().endsWith("Details here")).toBe(true);
    flume(repo, ["serve", "stop"]);
  });

  it("s-8c13 show a task by bare ID", async () => {
    const repo = await project();
    const t = mk(repo, "Shown", "--body", "Hello");
    const r = flume(repo, ["task", "show", t.id]);
    expect(r.status).toBe(0);
    expect(r.stdout).toBe(`${readFile(repo, t.path, "task.yaml")}\nparts: body\n${FOLLOWS}`);
    const missing = flume(repo, ["task", "show", "abcd"]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("abcd");
    flume(repo, ["serve", "stop"]);
  });

  it("s-e84a show a resolved task", async () => {
    const repo = await project();
    const t = mk(repo, "Done");
    flume(repo, ["task", "close", t.id]);
    const r = flume(repo, ["task", "show", t.id]);
    expect(r.stdout).toBe(
      `${readFile(repo, t.path.replace("flume/tasks/", "flume/archive/tasks/"), "task.yaml")}\nparts: body\n`,
    );
    flume(repo, ["serve", "stop"]);
  });

  it("s-fd52 the workflow a task follows", async () => {
    const repo = await project();
    const yaml = join(repo, "flume.yaml");
    writeFileSync(
      yaml,
      `${readFileSync(yaml, "utf8").trimEnd()}\nworkflows: { kinds: { bug: light } }\n`,
    );
    const line = (id: string) =>
      /^follows: .*$/m.exec(flume(repo, ["task", "show", id]).stdout)?.[0];
    for (const [id, follows] of [
      [mk(repo, "Plain").id, "standard (the default"],
      [mk(repo, "Bug", "-k", "bug").id, "light (from its kind"],
      [mk(repo, "Own", "--workflow", "none").id, "none (chosen for this task"],
    ] as const) {
      expect(line(id)).toBe(`follows: ${follows}, once it starts)`);
      expect(flume(repo, ["task", "assign", id, "human"]).status).toBe(0);
      expect(line(id)).toBe(`follows: ${follows})`);
    }
    flume(repo, ["serve", "stop"]);
  });

  it("s-3f32 a workflow that cannot be worked out", async () => {
    const repo = await project();
    const yaml = join(repo, "flume.yaml");
    writeFileSync(
      yaml,
      `${readFileSync(yaml, "utf8").trimEnd()}\nworkflows: { kinds: { bug: x } }\n`,
    );
    const bug = flume(repo, ["task", "show", mk(repo, "Bug", "-k", "bug").id]);
    expect(bug.status, bug.stderr).toBe(0);
    expect(bug.stdout).toMatch(/^follows: .*no workflow named 'x'/m);
    const epic = flume(repo, ["task", "show", mk(repo, "Big", "-k", "epic").id]);
    expect(epic.status).toBe(0);
    expect(epic.stdout).not.toContain("follows:");
    flume(repo, ["serve", "stop"]);
  });

  it("s-9e76 list default is open only", async () => {
    const repo = await project();
    mk(repo, "One");
    mk(repo, "Two");
    const three = mk(repo, "Three");
    flume(repo, ["task", "close", three.id]);
    const open = rowsOf(flume(repo, ["task", "list"]).stdout);
    expect(open).toHaveLength(2);
    for (const row of open) expect(row[3]).toBe("open");
    flume(repo, ["serve", "stop"]);
  });

  it("s-fcb0 closed and all", async () => {
    const repo = await project();
    mk(repo, "One");
    mk(repo, "Two");
    const three = mk(repo, "Three");
    flume(repo, ["task", "close", three.id]);
    const closed = flume(repo, ["task", "list", "--closed"]).stdout;
    expect(closed).toBe(
      `ID    KIND     AREA  PROJECT  STATE     ASSIGNEE  TITLE\n${three.id}  feature  misc           resolved            Three\n`,
    );
    expect(rowsOf(flume(repo, ["task", "list", "--all"]).stdout)).toHaveLength(3);
    flume(repo, ["serve", "stop"]);
  });

  it("s-c56f filter by parent", async () => {
    const repo = await project();
    const epic = mk(repo, "Epic", "-k", "epic");
    const c1 = mk(repo, "Child 1", "--parent", epic.id);
    const c2 = mk(repo, "Child 2", "--parent", epic.id);
    mk(repo, "Other", "-k", "bug");
    const ids = rowsOf(flume(repo, ["task", "list", "--parent", epic.id]).stdout)
      .map((r) => r[0])
      .sort();
    expect(ids).toEqual([c1.id, c2.id].sort());
    const bugs = rowsOf(flume(repo, ["task", "list", "--kind", "bug"]).stdout);
    expect(bugs).toHaveLength(1);
    flume(repo, ["serve", "stop"]);
  });

  it("s-cde3 aligned columns", async () => {
    const repo = await project();
    const a = mk(repo, "A", "-k", "bug");
    const b = mk(repo, "B");
    flume(repo, ["task", "assign", a.id, "scout"]);
    const lines = flume(repo, ["task", "list"]).stdout.split("\n").slice(0, -1);
    expect(lines[0]).toBe("ID    KIND     AREA  PROJECT  STATE  ASSIGNEE  TITLE");
    expect(lines.slice(1).sort()).toEqual(
      [
        `${a.id}  bug      misc           open   scout     A`,
        `${b.id}  feature  misc           open             B`,
      ].sort(),
    );
    flume(repo, ["serve", "stop"]);
  });

  it("s-ec3c task list header, no header and empty", async () => {
    const repo = await project();
    const empty = flume(repo, ["task", "list"]);
    expect([empty.status, empty.stdout]).toEqual([
      0,
      "ID  KIND  AREA  PROJECT  STATE  ASSIGNEE  TITLE\n",
    ]);
    const bare = flume(repo, ["task", "list", "--no-header"]);
    expect([bare.status, bare.stdout]).toEqual([0, ""]);
    expect(flume(repo, ["task", "list", "--json"]).stdout).toBe("[]\n");
    mk(repo, "One");
    const full = flume(repo, ["task", "list"]).stdout;
    expect(flume(repo, ["task", "list", "--no-header"]).stdout).toBe(
      full.slice(full.indexOf("\n") + 1),
    );
    expect(flume(repo, ["task", "list", "--no-header", "--json"]).stdout).toBe(
      flume(repo, ["task", "list", "--json"]).stdout,
    );
    flume(repo, ["serve", "stop"]);
  });

  it("s-8dba an epic's children, all of them, as JSON", async () => {
    const repo = await project();
    const epic = mk(repo, "Epic", "-k", "epic");
    const c1 = mk(repo, "Child 1", "--parent", epic.id);
    const c2 = mk(repo, "Child 2", "--parent", epic.id);
    mk(repo, "Other");
    flume(repo, ["task", "close", c2.id]);
    const r = flume(repo, ["task", "list", "--parent", epic.id, "--all", "--json"]);
    const got = (JSON.parse(r.stdout) as { id: string; state: string }[])
      .map((t) => `${t.id} ${t.state}`)
      .sort();
    expect(got).toEqual([`${c1.id} open`, `${c2.id} resolved`].sort());
    flume(repo, ["serve", "stop"]);
  });

  it("s-6b2f list as JSON", async () => {
    const repo = await project();
    mk(repo, "One");
    mk(repo, "Two");
    const list = JSON.parse(flume(repo, ["task", "list", "--json"]).stdout);
    expect(list).toHaveLength(2);
    for (const t of list) {
      expect(t.id).toBeTruthy();
      expect(t.title).toBeTruthy();
      expect(t.kind).toBe("feature");
      expect(t.state).toBe("open");
    }
    const one = JSON.parse(flume(repo, ["task", "show", list[0].id, "--json"]).stdout);
    expect(one.id).toBe(list[0].id);
    flume(repo, ["serve", "stop"]);
  });

  it("s-9277 set blocked-by", async () => {
    const repo = await project();
    const a = mk(repo, "A", "-k", "epic");
    const b = mk(repo, "B");
    const r = flume(repo, ["task", "update", b.id, "blocked-by", a.id]);
    expect(r.status).toBe(0);
    expect(r.stdout).toBe("");
    expect(read(repo, b.path)).toMatch(new RegExp(`blocked_by:\\n  - "?${a.id}"?`));
    flume(repo, ["serve", "stop"]);
  });

  it("s-cf95 clear the parent", async () => {
    const repo = await project();
    const a = mk(repo, "A", "-k", "epic");
    const b = mk(repo, "B");
    const kid = mk(repo, "Kid", "--parent", a.id);
    let r = flume(repo, ["task", "update", kid.id, "parent", ""]);
    expect(r.status).toBe(0);
    const now = JSON.parse(flume(repo, ["task", "show", kid.id, "--json"]).stdout);
    expect(now.name).toBe(`misc-kid-${kid.id}`);
    expect(read(repo, now.path)).not.toMatch(/parent:/);
    r = flume(repo, ["task", "update", b.id, "title", "Renamed"]);
    expect(r.status).toBe(0);
    flume(repo, ["serve", "stop"]);
  });

  it("s-4fd6 unknown field refused", async () => {
    const repo = await project();
    const t = mk(repo, "A");
    const before = read(repo, t.path);
    const r = flume(repo, ["task", "update", t.id, "color", "red"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("color");
    const bad = flume(repo, ["task", "update", t.id, "kind", "idea"]);
    expect(bad.status).toBe(1);
    expect(read(repo, t.path)).toBe(before);
    flume(repo, ["serve", "stop"]);
  });

  it("s-2660 two comments in order", async () => {
    const repo = await project();
    const t = mk(repo, "A");
    const env = { AGENT_NAME: "scout" };
    expect(flume(repo, ["task", "comment", t.id, "--text", "First"], undefined, env).status).toBe(
      0,
    );
    expect(flume(repo, ["task", "comment", t.id, "--body-file", "-"], "Second\n", env).status).toBe(
      0,
    );
    expect(readFile(repo, t.path, "comments.md")).toMatch(
      /^# Comments\n\n## \d{4}-\d\d-\d\d \d\d:\d\d [+-]\d\d:\d\d, scout\n\nFirst\n\n## [^\n]*, scout\n\nSecond\n$/,
    );
    expect(flume(repo, ["task", "comment", t.id]).status).toBe(2);
    flume(repo, ["serve", "stop"]);
  });

  it("s-e7f4 close as dropped", async () => {
    const repo = await project();
    const t = mk(repo, "A");
    const u = mk(repo, "B");
    expect(flume(repo, ["task", "close", t.id, "--dropped", "Duplicate of abcd"]).status).toBe(0);
    const [stem] = ls(repo, "resolved");
    const dir = join(repo, "flume/archive/tasks", stem as string);
    expect(readFileSync(join(dir, "task.yaml"), "utf8")).toContain("resolution: dropped");
    expect(readFileSync(join(dir, "comments.md"), "utf8")).toContain("Duplicate of abcd");
    expect(flume(repo, ["task", "close", u.id, "--dropped", ""]).status).toBe(2);
    expect(flume(repo, ["task", "close", u.id, "--dropped"]).status).toBe(2);
    expect(ls(repo, "open")).toHaveLength(1);
    flume(repo, ["serve", "stop"]);
  });

  it("s-74d9 close takes the human's words", async () => {
    const repo = await project();
    const t = mk(repo, "A");
    const both = flume(repo, ["task", "close", t.id, "--dropped", "no", "--consent", "Yes."]);
    expect(both.status).toBe(2);
    expect(ls(repo, "open")).toHaveLength(1);
    expect(read(repo, t.path)).not.toContain("# Comments");
    const help = flume(repo, ["task", "close", "--help"]);
    expect(help.status).toBe(0);
    for (const text of ["--consent <text>", "steps left", "the human's words", "who recorded them"])
      expect(help.stdout.replace(/\s+/g, " ")).toContain(text);
    flume(repo, ["serve", "stop"]);
  });

  it("s-3a09 open children refuse the close of an epic", async () => {
    const repo = await project();
    const epic = mk(repo, "Epic", "-k", "epic");
    const c1 = mk(repo, "Child 1", "--parent", epic.id);
    const c2 = mk(repo, "Child 2", "--parent", epic.id);
    const done = mk(repo, "Child 3", "--parent", epic.id);
    flume(repo, ["task", "close", done.id]);
    const yaml = readFile(repo, epic.path, "task.yaml");
    for (const extra of [[], ["--dropped", "Not needed"]]) {
      const r = flume(repo, ["task", "close", epic.id, ...extra]);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain(c1.id);
      expect(r.stderr).toContain(c2.id);
      expect(r.stderr).not.toContain(done.id);
      expect(r.stderr).toContain("close each one first");
    }
    expect(readFile(repo, epic.path, "task.yaml")).toBe(yaml);
    expect(existsSync(join(repo, epic.path, "comments.md"))).toBe(false);
    flume(repo, ["serve", "stop"]);
  });

  it("s-ca38 an epic with no open child closes", async () => {
    const repo = await project();
    const empty = mk(repo, "Empty", "-k", "epic");
    const epic = mk(repo, "Epic", "-k", "epic");
    const kid = mk(repo, "Kid", "--parent", epic.id);
    flume(repo, ["task", "close", kid.id]);
    expect(flume(repo, ["task", "close", empty.id]).status).toBe(0);
    expect(flume(repo, ["task", "close", epic.id]).status).toBe(0);
    expect(ls(repo, "open")).toEqual([]);
    flume(repo, ["serve", "stop"]);
  });

  it("s-b27b close twice, and reopen", async () => {
    const repo = await project();
    const t = mk(repo, "A");
    expect(flume(repo, ["task", "close", t.id]).status).toBe(0);
    expect(flume(repo, ["task", "close", t.id]).status).toBe(1);
    expect(ls(repo, "open")).toEqual([]);
    expect(ls(repo, "resolved")).toHaveLength(1);
    expect(flume(repo, ["task", "reopen", t.id]).status).toBe(0);
    expect(flume(repo, ["task", "reopen", t.id]).status).toBe(1);
    expect(ls(repo, "open")).toHaveLength(1);
    flume(repo, ["serve", "stop"]);
  });

  it("s-bdbc every command works from a folder inside the workspace", async () => {
    const repo = await project();
    const wt = join(repo, "sub");
    mkdirSync(wt);
    const t = mk(wt, "From the worktree", "--body", "b");
    // files land in the main checkout, not in the worktree
    expect(existsSync(join(repo, t.path))).toBe(true);
    expect(existsSync(join(wt, "flume"))).toBe(false);
    expect(flume(wt, ["task", "list"]).stdout).toContain("From the worktree");
    expect(flume(wt, ["task", "show", t.id]).stdout).toBe(
      `${readFile(repo, t.path, "task.yaml")}\nparts: body\n${FOLLOWS}`,
    );
    expect(flume(wt, ["task", "update", t.id, "title", "Renamed"]).status).toBe(0);
    expect(flume(wt, ["task", "comment", t.id, "--text", "n"]).status).toBe(0);
    expect(flume(wt, ["task", "close", t.id]).status).toBe(0);
    expect(flume(wt, ["task", "reopen", t.id]).status).toBe(0);
    expect(flume(wt, ["task", "list"]).stdout).toContain("Renamed");
    flume(repo, ["serve", "stop"]);
  });

  it("FLUME_URL overrides the recorded address", async () => {
    const repo = await project();
    const url = flume(repo, ["status"]).stdout.match(/running at (\S+)/)?.[1] as string;
    const other = tempRepo();
    const r = spawnSync("node", [bin, "task", "list"], {
      cwd: other,
      encoding: "utf8",
      env: { ...env, FLUME_URL: url },
    });
    expect(r.status).toBe(0);
    flume(repo, ["serve", "stop"]);
  });
});

describe("flume task new with a link to no task", () => {
  const newWithLink = async (flag: string) => {
    const repo = await project();
    const other = flume(repo, ["task", "new", "--area", "misc", "Other", "--json"]);
    const r = flume(
      repo,
      [
        "task",
        "new",
        "--area",
        "misc",
        "Linky",
        flag,
        JSON.parse(other.stdout).id,
        "--body-file",
        "-",
        "--json",
      ],
      "See [[some-other-page]].\n",
    );
    expect(r.stderr).toBe("");
    expect(r.status).toBe(0);
    const body = readFileSync(join(repo, JSON.parse(r.stdout).path, "body.md"), "utf8");
    expect(body).toContain("See [[some-other-page]].");
  };

  it("s-182b a new task with a related task and a link to no task", async () => {
    await newWithLink("--related");
  });

  it("s-b875 a new blocked task with a link to no task", async () => {
    await newWithLink("--blocked-by");
  });
});

describe("flume check as JSON", () => {
  it("s-938a check as JSON with no problems", () => {
    const repo = tempRepo();
    currentForm(repo);
    mkdirSync(join(repo, ".flume"));
    mkdirSync(join(repo, "flume/tasks"), { recursive: true });
    const r = flume(repo, ["check", "--json"]);
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual([]);
    expect(r.stderr).toBe("");
  });

  it("s-2e9d check as JSON with a problem", () => {
    const repo = tempRepo();
    currentForm(repo);
    mkdirSync(join(repo, ".flume"));
    mkdirSync(join(repo, "flume/tasks/web-hello-aaaa"), { recursive: true });
    // The folder name ends in aaaa but the id in its task.yaml is bbbb.
    writeFileSync(
      join(repo, "flume/tasks/web-hello-aaaa/task.yaml"),
      'id: "bbbb"\ntitle: Hello\nkind: feature\narea: web\nslug: hello\ncreated: 2026-11-16\n',
    );
    writeFileSync(join(repo, "flume/tasks/web-hello-aaaa/body.md"), "# Hello\n\nbody\n");
    const r = flume(repo, ["check", "--json"]);
    expect(r.status).toBe(1);
    const problems = JSON.parse(r.stdout) as { path: string; message: string }[];
    expect(problems).toHaveLength(1);
    expect(problems[0]?.path).toContain("hello-aaaa");
    expect(problems[0]?.message).not.toBe("");
  });
});

describe("flume task history", () => {
  it("s-0014 the history as text and as JSON", async () => {
    const repo = await project();
    const scout = { AGENT_NAME: "scout" };
    const r = flume(repo, ["task", "new", "--area", "misc", "Hist"], undefined, scout);
    const id = r.stdout.trim();
    flume(repo, ["task", "claim", id], undefined, scout);
    flume(repo, ["task", "write", id, "design"], "D\n", scout);
    const text = flume(repo, ["task", "history", id]);
    expect(text.stdout).toMatch(/^TIME +BY +ACTION +DETAILS\n/);
    const rows = rowsOf(text.stdout);
    expect(rows).toHaveLength(3);
    expect(rows.map((c) => [c[1], c[2]])).toEqual([
      ["scout", "create"],
      ["scout", "assign"],
      ["scout", "write"],
    ]);
    const j = JSON.parse(flume(repo, ["task", "history", id, "--json"]).stdout);
    expect(j.map((x: { action: string }) => x.action)).toEqual(["create", "assign", "write"]);
    expect(flume(repo, ["task", "history", "zzzz"]).status).toBe(1);
    const url = JSON.parse(readFileSync(join(repo, ".flume/daemon.json"), "utf8")).url;
    const api = await (await fetch(`${url}/api/tasks/${id}/history`)).json();
    expect(api).toEqual(j);
    flume(repo, ["serve", "stop"]);
  });
});

describe("flume task history as a list", () => {
  it("s-c5dd history with no header and empty", async () => {
    const repo = await project();
    const one = mk(repo, "One");
    const none = mk(repo, "None");
    rmSync(join(repo, none.path, "history.jsonl"));
    const full = flume(repo, ["task", "history", one.id]);
    const lines = full.stdout.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^TIME +BY +ACTION +DETAILS$/);
    const bare = flume(repo, ["task", "history", one.id, "--no-header"]);
    expect([bare.status, bare.stdout]).toEqual([0, `${lines[1]}\n`]);
    const empty = flume(repo, ["task", "history", none.id]);
    expect([empty.status, empty.stdout]).toEqual([0, "TIME  BY  ACTION  DETAILS\n"]);
    const nothing = flume(repo, ["task", "history", none.id, "--no-header"]);
    expect([nothing.status, nothing.stdout]).toEqual([0, ""]);
    flume(repo, ["serve", "stop"]);
  });
});

describe("standard input", () => {
  // Opening process.stdin before flume runs makes the pipe on standard input non-blocking.
  const nonBlocking = "data:text/javascript,process.stdin;process.stderr.write('ready\\n')";

  /** Runs flume on a non-blocking pipe, sending the text in two late pieces. */
  const slow = (cwd: string, args: string[], first: string, second: string): Promise<Run> =>
    new Promise((res) => {
      const child = spawn("node", ["--import", nonBlocking, bin, ...args], { cwd, env });
      let stdout = "";
      let stderr = "";
      child.stdout.on("data", (d) => {
        stdout += d;
      });
      child.stdin.on("error", () => {});
      child.stderr.on("data", (d) => {
        stderr += d;
      });
      child.stderr.once("data", () => {
        setTimeout(() => child.stdin.write(first), 300);
        setTimeout(() => child.stdin.end(second), 350);
      });
      child.on("close", (status) => res({ status, stdout, stderr }));
    });

  it("s-c4f9 reads slow text from a non-blocking pipe, many times", async () => {
    const repo = await project();
    const target = flume(repo, ["task", "new", "--area", "misc", "Target"]).stdout.trim();
    const runs = Array.from({ length: 8 }, (_, i) => i);
    const made = await Promise.all(
      runs.map((i) =>
        slow(
          repo,
          ["task", "new", "--area", "misc", `T${i}`, "--body-file", "-"],
          "first ",
          `second ${i}\n`,
        ),
      ),
    );
    const wrote = await Promise.all(
      runs.map((i) => slow(repo, ["task", "write", target, `part${i}`], "first ", `second ${i}\n`)),
    );
    for (const r of [...made, ...wrote]) expect(r.status, r.stderr).toBe(0);
    for (const i of runs) {
      const id = (made[i] as Run).stdout.trim();
      expect(flume(repo, ["task", "show", id, "body"]).stdout).toBe(
        `# T${i}\n\nfirst second ${i}\n`,
      );
      expect(flume(repo, ["task", "show", target, `part${i}`]).stdout).toBe(`first second ${i}\n`);
    }
  }, 60_000);

  it("s-c19d reports unreadable standard input as an error, not a usage error", async () => {
    const repo = await project();
    const id = flume(repo, ["task", "new", "--area", "misc", "Target"]).stdout.trim();
    const head = git(repo, "rev-parse", "HEAD");
    const folder = openSync(repo, "r");
    for (const args of [
      ["task", "new", "--area", "misc", "T", "--body-file", "-"],
      ["task", "write", id, "log"],
      ["task", "comment", id, "--body-file", "-"],
      ["agent", "handover", "write", "--name", "alpha"],
    ]) {
      const r = spawnSync("node", [bin, ...args], {
        cwd: repo,
        env,
        encoding: "utf8",
        stdio: [folder, "pipe", "pipe"],
      });
      expect(r.status, r.stderr).toBe(1);
      expect(r.stderr).toContain("cannot read standard input");
      expect(r.stderr).not.toContain("Usage:");
    }
    closeSync(folder);
    expect(git(repo, "rev-parse", "HEAD")).toBe(head);
  });
});
