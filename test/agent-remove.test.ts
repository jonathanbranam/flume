import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const dirs: string[] = [];
const pids: number[] = [];
const temp = (p: string) => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), p)));
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const home = temp("flume-rm-home-");
const env: NodeJS.ProcessEnv = {
  ...process.env,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const flume = (cwd: string, args: string[], input = "") =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env, input });
const entryPath = (n: string) => join(home, ".flume", "agents", `${n}.yaml`);
const notePath = (repo: string, n: string) => join(repo, "flume", "agents", n, "handover.md");

/** The workspace folder that project() made last; the entries below are launched in it. */
let workspace = "";

/** A repo with a real `flume serve`. */
async function project(): Promise<string> {
  rmSync(join(home, ".flume"), { recursive: true, force: true });
  const repo = temp("flume-rm-");
  workspace = repo;
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "README.md"), "x\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "init");
  flume(repo, ["init"]);
  const child = spawn("node", [bin, "serve"], { cwd: repo, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
  return repo;
}

/** Make an entry; `live` gives it a launcher that is a running process. */
function entry(name: string, o: { live?: boolean; seen?: string } = {}) {
  const e: Record<string, string> = {
    name,
    project: "",
    role: "",
    pane: "",
    folder: workspace,
    created: "2026-01-01T00:00:00.000Z",
    last_launch: "2026-01-01T00:00:00.000Z",
  };
  if (o.seen) e.last_seen = o.seen;
  if (o.live) {
    const c = spawn("sleep", ["60"]);
    const pid = c.pid as number;
    pids.push(pid);
    e.launcher_pid = String(pid);
    e.launcher_start = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], {
      encoding: "utf8",
      env: { ...process.env, LC_ALL: "C" },
    }).stdout.trim();
  }
  mkdirSync(join(home, ".flume", "agents"), { recursive: true });
  writeFileSync(entryPath(name), stringify(e));
}
const note = (repo: string, n: string) => {
  expect(flume(repo, ["agent", "handover", "write", "--name", n], "hello\n").status).toBe(0);
  expect(existsSync(notePath(repo, n))).toBe(true);
};
const assign = (repo: string, who: string): string => {
  const id = flume(repo, ["task", "new", "--area", "misc", "T"]).stdout.trim();
  expect(flume(repo, ["task", "assign", id, who]).status).toBe(0);
  return id;
};
const left = () =>
  ["old", "busy", "tasked", "alpha", "ghost", "recent"].filter((n) => existsSync(entryPath(n)));

