// Tracked migrations (fl-n7wu). Spec: design/specs/migrations.md. Each test repo sets its own git
// identity, and flume runs with no GIT_* identity in its environment.
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { packageVersion } from "../src/cli/version.ts";
import { checkProject, listTaskFiles } from "../src/core/index.ts";
import { startDaemon } from "../src/daemon/index.ts";
import { compareVersions, pendingMigrations, startText } from "../src/migrations/format.ts";
import { MIGRATIONS, type MigrationSet } from "../src/migrations/index.ts";
import { migrate } from "../src/migrations/run.ts";
import type { Changes, Migration } from "../src/migrations/types.ts";
import { bin, git, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveLines } from "./serve-ready.ts";

const { top, env } = sandbox("flume-migrations-");
for (const k of Object.keys(env)) if (/^GIT_(AUTHOR|COMMITTER)_/.test(k)) delete env[k];
env.CLAUDECODE = "";
const children: ChildProcess[] = [];
afterAll(() => {
  for (const c of children) c.kill("SIGKILL");
  rmSync(top, { recursive: true, force: true });
});

const RECORD = "flume/migrations.yaml";
const task = (id: string, extra = "") =>
  `id: ${id}\ntitle: T ${id}\nkind: chore\ncreated: 2026-11-20\n${extra}`;
const folder = (path: string, id: string, extra = "") => ({
  [`${path}/task.yaml`]: task(id, extra),
  [`${path}/body.md`]: `# T ${id}\n\nText of ${id}\n`,
});
const LONG = `${"a long line of words ".repeat(8)}end`;

/** A tasks repo in the form of 0.26.0. */
const OLD: Record<string, string> = {
  "flume.yaml": "dir: flume\n",
  ...folder(
    "flume/tasks/first-aaaa",
    "aaaa",
    `# why it waits\nassignee: scout # since Monday\nagent: scout\nextra: ${LONG}\nrelated:\n  - bbbb\n`,
  ),
  ...folder("flume/tasks/owned-cccc", "cccc", "assignee:   rook\nowner:   rook\n"),
  ...folder("flume/tasks/lent-dddd", "dddd", "assignee:   human\nasked_for: decision\n"),
  ...folder("flume/tasks/free-eeee", "eeee"),
  "flume/tasks/first-aaaa/comments.md": "# Comments\n\n## 2026-11-20, scout\n\nSee [[done-bbbb]]\n",
  ...folder(
    "flume/archive/tasks/done-bbbb",
    "bbbb",
    "assignee: scout\nresolution: done\nresolved: 2026-11-21T10:00:00Z\n",
  ),
};

let count = 0;
/** A repository that is its own workspace (flume init has not run), holding `files`. */
function old(files: Record<string, string> = OLD): string {
  const d = join(top, `r${++count}`);
  repo(d, files);
  write(d, { ".flume/.gitignore": "*\n" });
  return d;
}
/** One in the current form. */
const current = (files: Record<string, string> = {}) => {
  const { "flume/tasks/first-aaaa/task.yaml": _a, ...rest } = OLD;
  return old({
    ...rest,
    ...folder("flume/tasks/first-aaaa", "aaaa", "assignee: scout\nowner: scout\n"),
    "flume/archive/tasks/done-bbbb/task.yaml": `${OLD["flume/archive/tasks/done-bbbb/task.yaml"]}owner: scout\n`,
    [RECORD]: startText(),
    ...files,
  });
};

const flume = (cwd: string, ...args: string[]) => run(env, cwd, args);
const head = (d: string) => git(d, "rev-parse", "HEAD");
const commits = (d: string) => Number(git(d, "rev-list", "--count", "HEAD"));
const status = (d: string) => git(d, "status", "--porcelain", "--untracked-files=all");
const changedIn = (d: string) =>
  git(d, "show", "--format=", "--name-only", "--no-renames", "HEAD").split("\n").sort();
const commitAll = (d: string) => {
  git(d, "add", "-A");
  git(d, "commit", "-qm", "change");
};

/** Give the repository a pre-commit hook; returns its path. */
function refusing(d: string, script: string): string {
  write(d, { ".git/hooks/pre-commit": script });
  chmodSync(join(d, ".git/hooks/pre-commit"), 0o755);
  return join(d, ".git/hooks/pre-commit");
}

