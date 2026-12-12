import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { register } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

// fl-xwns: flume task new --assignee creates the task already held, in one commit.

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const home = realpathSync(mkdtempSync(join(tmpdir(), "flume-xwns-home-")));
const env = {
  ...process.env,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
  AGENT_NAME: "",
  AGENT_PROJECT: "",
  CLAUDECODE: "",
  CLAUDE_CODE_SESSION_ID: "",
};
const dirs: string[] = [home];
const pids: number[] = [];
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const flume = (cwd: string, args: string[], extra: NodeJS.ProcessEnv = {}) =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env: { ...env, ...extra } });

/** A project with a running daemon, its repository and the daemon's address. */
async function project(): Promise<{ repo: string; url: string }> {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-xwns-")));
  dirs.push(d);
  const git = (...a: string[]) => execFileSync("git", a, { cwd: d, env });
  git("init", "-q", "-b", "main");
  writeFileSync(join(d, "README.md"), "x\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  spawnSync("node", [bin, "init"], { cwd: d, env });
  register(d, "web");
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  if (child.pid) pids.push(child.pid);
  const url = await serveAddress(child);
  return { repo: d, url };
}

/** An agent entry in the temporary home; proj "" means none. */
function agent(name: string, proj: string): void {
  mkdirSync(join(home, ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(home, ".flume", "agents", `${name}.yaml`),
    `name: ${name}\n${proj ? `project: ${proj}\n` : ""}`,
  );
}

const as = (name: string): NodeJS.ProcessEnv => ({ AGENT_NAME: name });
const commits = (repo: string): number =>
  Number(execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: repo, env }).toString());
const taskCount = (repo: string): number =>
  JSON.parse(flume(repo, ["task", "list", "--all", "--json"]).stdout).length;
const show = (repo: string, id: string) =>
  JSON.parse(flume(repo, ["task", "show", id, "--json"]).stdout);
const history = (repo: string, id: string) =>
  readFileSync(join(repo, show(repo, id).path, "history.jsonl"), "utf8")
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l));

describe("flume task new --assignee holds the task from the start (fl-xwns)", () => {
  it("s-bc83 an agent name sets assignee and agent, in one commit, with create then assign", async () => {
    const { repo } = await project();
    const before = commits(repo);
    const r = flume(
      repo,
      ["task", "new", "--area", "misc", "Import", "--assignee", "scout"],
      as("scout"),
    );
    expect(r.status).toBe(0);
    const id = r.stdout.trim();
    const t = show(repo, id);
    expect([t.assignee, t.agent]).toEqual(["scout", "scout"]);
    expect(flume(repo, ["task", "show", id]).stdout).toContain("scout");
    expect(flume(repo, ["task", "list"]).stdout).toContain("scout");
    expect(commits(repo) - before).toBe(1);
    expect(history(repo, id).map((h) => h.action)).toEqual(["create", "assign"]);
    expect(history(repo, id)[1]).toMatchObject({ field: "assignee", from: "", to: "scout" });
    flume(repo, ["serve", "stop"]);
  });

  it("s-cf6d the human holds the new task with no agent field", async () => {
    const { repo } = await project();
    const r = flume(repo, ["task", "new", "--area", "misc", "Review", "--assignee", "human"]);
    expect(r.status).toBe(0);
    const t = show(repo, r.stdout.trim());
    expect(t.assignee).toBe("human");
    expect(t.agent).toBe("");
    expect(readFileSync(join(repo, t.path, "task.yaml"), "utf8")).not.toMatch(/^agent:/m);
    flume(repo, ["serve", "stop"]);
  });

  it("s-2b36 an invalid name creates nothing", async () => {
    const { repo } = await project();
    const before = { commits: commits(repo), tasks: taskCount(repo) };
    const r = flume(repo, [
      "task",
      "new",
      "--area",
      "misc",
      "Two words",
      "--assignee",
      "two words",
    ]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("the assignee must be an agent name or human");
    expect(commits(repo)).toBe(before.commits);
    expect(taskCount(repo)).toBe(before.tasks);
    flume(repo, ["serve", "stop"]);
  });

  it("s-3bd8 an agent naming itself on another project's new task is refused", async () => {
    const { repo } = await project();
    agent("scout", "api");
    const before = { commits: commits(repo), tasks: taskCount(repo) };
    const r = flume(
      repo,
      ["task", "new", "--area", "misc", "Web work", "--project", "web", "--assignee", "scout"],
      as("scout"),
    );
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("web");
    expect(r.stderr).toContain("api");
    expect(commits(repo)).toBe(before.commits);
    expect(taskCount(repo)).toBe(before.tasks);
    flume(repo, ["serve", "stop"]);
  });

  it("s-57a7 without --assignee the task has no holder and one create line", async () => {
    const { repo } = await project();
    const before = commits(repo);
    const id = flume(repo, ["task", "new", "--area", "misc", "Plain"]).stdout.trim();
    const t = show(repo, id);
    expect([t.assignee, t.agent]).toEqual(["", ""]);
    expect(history(repo, id).map((h) => h.action)).toEqual(["create"]);
    expect(commits(repo) - before).toBe(1);
    flume(repo, ["serve", "stop"]);
  });
});

describe("POST /api/tasks takes an assignee (fl-xwns)", () => {
  it("s-ad8d2 a create held by a name is one commit with create then assign", async () => {
    const { repo, url } = await project();
    const before = commits(repo);
    const r = await fetch(`${url}/api/tasks`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: "Import", area: "misc", assignee: "scout" }),
    });
    expect(r.status).toBe(201);
    const t = (await r.json()) as { id: string; assignee: string; agent: string };
    expect([t.assignee, t.agent]).toEqual(["scout", "scout"]);
    expect(commits(repo) - before).toBe(1);
    expect(history(repo, t.id).map((h) => h.action)).toEqual(["create", "assign"]);
    flume(repo, ["serve", "stop"]);
  });

  it("s-cce9 a bad assignee answers 400 and writes and commits nothing", async () => {
    const { repo, url } = await project();
    const before = { commits: commits(repo), tasks: taskCount(repo) };
    for (const assignee of ["two words", 7]) {
      const r = await fetch(`${url}/api/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: "Import", area: "misc", assignee }),
      });
      expect(r.status).toBe(400);
    }
    expect(commits(repo)).toBe(before.commits);
    expect(taskCount(repo)).toBe(before.tasks);
    flume(repo, ["serve", "stop"]);
  });
});