describe("agent remove and prune", () => {
  it("s-0ace remove an idle agent and its note", async () => {
    const repo = await project();
    entry("alpha");
    note(repo, "alpha");
    const r = flume(repo, ["agent", "remove", "alpha"]);
    expect([r.status, r.stdout]).toEqual([0, "removed agent alpha\n"]);
    expect(existsSync(entryPath("alpha"))).toBe(false);
    expect(existsSync(notePath(repo, "alpha"))).toBe(false);
    expect(git(repo, "status", "--porcelain")).toBe("");
  }, 20000);

  // s-1ab6
  // s-c065
  // s-6857
  it("s-c0c6 refusals, force, unknown", async () => {
    const repo = await project();
    entry("alpha", { live: true });
    const live = flume(repo, ["agent", "remove", "alpha"]);
    expect(live.status).toBe(1);
    expect(live.stderr).toContain("agent 'alpha' is live; use --force");
    expect(existsSync(entryPath("alpha"))).toBe(true);

    entry("alpha");
    const id = assign(repo, "alpha");
    const open = flume(repo, ["agent", "remove", "alpha"]);
    expect(open.status).toBe(1);
    expect(open.stderr).toContain("holds an open task; use --force");
    expect(existsSync(entryPath("alpha"))).toBe(true);

    entry("alpha", { live: true });
    expect(flume(repo, ["agent", "remove", "alpha", "--force"]).status).toBe(0);
    expect(existsSync(entryPath("alpha"))).toBe(false);
    const t = JSON.parse(flume(repo, ["task", "show", id, "--json"]).stdout);
    expect(t.assignee).toBe("alpha");

    const g = flume(repo, ["agent", "remove", "ghost"]);
    expect([g.status, g.stderr]).toEqual([1, "flume: no agent 'ghost'\n"]);
  }, 30000);

  // s-ff23
  // s-b851
  it("s-97d2 prune default, dry run, json", async () => {
    const repo = await project();
    entry("old");
    note(repo, "old");
    entry("busy", { live: true });
    entry("tasked");
    assign(repo, "tasked");
    const dry = flume(repo, ["agent", "prune", "--dry-run", "--all-projects"]);
    expect([dry.status, dry.stdout]).toEqual([0, "would remove agent old\n"]);
    expect(left()).toEqual(["old", "busy", "tasked"]);
    const j = flume(repo, ["agent", "prune", "--json", "--all-projects"]);
    expect(JSON.parse(j.stdout)).toEqual({
      dry_run: false,
      names: ["old"],
      skipped_unknown: [],
    });
    expect(left()).toEqual(["busy", "tasked"]);
    expect(existsSync(notePath(repo, "old"))).toBe(false);
    const again = flume(repo, ["agent", "prune", "--all-projects"]);
    expect([again.status, again.stdout]).toEqual([0, ""]);
  }, 30000);

  it("s-85f6 prune older than", async () => {
    const repo = await project();
    entry("old", { seen: new Date(Date.now() - 10 * 86400e3).toISOString() });
    entry("recent", { seen: new Date().toISOString() });
    const r = flume(repo, ["agent", "prune", "--older-than", "7d", "--all-projects"]);
    expect([r.status, r.stdout]).toEqual([0, "removed agent old\n"]);
    expect(left()).toEqual(["recent"]);
    expect(flume(repo, ["agent", "prune", "--older-than", "soon"]).status).toBe(2);
  }, 20000);
});

/** A PATH holding node and git but no ps: the process check cannot run (fl-6wzr). */
const noPsPath = (() => {
  const d = temp("flume-rm-bin-");
  for (const tool of ["node", "git"]) {
    const found = spawnSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).stdout.trim();
    symlinkSync(found, join(d, tool));
  }
  return d;
})();
const noPs: NodeJS.ProcessEnv = { ...env, PATH: noPsPath };
const flumeNoPs = (cwd: string, args: string[]) =>
  spawnSync(process.execPath, [bin, ...args], { cwd, encoding: "utf8", env: noPs });

/** Make an entry that records a launcher (alive or not, nobody can tell without ps). */
function launched(name: string) {
  entry(name);
  const f = entryPath(name);
  writeFileSync(
    f,
    `${readFileSync(f, "utf8")}launcher_pid: "${process.pid}"\nlauncher_start: "Thu Jan  1 00:00:00 1970"\n`,
  );
}

/** A repo whose daemon runs without ps. */
async function projectNoPs(): Promise<string> {
  const repo = await project();
  const c = spawn(process.execPath, [bin, "serve", "stop"], { cwd: repo, env });
  await new Promise((r) => c.on("exit", r));
  const child = spawn(process.execPath, [bin, "serve"], { cwd: repo, env: noPs });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
  return repo;
}

