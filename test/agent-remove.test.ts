import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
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
  FLUME_URL: "",
  TMUX_PANE: "",
  AGENT_NAME: "",
  CLAUDECODE: "",
  CLAUDE_CODE_SESSION_ID: "",
};
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const flume = (cwd: string, args: string[], input = "") =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env, input });
const entryPath = (n: string) => join(home, ".flume", "agents", `${n}.yaml`);
const notePath = (repo: string, n: string) => join(repo, "flume", "agents", n, "handover.md");

/** A repo with a real `flume serve`. */
async function project(): Promise<string> {
  rmSync(join(home, ".flume"), { recursive: true, force: true });
  const repo = temp("flume-rm-");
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
  const id = flume(repo, ["task", "new", "T"]).stdout.trim();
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

  it("s-c0c6 s-1ab6 s-c065 s-6857 refusals, force, unknown", async () => {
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

  it("s-97d2 s-ff23 s-b851 prune default, dry run, json", async () => {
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
    expect(JSON.parse(j.stdout)).toEqual({ dry_run: false, names: ["old"] });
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
