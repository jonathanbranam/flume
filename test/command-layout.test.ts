// fl-cdea: every command group, run from the sibling project repo and from the workspace folder,
// in the documented layout (see layout-fixture.ts and the cli spec's requirement r-4222).
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bin, documentedWorkspace, git, run, sandbox, write } from "./layout-fixture.ts";

const { top, env } = sandbox("flume-cmdlayout-");
const flume = (cwd: string, ...args: string[]) => run(env, cwd, args);
const sibling = (ws: string) => join(ws, "proj");
const tasksRepo = (ws: string) => join(ws, "raft-flume");
const commits = (ws: string) => Number(git(tasksRepo(ws), "rev-list", "--count", "HEAD"));

const NOT_MANAGED = "Sorry, agent session management is not enabled in this workspace.";

// One workspace with a running daemon, for the commands that ask the daemon.
let served: string;
let daemon: ChildProcess;

beforeAll(async () => {
  served = documentedWorkspace(top, "served");
  daemon = spawn("node", [bin, "serve"], { cwd: served, env, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise<void>((ok, fail) => {
    daemon.stdout?.once("data", () => ok());
    daemon.once("exit", (c) => fail(new Error(`serve exited ${c}`)));
  });
}, 30_000);

afterAll(async () => {
  if (daemon.exitCode === null) {
    const gone = new Promise((r) => daemon.once("exit", r));
    daemon.kill("SIGTERM");
    await gone;
  }
  rmSync(top, { recursive: true, force: true });
});

describe("every command group from the sibling repo and the workspace folder (fl-cdea)", () => {
  it("s-caf1 task commands", () => {
    const made = flume(sibling(served), "task", "new", "Probe");
    expect(made.status, made.stderr).toBe(0);
    const id = made.stdout.trim();
    const list = flume(served, "task", "list");
    expect(list.status, list.stderr).toBe(0);
    expect(list.stdout).toContain(id);
    const tasks = readdirSync(join(tasksRepo(served), "flume", "tasks"));
    expect(tasks.some((t) => t.endsWith(`-${id}`))).toBe(true);
  }, 30_000);

  it("s-fa86 pack commands", () => {
    const ws = documentedWorkspace(top, "packs");
    const src = join(top, "cloud-src");
    write(src, {
      "pack.yaml": "name: cloud\ndescription: the cloud pack\n",
      "guides/kube.md": "# Kube\n",
    });
    const install = flume(sibling(ws), "pack", "install", src, ".", "--force");
    expect(install.status, install.stderr).toBe(0);
    const list = flume(ws, "pack", "list");
    expect(list.status, list.stderr).toBe(0);
    expect(list.stdout).toMatch(/^workspace\tcloud\tenabled\t/m);
    expect(
      existsSync(join(tasksRepo(ws), "flume", "workspace", "packs", "cloud", "guides", "kube.md")),
    ).toBe(true);
  }, 30_000);

  it("s-3aa9 workflow install", () => {
    const ws = documentedWorkspace(top, "workflows");
    const before = commits(ws);
    const project = flume(sibling(ws), "workflow", "install", "light", "--project", "proj");
    expect(project.status, project.stderr).toBe(0);
    const workspace = flume(ws, "workflow", "install", "light");
    expect(workspace.status, workspace.stderr).toBe(0);
    const flumeDir = join(tasksRepo(ws), "flume");
    expect(existsSync(join(flumeDir, "projects", "proj", "workflow.md"))).toBe(true);
    expect(existsSync(join(flumeDir, "workspace", "workflow.md"))).toBe(true);
    expect(commits(ws)).toBe(before + 2);
  }, 30_000);

  it("s-9f54 project commands", () => {
    const ws = documentedWorkspace(top, "projects");
    const list = flume(sibling(ws), "project", "list");
    expect(list.status, list.stderr).toBe(0);
    expect(list.stdout).toContain("proj");
    const add = flume(ws, "project", "add", "other");
    expect(add.status, add.stderr).toBe(0);
    expect(readFileSync(join(tasksRepo(ws), "flume.yaml"), "utf8")).toContain("other");
  }, 30_000);

  it("s-689e status", () => {
    for (const cwd of [sibling(served), served]) {
      const r = flume(cwd, "status");
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toContain("running at");
      expect(r.stdout).toContain(`root ${tasksRepo(served)}`);
    }
  }, 30_000);

  it("s-ad79 agent handover", () => {
    const note = run(
      env,
      sibling(served),
      ["agent", "handover", "write", "--name", "a"],
      "NEXT STEPS\n",
    );
    expect(note.status, note.stderr).toBe(0);
    const show = flume(served, "agent", "handover", "show", "--name", "a");
    expect(show.status, show.stderr).toBe(0);
    expect(show.stdout).toContain("NEXT STEPS");
    expect(
      readFileSync(join(tasksRepo(served), "flume", "agents", "a", "handover.md"), "utf8"),
    ).toContain("NEXT STEPS");
  }, 30_000);

  it("s-4d58 agent start and restart", () => {
    const ws = documentedWorkspace(top, "agents");
    for (const cwd of [sibling(ws), ws]) {
      for (const verb of ["start", "restart"]) {
        const r = flume(cwd, "agent", verb, "--name", "a");
        expect(r.status, `${cwd} ${verb}`).toBe(1);
        expect(r.stdout).toBe("");
        expect(r.stderr.split("\n")[0], `${cwd} ${verb}`).toBe(NOT_MANAGED);
      }
    }
  }, 30_000);

  it("s-6ee0 init", () => {
    const ws = documentedWorkspace(top, "init");
    const before = commits(ws);
    const inside = flume(sibling(ws), "init");
    expect(inside.status).toBe(1);
    expect(inside.stderr).toBe(`flume: already inside the workspace ${ws}, nothing set up\n`);
    expect(existsSync(join(sibling(ws), ".flume"))).toBe(false);
    const again = flume(ws, "init");
    expect(again.status, again.stderr).toBe(0);
    expect(commits(ws)).toBe(before);
  }, 30_000);

  it("s-d8ef serve", async () => {
    const ws = documentedWorkspace(top, "serve");
    const refused = flume(sibling(ws), "serve");
    expect(refused.status).toBe(1);
    expect(refused.stdout).toBe("");
    expect(refused.stderr).toBe(`flume: run flume serve in the workspace folder: ${ws}\n`);
    expect(existsSync(join(sibling(ws), ".flume"))).toBe(false);

    const child = spawn("node", [bin, "serve"], {
      cwd: ws,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    try {
      const first = await new Promise<string>((ok, fail) => {
        child.stdout?.once("data", (d) => ok(String(d)));
        child.once("exit", (c) => fail(new Error(`serve exited ${c}`)));
      });
      expect(first).toMatch(/^http:\/\/127\.0\.0\.1:\d+/);
    } finally {
      const gone = new Promise((r) => child.once("exit", r));
      child.kill("SIGTERM");
      await gone;
    }
  }, 30_000);
});