describe("agent liveness unknown (fl-6wzr)", () => {
  it("s-fe0b unknown when ps cannot run", async () => {
    const repo = await project();
    launched("a");
    const j = flumeNoPs(repo, ["agent", "list", "--json", "--all-projects"]);
    expect(JSON.parse(j.stdout)[0].live).toBe("unknown");
    const y = flumeNoPs(repo, ["agent", "show", "a"]);
    expect([y.status, y.stdout]).toEqual([0, expect.stringContaining("live: unknown")]);
    const t = flumeNoPs(repo, ["agent", "list", "--all-projects"]);
    const [header = [], row = []] = t.stdout.split("\n").map((l) => l.split(/\s+/));
    expect([t.status, header[3], row[0], row[3]]).toEqual([0, "LIVE", "a", "unknown"]);
  }, 20000);

  it("s-0886 remove refused when unknown, --force removes", async () => {
    const repo = await projectNoPs();
    launched("alpha");
    const r = flume(repo, ["agent", "remove", "alpha"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("agent 'alpha' may be live");
    expect(r.stderr).toContain("--force");
    expect(existsSync(entryPath("alpha"))).toBe(true);
    expect(flume(repo, ["agent", "remove", "alpha", "--force"]).status).toBe(0);
    expect(existsSync(entryPath("alpha"))).toBe(false);
  }, 30000);

  it("s-761f s-2962 the note of an open task stays, and goes once the task is closed", async () => {
    const repo = await project();
    entry("old");
    note(repo, "old");
    entry("recent");
    const id = assign(repo, "old");
    for (const who of ["recent", "human"])
      expect(flume(repo, ["task", "assign", id, who, "--force"]).status).toBe(0);
    const prune = () => flume(repo, ["agent", "prune", "--json", "--all-projects"]).stdout;
    expect(JSON.parse(prune())).toEqual({ dry_run: false, names: ["recent"], skipped_unknown: [] });
    expect(flume(repo, ["agent", "handover", "show", "--name", "old"]).stdout).toContain("hello");
    const r = flume(repo, ["agent", "remove", "old"]);
    expect([r.status, r.stderr]).toEqual([
      1,
      `flume: agent 'old' has the handover note of open task ${id}; use --force to remove it anyway\n`,
    ]);
    expect(left()).toEqual(["old"]);
    expect(flume(repo, ["task", "close", id]).status).toBe(0);
    expect(JSON.parse(prune()).names).toEqual(["old"]);
    expect(existsSync(notePath(repo, "old"))).toBe(false);
  }, 30000);

  it("s-2962 remove by force takes the note of an open task too", async () => {
    const repo = await project();
    entry("old");
    note(repo, "old");
    const id = assign(repo, "old");
    expect(flume(repo, ["task", "assign", id, "human", "--force"]).status).toBe(0);
    expect(flume(repo, ["agent", "remove", "old"]).status).toBe(1);
    expect(flume(repo, ["agent", "remove", "old", "--force"]).status).toBe(0);
    expect([left(), existsSync(notePath(repo, "old"))]).toEqual([[], false]);
  }, 30000);

  it("s-4933 prune skips unknown", async () => {
    const repo = await projectNoPs();
    launched("alpha");
    entry("beta");
    const r = flume(repo, ["agent", "prune", "--all-projects"]);
    expect([r.status, r.stdout]).toEqual([0, "removed agent beta\n"]);
    expect(r.stderr).toContain("skipped 1 agent whose liveness could not be checked (alpha)");
    expect(existsSync(entryPath("alpha"))).toBe(true);
    const j = flume(repo, ["agent", "prune", "--json", "--all-projects"]);
    expect(JSON.parse(j.stdout)).toEqual({ dry_run: false, names: [], skipped_unknown: ["alpha"] });
  }, 30000);

  it("s-f6c0 remove from a process that cannot write the entries", async () => {
    const repo = await project();
    entry("alpha");
    const ro = temp("flume-rm-ro-");
    const r = spawnSync("node", [bin, "agent", "remove", "alpha"], {
      cwd: repo,
      encoding: "utf8",
      env: { ...env, HOME: join(ro, "missing") },
    });
    expect([r.status, r.stdout]).toEqual([0, "removed agent alpha\n"]);
    expect(existsSync(entryPath("alpha"))).toBe(false);
  }, 20000);

  it.skipIf(process.getuid?.() === 0)(
    "s-381e a filesystem failure is one line",
    async () => {
      const repo = await project();
      entry("alpha");
      const dir = join(home, ".flume", "agents");
      chmodSync(dir, 0o555);
      try {
        const r = flume(repo, ["agent", "remove", "alpha"]);
        expect(r.status).toBe(1);
        expect(r.stderr.trim().split("\n")).toHaveLength(1);
        expect(r.stderr).toContain(entryPath("alpha"));
        expect(r.stderr).not.toContain("    at ");
      } finally {
        chmodSync(dir, 0o755);
      }
    },
    20000,
  );
});
