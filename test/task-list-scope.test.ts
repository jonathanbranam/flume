// fl-zc33: which project's tasks flume task list shows, in the documented layout.
import { type ChildProcess, spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bin, documentedWorkspace, git, repo, run, sandbox, write } from "./layout-fixture.ts";

const { top, env } = sandbox("flume-listscope-");
const flume = (cwd: string, ...args: string[]) => run(env, cwd, args);

let ws: string;
let daemon: ChildProcess;
const ids: Record<string, string> = {};

const mk = (...args: string[]) => {
  const r = flume(ws, "task", "new", ...args);
  expect(r.status, r.stderr).toBe(0);
  return r.stdout.trim();
};

/** The IDs flume task list prints in the folder `at` of the workspace, sorted. */
const listed = (at: string, ...args: string[]) => {
  const r = flume(join(ws, at), "task", "list", "--no-header", ...args);
  expect(r.status, r.stderr).toBe(0);
  return r.stdout
    .split("\n")
    .filter(Boolean)
    .map((l) => l.split(" ")[0])
    .sort();
};
const only = (...names: string[]) => names.map((n) => ids[n] as string).sort();

beforeAll(async () => {
  ws = documentedWorkspace(top, "ws");
  write(ws, { "raft-flume/flume.yaml": "dir: flume\nprojects:\n  proj: {}\n  other: {}\n" });
  git(join(ws, "raft-flume"), "commit", "-qam", "two projects");
  repo(join(ws, "other"), {});
  git(join(ws, "proj"), "worktree", "add", "-q", join(ws, "wt", "one"), "-b", "one");
  git(join(ws, "proj"), "worktree", "add", "-q", join(ws, "other", "wt"), "-b", "two");
  daemon = spawn("node", [bin, "serve"], { cwd: ws, env, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise<void>((ok, fail) => {
    daemon.stdout?.once("data", () => ok());
    daemon.once("exit", (c) => fail(new Error(`serve exited ${c}`)));
  });
  ids.proj = mk("Mine", "--project", "proj");
  ids.other = mk("Theirs", "--project", "other");
  ids.none = mk("Nobody's");
});

afterAll(async () => {
  if (daemon.exitCode === null) {
    const gone = new Promise((r) => daemon.once("exit", r));
    daemon.kill("SIGTERM");
    await gone;
  }
  rmSync(top, { recursive: true, force: true });
});

describe("task list scope", () => {
  it("s-2cdb in a project's repository", () => {
    const lines = flume(join(ws, "proj"), "task", "list").stdout.trimEnd().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]?.split(/ +/).slice(0, 3)).toEqual(["ID", "KIND", "PROJECT"]);
    expect(lines[1]?.split(/ +/).slice(0, 3)).toEqual([ids.proj, "feature", "proj"]);
  });

  it("s-b94a in a folder inside a project's repository", () => {
    expect(listed("proj/src")).toEqual(only("proj"));
  });

  it("s-243b in a git worktree of a project's repository", () => {
    expect(listed("wt/one")).toEqual(only("proj"));
    expect(listed("other/wt")).toEqual(only("proj"));
  });

  it("s-ac4c elsewhere in the workspace", () => {
    for (const at of [".", "notes", "raft-flume"])
      expect(listed(at), at).toEqual(only("proj", "other", "none"));
    const row = flume(ws, "task", "list")
      .stdout.split("\n")
      .find((l) => l.startsWith(ids.none as string));
    expect(row?.split(/ +/).slice(0, 3)).toEqual([ids.none, "feature", "open"]);
  });

  it("s-1b383 one project from any folder", () => {
    for (const at of ["proj", "."]) expect(listed(at, "--project", "other")).toEqual(only("other"));
  });

  it("s-357e unknown project", () => {
    const r = flume(ws, "task", "list", "--project", "nope");
    expect([r.status, r.stdout, r.stderr]).toEqual([
      1,
      "",
      "flume: no project nope in flume.yaml\n",
    ]);
  });

  it("s-25fa all projects", () => {
    expect(listed("proj", "--all-projects")).toEqual(only("proj", "other", "none"));
    const r = flume(join(ws, "proj"), "task", "list", "--all-projects", "--project", "proj");
    expect([r.status, r.stdout]).toEqual([2, ""]);
  });

  it("s-4caa project scope with the other filters and JSON", () => {
    const bug = mk("Fixed", "--project", "proj", "-k", "bug");
    expect(flume(ws, "task", "close", bug).status).toBe(0);
    const r = flume(join(ws, "proj"), "task", "list", "--all", "--kind", "bug", "--json");
    expect((JSON.parse(r.stdout) as { id: string }[]).map((t) => t.id)).toEqual([bug]);
    expect(listed(".", "--closed", "--project", "other")).toEqual([]);
  });

  it("s-9bb9 help states the default", () => {
    const text = flume(ws, "task", "list", "--help").stdout.replace(/\s+/g, " ");
    expect(text).toContain("--project <p>");
    expect(text).toContain("--all-projects");
    expect(text).toContain("In a project's folder");
    expect(text).toContain("only that project's tasks are listed");
  });
});