/** Every file in `d` outside .git, by path: its content, or where its link points. */
function files(d: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of readdirSync(d, { recursive: true, encoding: "utf8" }).sort()) {
    if (p === ".git" || p.startsWith(".git/")) continue;
    const s = lstatSync(join(d, p));
    if (s.isSymbolicLink()) out[p] = `-> ${readlinkSync(join(d, p))}`;
    else if (s.isFile()) out[p] = readFileSync(join(d, p), "latin1");
  }
  return out;
}

/** flume serve that must not start. */
const refused = (d: string, environment = env) => {
  const r = spawnSync("node", [bin, "serve"], {
    cwd: d,
    encoding: "utf8",
    env: environment,
    timeout: 15_000,
  });
  expect(r.stdout).toBe("");
  expect(r.status).toBe(1);
  return r.stderr;
};

/** Run flume serve until it listens, then stop it; what it printed. */
async function served(d: string): Promise<{ lines: string[]; stderr: string }> {
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  children.push(child);
  let stderr = "";
  child.stderr.on("data", (b) => {
    stderr += b;
  });
  const lines = await serveLines(child);
  const gone = new Promise((r) => child.once("exit", r));
  child.kill("SIGTERM");
  await gone;
  return { lines, stderr };
}

describe("flume serve migrates", () => {
  // s-e3f7 the first migration begins the record
  it("s-47a0 serve migrates once, in one commit, and begins the record", async () => {
    const d = old();
    write(d, { "src/code.ts": "x\n" });
    git(d, "add", "src/code.ts");
    const n = commits(d);
    const first = await served(d);
    expect(first.stderr).toMatch(/task-owner.*0\.26\.0.*0\.28\.0/);
    expect(first.lines[0]).toBe(flume(d, "--version").stdout.trim());
    expect(commits(d)).toBe(n + 1);
    expect(changedIn(d)).toEqual([
      "flume/archive/tasks/done-bbbb/task.yaml",
      RECORD,
      "flume/tasks/first-aaaa/task.yaml",
    ]);
    expect(status(d)).toBe("A  src/code.ts");
    const record = parse(readFileSync(join(d, RECORD), "utf8"));
    expect(record).toMatchObject([
      { name: "start", to: "0.26.0", flume: packageVersion() },
      { name: "task-owner", from: "0.26.0", to: "0.28.0", flume: packageVersion() },
    ]);
    expect(record[0].from).toBeUndefined();
    for (const e of record) expect(e.at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    const second = await served(d);
    expect(second.lines[0]).toBe(first.lines[0]);
    expect(second.stderr).toBe("");
    expect(commits(d)).toBe(n + 1);
  });

  it("s-8680 owners are written and nothing else changes", async () => {
    const d = old();
    const before = files(d);
    const ids = listTaskFiles(d).map((e) => e.nameId);
    await served(d);
    const after = files(d);
    const changed = Object.keys(after).filter((p) => after[p] !== before[p]);
    const held = ["flume/archive/tasks/done-bbbb/task.yaml", "flume/tasks/first-aaaa/task.yaml"];
    expect(changed.filter((p) => !p.startsWith(".flume/"))).toEqual([held[0], RECORD, held[1]]);
    for (const p of held)
      expect(parse(after[p] as string)).toEqual({ ...parse(before[p] as string), owner: "scout" });
    expect(after[held[1] as string]).toContain("# why it waits\n");
    expect(after[held[1] as string]).toContain("# since Monday\n");
    expect(listTaskFiles(d).map((e) => e.nameId)).toEqual(ids);
    expect(flume(d, "check")).toEqual({ status: 0, stdout: "", stderr: "" });
  });

  it("keeps an assignee that is quoted quoted, and counts an empty field as none", () => {
    const d = old({
      ...folder("flume/tasks/a-aaaa", "aaaa", 'assignee: "123"\nowner:\n'),
      ...folder("flume/tasks/b-bbbb", "bbbb", "assignee:\n"),
    });
    migrate(d, () => {});
    expect(readFileSync(join(d, "flume/tasks/a-aaaa/task.yaml"), "utf8")).toContain('owner: "123"');
    expect(changedIn(d)).toEqual([RECORD, "flume/tasks/a-aaaa/task.yaml"]);
  });

  it("migrates with dir . and with the tasks repo in a folder of a larger repo", () => {
    const all = Object.entries(OLD).map(([p, t]) => [p.replace(/^flume\//, ""), t] as const);
    const d = old({ ...Object.fromEntries(all), "flume.yaml": "dir: .\n" });
    migrate(d, () => {});
    expect(status(d)).toBe("");
    expect(changedIn(d)).toContain("migrations.yaml");
    const big = join(top, "big");
    repo(big, Object.fromEntries(Object.entries(OLD).map(([p, t]) => [`sub/${p}`, t])));
    write(big, { "other.txt": "not flume's\n" });
    migrate(join(big, "sub"), () => {});
    expect(status(big)).toBe("?? other.txt");
    write(big, { "sub/flume/new.md": "x\n" });
    expect(() => migrate(join(big, "sub"), () => {}, SET)).toThrow(/\n {2}flume\/new\.md$/);
  });

  it("s-91e1 files it cannot read are all named, and nothing changes", () => {
    const bad = old({
      ...OLD,
      "flume/tasks/first-aaaa/task.yaml": "id: [\n",
      "flume/archive/tasks/done-bbbb/task.yaml": "just text\n",
    });
    const layout = old({
      ...folder("flume/tasks/open/x-aaaa", "aaaa"),
      ...folder("flume/tasks/resolved/y-bbbb", "bbbb"),
    });
    for (const [d, names] of [
      [bad, ["flume/tasks/first-aaaa/task.yaml", "flume/archive/tasks/done-bbbb/task.yaml"]],
      [layout, ["flume/tasks/open/x-aaaa", "flume/tasks/resolved/y-bbbb"]],
    ] as const) {
      const before = [head(d), files(d)];
      const err = refused(d);
      for (const n of names) expect(err).toContain(n);
      expect([head(d), files(d)]).toEqual(before);
    }
  });
});

describe("a migration does not start when git could not undo it", () => {
  const T = "flume/tasks/first-aaaa/task.yaml";
  const states: [string, (d: string) => void, RegExp][] = [
    ["a changed file", (d) => appendFileSync(join(d, T), "x: y\n"), /first-aaaa/],
    [
      "an untracked file git is told to hide",
      (d) => {
        git(d, "config", "status.showUntrackedFiles", "no");
        write(d, { "flume/tasks/first-aaaa/new file.md": "x" });
      },
      /new file\.md/,
    ],
    [
      "assume-unchanged",
      (d) => {
        git(d, "update-index", "--assume-unchanged", T);
        appendFileSync(join(d, T), "x: y\n");
      },
      /assume-unchanged[\s\S]*first-aaaa/,
    ],
    [
      "skip-worktree",
      (d) => git(d, "update-index", "--skip-worktree", T),
      /skip-worktree[\s\S]*first-aaaa/,
    ],
    [
      "a merge in progress",
      (d) => {
        git(d, "checkout", "-qb", "other");
        write(d, { "other.txt": "x" });
        commitAll(d);
        git(d, "checkout", "-q", "main");
        git(d, "merge", "--no-ff", "--no-commit", "other");
      },
      /merge is in progress/,
    ],
    [
      "a rebase in progress",
      (d) => {
        write(d, { "a.txt": "a" });
        commitAll(d);
        spawnSync("git", ["rebase", "--exec", "false", "HEAD~1"], { cwd: d });
        expect(status(d)).toBe("");
      },
      /rebase is in progress/,
    ],
    ["a detached HEAD", (d) => git(d, "checkout", "-q", "--detach"), /detached/],
    [
      "no identity",
      (d) => {
        for (const k of ["name", "email"]) git(d, "config", "--unset", `user.${k}`);
        git(d, "config", "user.useConfigOnly", "true");
      },
      /name and email/,
    ],
    [
      "an ignored record",
      (d) => {
        write(d, { ".gitignore": "migrations.yaml\n" });
        commitAll(d);
      },
      /ignores[\s\S]*flume\/migrations\.yaml/,
    ],
  ];
  it.each(states)("s-07af %s", (_name, make, says) => {
    const d = old();
    make(d);
    const before = [head(d), status(d), files(d)];
    expect(refused(d)).toMatch(says);
    expect([head(d), status(d), files(d)]).toEqual(before);
  });

  it("s-5cd0 a .DS_Store file is no reason", async () => {
    const d = old();
    write(d, { "flume/tasks/.DS_Store": "x" });
    await served(d);
    expect(status(d)).toBe("?? flume/tasks/.DS_Store");
    expect(flume(d, "check").status).toBe(0);
  });
});

describe("a migration that fails", () => {
  /** The printed command, run as the human would. */
  const restore = (said: string, d: string) => {
    const line = said.split("\n").find((l) => l.trim().startsWith("git -C")) as string;
    expect(line).toContain("stash push --include-untracked");
    execFileSync("sh", ["-c", line], { cwd: top, stdio: "pipe" });
    expect(status(d)).toBe("");
    return line;
  };

  it("s-fb69 the commit fails, and one command puts the files back", async () => {
    const d = old();
    const hook = refusing(d, "#!/bin/sh\necho the hook says no >&2\nexit 1\n");
    const before = [head(d), files(d)];
    const first = refused(d);
    expect(first).toContain("the hook says no");
    expect(first).toContain("Do not commit");
    expect(first).toContain("git stash show --include-untracked --stat");
    expect(first).toContain(join(d, ".git/index.lock"));
    expect(existsSync(join(d, RECORD))).toBe(true);
    const half = files(d);
    const second = refused(d);
    expect(second).toContain("interrupted");
    expect(files(d)).toEqual(half);
    expect(restore(second, d)).toBe(first.split("\n").find((l) => l.includes("git -C")));
    expect([head(d), files(d)]).toEqual(before);
    rmSync(hook);
    await served(d);
    expect(flume(d, "check").status).toBe(0);
  });

  it("killed between applying and committing", () => {
    const d = old();
    // The hook's parent is git, and git's parent is flume serve.
    const hook = refusing(
      d,
      '#!/bin/sh\nkill -9 "$(ps -o ppid= -p "$PPID" | tr -d " ")"\nexit 1\n',
    );
    const before = [head(d), files(d)];
    const r = spawnSync("node", [bin, "serve"], { cwd: d, env, encoding: "utf8" });
    expect(r.signal).toBe("SIGKILL");
    rmSync(hook);
    const check = flume(d, "check");
    expect([check.status, check.stdout]).toEqual([1, ""]);
    expect(check.stderr).toContain("interrupted");
    restore(refused(d), d);
    expect([head(d), files(d)]).toEqual(before);
  });

  it("goes on when git reports an error after it made the commit", () => {
    const d = old();
    const n = commits(d);
    // A real git that then fails, only for commit.
    const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
    const fake = join(top, "fakebin");
    write(fake, {
      git: `#!/bin/sh\n${real} "$@" || exit $?\ncase " $* " in *" commit "*) echo late >&2; exit 1;; esac\n`,
    });
    chmodSync(join(fake, "git"), 0o755);
    const path = process.env.PATH;
    process.env.PATH = `${fake}:${path}`;
    try {
      migrate(d, () => {});
    } finally {
      process.env.PATH = path;
    }
    expect(commits(d)).toBe(n + 1);
    expect(status(d)).toBe("");
  });
});

// Test-only migrations through the same runner: folder moves, which no shipped migration has yet.
const mig = (compute: Migration["compute"], name = "moves"): Migration => ({
  name,
  from: MIGRATIONS.migrations.at(-1)?.to as string,
  to: "90.0.0",
  compute,
});
const setOf = (...more: Migration[]): MigrationSet => ({
  migrations: [...MIGRATIONS.migrations, ...more],
});
const changing = (c: Changes) => setOf(mig(() => c));
const SET = changing({});
const quiet = () => {};

describe("the runner moves folders", () => {
  const A = "flume/tasks/first-aaaa";
  const B = "flume/projects/p/tasks/best-aaaa";

  it("moves, then writes and deletes by the new paths, in one commit of exactly those paths", () => {
    const odd = ["with space.md", "caf\u00e9.md", "new\nline.md", "[a-z]*.md", ":(glob)x.md"];
    const extra = Object.fromEntries(odd.map((n) => [`${A}/sub/${n}`, `odd ${n}`]));
    const d = current({ ...extra, [`${A}/gone.md`]: "g" });
    write(d, { [`${A}/.DS_Store`]: "x", [`${A}/sub/.DS_Store`]: "x", "outside.txt": "x" });
    const before = files(d);
    const set = changing({
      moves: [{ from: A, to: B }],
      writes: [
        { path: `${B}/body.md`, text: "new body\n" },
        { path: "flume/new/file.md", text: "new\n" },
        { path: "flume.yaml", text: "dir: flume\nprojects:\n  p: {}\n" },
      ],
      deletes: [`${B}/gone.md`, "flume/tasks/free-eeee/body.md"],
    });
    const said: string[] = [];
    migrate(d, (l) => said.push(l), set);
    expect(said).toHaveLength(1);
    expect(status(d)).toBe("?? outside.txt");
    expect(existsSync(join(d, A))).toBe(false);
    const after = files(d);
    for (const n of odd) expect(after[`${B}/sub/${n}`]).toBe(before[`${A}/sub/${n}`]);
    expect(after[`${B}/task.yaml`]).toBe(before[`${A}/task.yaml`]);
    expect(after[`${B}/body.md`]).toBe("new body\n");
    for (const p of [`${B}/gone.md`, "flume/tasks/free-eeee/body.md", `${B}/.DS_Store`])
      expect(after[p]).toBeUndefined();
    migrate(d, (l) => said.push(l), set);
    expect(said).toHaveLength(1);
    // Undo, as the help says, while it is the latest commit.
    rmSync(join(d, "outside.txt"));
    git(d, "revert", "--no-edit", "HEAD");
    const {
      "outside.txt": _o,
      [`${A}/.DS_Store`]: _d,
      [`${A}/sub/.DS_Store`]: _e,
      ...rest
    } = before;
    expect(files(d)).toEqual(rest);
  });

  it("moves a folder that git holds nothing of", () => {
    const d = current();
    mkdirSync(join(d, "flume/tasks/empty-ffff/sub"), { recursive: true });
    write(d, { "flume/tasks/empty-ffff/.DS_Store": "x" });
    migrate(d, quiet, changing({ moves: [{ from: "flume/tasks/empty-ffff", to: "flume/e" }] }));
    expect(changedIn(d)).toEqual([RECORD]);
    expect(existsSync(join(d, "flume/e/sub"))).toBe(true);
  });

  it("runs several migrations in order, each on the files the one before left", () => {
    const d = old();
    const set = setOf(
      mig(() => ({ moves: [{ from: A, to: "flume/tasks/second-aaaa" }] }), "one"),
      {
        ...mig((at) => {
          expect(readFileSync(join(at, "flume/tasks/second-aaaa/task.yaml"), "utf8")).toMatch(
            /^owner: scout$/m,
          );
          return { moves: [{ from: "flume/tasks/second-aaaa", to: "flume/tasks/third-aaaa" }] };
        }, "two"),
        from: "90.0.0",
        to: "91.0.0",
      },
    );
    const n = commits(d);
    migrate(d, quiet, set);
    expect(commits(d)).toBe(n + 3);
    expect(parse(readFileSync(join(d, RECORD), "utf8")).map((e: Migration) => e.name)).toEqual([
      ...["start", "task-owner", "one", "two"],
    ]);
    expect(checkProject(d)).toEqual([]);
  });

  it("moves very many folders", () => {
    const n = 4000;
    const many = Object.fromEntries(
      Array.from({ length: n }, (_, i) => [
        `flume/tasks/${"long-name-".repeat(8)}${i}/f.md`,
        `${i}`,
      ]),
    );
    const d = current(many);
    const moves = Object.keys(many).map((p) => {
      const from = p.slice(0, -"/f.md".length);
      return { from, to: from.replace("flume/tasks", "flume/projects/p/tasks") };
    });
    migrate(d, quiet, changing({ moves }));
    expect(status(d)).toBe("");
    expect(readdirSync(join(d, "flume/projects/p/tasks"))).toHaveLength(n);
  }, 120_000);

  it("refuses ignored files, ignored new paths, links and submodules, changing nothing", () => {
    const move = { moves: [{ from: A, to: B }] };
    const cases: [(d: string) => void, Changes, RegExp][] = [
      // An ignored file in the folder.
      [(d) => write(d, { ".git/info/exclude": "*.log\n", [`${A}/my.log`]: "x" }), move, /my\.log/],
      // A tracked file whose new path is ignored: git would drop it without a word.
      [
        (d) => {
          write(d, { [`${A}/a.log`]: "x" });
          commitAll(d);
          write(d, { ".git/info/exclude": "*.log\n" });
        },
        move,
        /new path[\s\S]*best-aaaa\/a\.log/,
      ],
      // A file to be written over that git ignores.
      [
        (d) => write(d, { ".git/info/exclude": "x.md\n", "flume/x.md": "mine" }),
        { writes: [{ path: "flume/x.md", text: "y" }] },
        /x\.md/,
      ],
      // A link in the moved folder.
      [
        (d) => {
          symlinkSync("../../../flume.yaml", join(d, A, "link"));
          commitAll(d);
        },
        move,
        /symbolic links[\s\S]*first-aaaa\/link/,
      ],
      // The folder above the target is a link.
      [
        (d) => {
          mkdirSync(join(d, "elsewhere"));
          symlinkSync("../elsewhere", join(d, "flume/projects"));
          commitAll(d);
        },
        move,
        /symbolic links[\s\S]*flume\/projects/,
      ],
      // A submodule in the moved folder.
      [
        (d) => {
          repo(join(d, A, "mod"), {});
          spawnSync("git", ["add", `${A}/mod`], { cwd: d });
          git(d, "commit", "-qm", "mod");
        },
        move,
        /submodules[\s\S]*first-aaaa\/mod/,
      ],
    ];
    for (const [make, change, says] of cases) {
      const d = current();
      make(d);
      const before = [head(d), status(d), files(d)];
      expect(() => migrate(d, quiet, changing(change))).toThrow(says);
      expect([head(d), status(d), files(d)]).toEqual(before);
    }
  });

  it("refuses a wrong list of changes, changing nothing", () => {
    const F = "flume/tasks/free-eeee";
    const lists: Changes[] = [
      { moves: [{ from: "flume/none", to: B }] },
      { moves: [{ from: `${A}/body.md`, to: B }] },
      { moves: [{ from: A, to: F }] },
      { moves: [{ from: A, to: `${A}/in` }] },
      { moves: [{ from: A, to: "outside" }] },
      { moves: [{ from: A, to: "flume/../x" }] },
      { moves: [{ from: A, to: B }, { from: F, to: B }] }, // biome-ignore format: one case a line
      {
        moves: [
          { from: A, to: B },
          { from: F, to: `${B}/in` },
        ],
      },
      {
        moves: [
          { from: A, to: B },
          { from: A, to: "flume/c" },
        ],
      },
      { moves: [{ from: A, to: `${F}/body.md/x` }] },
      { moves: [{ from: A, to: B }], writes: [{ path: `${A}/body.md`, text: "" }] },
      { writes: [{ path: "src/x", text: "" }] },
      { writes: [{ path: RECORD, text: "" }] },
      { writes: [{ path: "flume.yaml", text: "dir: other\n" }] },
      { writes: [{ path: A, text: "" }] },
      { writes: [{ path: "flume/x", text: "" }], deletes: ["flume/x"] },
      {
        writes: [
          { path: "flume/x", text: "" },
          { path: "flume/x/y", text: "" },
        ],
      },
      { deletes: ["flume/none"] },
      { deletes: ["flume.yaml"] },
    ];
    const d = current();
    const before = [head(d), files(d)];
    for (const c of lists)
      expect(() => migrate(d, quiet, changing(c)), JSON.stringify(c)).toThrow(/list of changes/);
    expect([head(d), files(d)]).toEqual(before);
  });

  it("an error while applying leaves the files for the printed command", () => {
    const d = current();
    const before = [head(d), files(d)];
    chmodSync(join(d, "flume/tasks"), 0o555); // the move fails; the record is written by then
    let said = "";
    try {
      migrate(d, quiet, changing({ moves: [{ from: A, to: B }] }));
    } catch (e) {
      said = (e as Error).message;
    }
    chmodSync(join(d, "flume/tasks"), 0o755);
    expect(said).toContain("failed and is not committed");
    expect(existsSync(join(d, RECORD))).toBe(true);
    const line = said.split("\n").find((l) => l.includes("git -C")) as string;
    execFileSync("sh", ["-c", line], { stdio: "pipe" });
    expect([head(d), files(d)]).toEqual(before);
  });
});

describe("the record", () => {
  const start = "- {name: start, to: 0.26.0, at: x, flume: x}\n";
  const entry = (name: string, to: string) =>
    `${start}- {name: ${name}, from: 0.26.0, to: ${to}, at: x, flume: x}\n`;

  it("s-38a7 a damaged record is refused", () => {
    const d = current();
    for (const text of [
      "- {name: [\n",
      "- {name: task-owner, from: 0.26.0, to: 0.28.0}\n",
      `${entry("task-owner", "0.28.0")}- {name: later, from: 0.28.0, to: 0.27.0}\n`,
      entry("task-owner", "0.27.0"),
      entry("mystery", "0.28.0"),
      "",
      "- {name: start, to: 0.26}\n",
    ]) {
      writeFileSync(join(d, RECORD), text);
      commitAll(d);
      const before = [head(d), files(d)];
      expect(refused(d)).toContain(`${RECORD} is damaged`);
      const r = flume(d, "check");
      expect([r.status, r.stdout]).toEqual([1, ""]);
      expect(r.stderr).toContain(`${RECORD} is damaged`);
      expect([head(d), files(d)]).toEqual(before);
    }
  });

  it("s-120c a merge conflict in the record", () => {
    const d = old();
    git(d, "checkout", "-qb", "other");
    write(d, { [RECORD]: entry("task-owner", "0.28.0") });
    commitAll(d);
    git(d, "checkout", "-q", "main");
    write(d, { [RECORD]: entry("task-owner", "0.28.0").replaceAll("x", "y") });
    commitAll(d);
    const m = spawnSync("git", ["merge", "--no-ff", "other"], { cwd: d, encoding: "utf8" });
    expect([m.status, m.stderr]).toEqual([1, ""]);
    const r = flume(d, "check");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(`${RECORD} has a merge conflict`);
    expect(refused(d)).toContain("merge conflict");
  });

  it("says which flume can migrate a form older than the oldest migration", () => {
    const d = old();
    const set: MigrationSet = {
      migrations: [{ ...mig(() => ({})), from: "0.28.0" }],
      lastWithOlder: { version: "0.35.2", commit: "abc1234" },
    };
    expect(() => pendingMigrations(d, set)).toThrow(/0\.35\.2 \(commit abc1234\)/);
    // A record of migrations that were deleted since is fine.
    write(d, { [RECORD]: entry("task-owner", "0.28.0") });
    expect(pendingMigrations(d, set)).toHaveLength(1);
  });
});

describe("the migrations flume has", () => {
  const { migrations } = MIGRATIONS;
  const dir = new URL("../src/migrations/", import.meta.url);
  const shipped = readdirSync(dir).filter((f) => /^\d/.test(f));

  it("compare versions as numbers", () => {
    expect(compareVersions("0.9.0", "0.10.0")).toBeLessThan(0);
    expect(compareVersions("1.0.0", "0.99.9")).toBeGreaterThan(0);
    expect(compareVersions("0.28.0", "0.28.0")).toBe(0);
  });

  it("touch, rise, and are no newer than this flume", () => {
    expect(new Set(migrations.map((m) => m.name)).size).toBe(migrations.length);
    for (const [i, m] of migrations.entries()) {
      expect(m.name).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(m.name).not.toBe("start");
      expect(compareVersions(m.from, m.to)).toBeLessThan(0);
      if (i > 0) expect(m.from).toBe(migrations[i - 1]?.to);
      expect(compareVersions(m.to, packageVersion())).toBeLessThanOrEqual(0);
    }
    expect(shipped.sort()).toEqual(migrations.map((m) => `${m.to}-${m.name}.ts`).sort());
  });

  it("import only Node, yaml and the types file", () => {
    for (const f of shipped) {
      const text = readFileSync(new URL(f, dir), "utf8");
      const from = [...text.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map(
        (m) => m[1],
      );
      expect(from.length).toBeGreaterThan(0);
      for (const x of from) expect(x).toMatch(/^(node:.*|yaml|\.\/types\.ts)$/);
    }
  });
});

describe("flume init and clone", () => {
  it("s-3c0a init on a new repository starts the record", () => {
    const d = join(top, "new");
    repo(d, { "README.md": "x\n", "flume/code.py": "x\n" });
    const n = commits(d);
    expect(flume(d, "init").status).toBe(0);
    expect(commits(d)).toBe(n + 1);
    expect(changedIn(d)).toEqual([RECORD, "flume.yaml"].sort());
    expect(parse(readFileSync(join(d, RECORD), "utf8"))).toMatchObject([
      { name: "start", to: MIGRATIONS.migrations.at(-1)?.to },
    ]);
    expect(flume(d, "check")).toEqual({ status: 0, stdout: "", stderr: "" });
    expect(flume(d, "init").status).toBe(0);
    expect(commits(d)).toBe(n + 1);
  });

  it("s-2a62 init on an existing repository writes no record", () => {
    const d = join(top, "existing");
    const { "flume.yaml": _y, ...rest } = OLD;
    repo(d, rest);
    const before = files(d);
    const r = flume(d, "init", "--workflow", "light");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("flume serve");
    expect(files(d)).toEqual(before);
    expect(flume(d, "init").status).toBe(0);
    expect(existsSync(join(d, RECORD))).toBe(false);
    expect(files(d)).toMatchObject(before);
  });

  it("s-4c0f init with no git identity sets up nothing", () => {
    const d = join(top, "nobody");
    repo(d, {});
    for (const k of ["name", "email"]) git(d, "config", "--unset", `user.${k}`);
    git(d, "config", "user.useConfigOnly", "true");
    const r = flume(d, "init");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("no email was given");
    expect(readdirSync(d).sort()).toEqual([".git", ".keep"]);
  });

  it("init whose commit fails can be run again", () => {
    const d = join(top, "hooked");
    repo(d, {});
    const hook = refusing(d, "#!/bin/sh\nexit 1\n");
    expect(flume(d, "init", "--dir", "work").status).toBe(1);
    rmSync(hook);
    expect(flume(d, "init", "--dir", "work").status).toBe(0);
    expect(status(d)).toBe("");
    expect(flume(d, "check").status).toBe(0);
  });

  it("s-7dc3 clone of a repository in an older form", () => {
    const src = join(top, "src-flume");
    const backend = join(top, "backend");
    repo(backend, {});
    repo(src, { ...OLD, "flume.yaml": `dir: flume\nprojects:\n  backend:\n    url: ${backend}\n` });
    const ws = join(top, "cloned");
    const r = flume(top, "clone", src, ws);
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/run flume serve .*then flume project clone/);
    expect(readdirSync(ws).sort()).toEqual([".flume", basename(src)]);
  });
});

describe("every command asks for the current form", () => {
  it("s-8f2a an older form", () => {
    const d = old();
    const before = [head(d), files(d)];
    for (const args of [
      ["check"],
      ["project", "list"],
      ["project", "add", "thing"],
      ["pack", "list"],
      ["workflow"],
      ["workflow", "install", "light"],
      ["roadmap", "check"],
      ["prime", "--layers"],
      ["agent", "--name", "scout"],
    ]) {
      const r = flume(d, ...args);
      expect([args, r.status]).toEqual([args, 1]);
      expect(r.stderr, args.join(" ")).toContain("restart flume serve");
    }
    expect([head(d), files(d)]).toEqual(before);
  });

  it("s-9dc2 a newer form", () => {
    const d = current({ [RECORD]: `${startText()}- {name: far, from: 0.28.0, to: 99.0.0}\n` });
    expect(refused(d)).toContain("update flume");
    const r = flume(d, "check");
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain("update flume");
  });

  it("s-c817 the record is uncommitted", () => {
    const d = current();
    expect(flume(d, "check").status).toBe(0);
    appendFileSync(join(d, RECORD), "# x\n");
    const r = flume(d, "check");
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/a migration is running or was interrupted/);
  });

  it("s-5cdc commands that work in every form", () => {
    const d = old();
    for (const args of [
      ["status"],
      ["serve", "stop"],
      ["statusline"],
      ["doctor"],
      ["doctor", "--last"],
      ["help", "workspace"],
    ]) {
      const r = run(env, d, args, "{}");
      expect(r.stderr, args.join(" ")).not.toMatch(/form|migrat/);
    }
  });

  it("s-2155 a branch switch under a running daemon", async () => {
    const d = old();
    git(d, "branch", "old");
    migrate(d, quiet);
    const daemon = await startDaemon({ root: d });
    const ask = async (method: string, path: string, body?: unknown) => {
      const r = await fetch(`${daemon.url}${path}`, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return [r.status, (await r.json()) as { error?: string }] as const;
    };
    try {
      const n = git(d, "rev-list", "--count", "--all");
      git(d, "checkout", "-q", "old");
      const [s, b] = await ask("GET", "/api/tasks");
      expect(s).toBe(409);
      expect(b.error).toContain("restart flume serve");
      expect((await ask("POST", "/api/tasks", { title: "T" }))[0]).toBe(409);
      expect((await ask("GET", "/api/status"))[0]).toBe(200);
      git(d, "checkout", "-q", "main");
      expect((await ask("GET", "/api/tasks"))[0]).toBe(200);
      expect(status(d)).toBe("");
      expect(git(d, "rev-list", "--count", "--all")).toBe(n);
    } finally {
      await daemon.close();
    }
  });
});
