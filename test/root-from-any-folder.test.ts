// fl-87ym: the documented layout, where the current folder is not the flume root.
import { type ChildProcess, execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const top = realpathSync(mkdtempSync(join(tmpdir(), "flume-anyfolder-")));
const env = {
  ...process.env,
  HOME: join(top, "home"),
  FLUME_URL: "",
  AGENT_NAME: "",
  TMUX: "",
  TMUX_PANE: "",
};

function write(root: string, files: Record<string, string>): void {
  for (const [rel, text] of Object.entries(files)) {
    const f = join(root, rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
}

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, env });

function repo(d: string, files: Record<string, string>): void {
  write(d, { ".keep": "", ...files });
  git(d, "init", "-q", "-b", "main");
  git(d, "config", "user.email", "t@example.com");
  git(d, "config", "user.name", "t");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "fixture");
}

/** A file of one layer for each document: the text it adds says which layer and which document. */
function overlays(layer: string, mark: string): Record<string, string> {
  const doc = (h1: string, what: string) =>
    `# ${h1}\n\n## ${mark} ${what} @add\n\n${mark}-${what}\n`;
  return {
    [`${layer}/workflow.md`]: doc("Flume workflow", "workflow"),
    [`${layer}/project.md`]: doc("Project", "project"),
    [`${layer}/first-prompt.md`]: doc("First prompt", "first"),
    [`${layer}/templates/body.md`]: doc("Body", "template"),
    [`${layer}/guides/g.md`]: `---\nname: g\ndescription: a guide\n---\n${mark === "WS" ? doc("G", "guide").replace(" @add", "") : doc("G", "guide")}`,
    [`${layer}/roles/bad.md`]: "# Bad\n\n## Bogus @frobnicate\n",
  };
}

/** A workspace in the documented layout: .flume, the tasks repo it names, and a project repo. */
function workspace(name: string): string {
  const ws = join(top, name);
  write(ws, { ".flume/config.yaml": "root: raft-flume\n", "notes/.keep": "" });
  const flume = {
    ...overlays("workspace", "WS"),
    ...overlays("projects/proj", "PROJ"),
    "roadmap.md": "# Now\n\n- [[no-such-task]]\n",
  };
  repo(join(ws, "raft-flume"), {
    "flume.yaml": "dir: flume\nprojects:\n  - name: proj\n",
    ...Object.fromEntries(Object.entries(flume).map(([k, v]) => [`flume/${k}`, v])),
  });
  repo(join(ws, "proj"), { "src/.keep": "" });
  return ws;
}

const flume = (cwd: string, ...args: string[]) =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env });

let served: string;
let unserved: string;
let daemon: ChildProcess;

beforeAll(async () => {
  mkdirSync(env.HOME, { recursive: true });
  served = workspace("served");
  unserved = workspace("unserved");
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

/** Both overlays' text for `what` is in the output of a command that exits 0. */
function seesBoth(cwd: string, what: string, ...args: string[]): void {
  const r = flume(cwd, ...args);
  const label = `${args.join(" ")}: ${r.stderr}`;
  expect(r.status, label).toBe(0);
  expect(r.stdout, label).toContain(`WS-${what}`);
  expect(r.stdout, label).toContain(`PROJ-${what}`);
}

describe("the flume root from any folder of the workspace", () => {
  it.each([
    ["s-6132 the tasks repo", "raft-flume"],
    ["s-51b0 a subfolder of the tasks repo", "raft-flume/flume/workspace"],
    ["s-a315 a sibling project repo", "proj"],
    ["s-05fe a subfolder of a project repo", "proj/src"],
    ["s-1a6e the workspace root", "."],
    ["s-576e a subfolder of the workspace", "notes"],
  ])(
    "%s",
    (_, folder) => {
      const on = join(served, folder);
      const off = join(unserved, folder);
      const p = ["--project", "proj"];

      // Through the daemon.
      for (const what of ["workflow", "project"]) seesBoth(on, what, "prime", "--name", "a", ...p);
      seesBoth(on, "first", "prime", "--name", "a", "--first-prompt", ...p);
      seesBoth(on, "guide", "guide", "g", ...p);
      seesBoth(on, "template", "task", "template", "body", ...p);
      expect(flume(on, "roadmap", "show").stdout).toContain("[[no-such-task]]");

      // Reading the files, with no daemon.
      for (const what of ["workflow", "project"]) seesBoth(off, what, "prime", "--layers", ...p);
      seesBoth(off, "first", "prime", "--first-prompt", "--layers", ...p);
      seesBoth(off, "guide", "guide", "g", "--layers", ...p);
      seesBoth(off, "template", "task", "template", "body", "--layers", ...p);
      const check = flume(off, "check");
      expect(check.status).toBe(1);
      expect(check.stdout).toContain("flume/workspace/roles/bad.md");
      expect(check.stdout).toContain("flume/projects/proj/roles/bad.md");
      const roadmap = flume(off, "roadmap", "check");
      expect(roadmap.status).toBe(1);
      expect(roadmap.stdout).toContain("no-such-task");

      // Plain prime with no daemon stays base text only, and names the workspace.
      const plain = flume(off, "prime", "--name", "a", ...p);
      expect(plain.stdout).toContain("<server_not_running>");
      expect(plain.stdout).toContain(unserved);
    },
    60_000,
  );

  it("s-6062 a root that is not there", () => {
    const ws = join(top, "gone");
    write(ws, { ".flume/config.yaml": "root: moved-away\n" });
    for (const args of [["check"], ["roadmap", "check"], ["prime", "--layers"]]) {
      const r = flume(ws, ...args);
      expect(r.status).toBe(1);
      expect(r.stdout).toBe("");
      expect(r.stderr).toContain(join(ws, "moved-away"));
    }
  }, 30_000);
});

const NONE = "flume: no flume workspace here: run flume init first\n";

describe("one workspace lookup (fl-m5j7)", () => {
  /** A tasks repo that no workspace is around, under a home folder with the agent registry. */
  function outside(): string {
    write(env.HOME, { ".flume/agents/.keep": "", "stray/notes/.keep": "" });
    const d = join(env.HOME, "stray");
    write(d, { "flume.yaml": "dir: flume\n", "flume/tasks/.keep": "" });
    return d;
  }

  it("s-8c42 a command that needs a workspace, run outside one", () => {
    const d = outside();
    for (const cwd of [d, join(d, "notes"), env.HOME]) {
      for (const args of [
        ["check"],
        ["check", "--json"],
        ["roadmap", "check"],
        ["roadmap", "show"],
        ["prime", "--layers"],
        ["guide", "g", "--layers"],
        ["guide"],
        ["task", "template", "body", "--layers"],
        ["task", "list"],
        ["project", "list"],
        ["pack", "list"],
        ["status"],
        ["serve", "stop"],
        ["serve"],
        ["agent", "stop", "--name", "a"],
        ["agent", "handover", "show", "--name", "a"],
      ]) {
        const r = flume(cwd, ...args);
        const label = `${cwd}: ${args.join(" ")}`;
        expect([r.status, r.stdout, r.stderr], label).toEqual([1, "", NONE]);
      }
    }
  }, 60_000);

  it("s-9348 the nearest workspace wins, for every command", () => {
    const outer = join(top, "served");
    const inner = join(outer, "notes", "inner");
    write(inner, { ".flume/config.yaml": "root: tasks\n" });
    repo(join(inner, "tasks"), {
      "flume.yaml": "dir: work\nprojects:\n  innerproj: {}\n",
      "work/roadmap.md": "# Now\n\n- [[inner-only-zzzz]]\n",
    });
    expect(flume(inner, "project", "list").stdout).toContain("innerproj");
    expect(flume(inner, "check").stdout).toContain("work/roadmap.md");
    // The outer workspace's daemon is not the inner one's.
    const list = flume(inner, "task", "list");
    expect(list.status).toBe(1);
    expect(list.stderr).toContain("daemon is not running");
    expect(flume(inner, "status").stdout).toBe("not running\n");
  }, 30_000);

  it("s-6607 the home folder is not made a workspace", () => {
    outside();
    const r = flume(env.HOME, "init", "--root", join(env.HOME, "stray"));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("home folder");
    expect(existsSync(join(env.HOME, ".flume", "config.yaml"))).toBe(false);
  });
});

describe("no nested workspaces (fl-twyb)", () => {
  const folders = ["raft-flume", "raft-flume/flume/workspace", "proj", "proj/src"];
  const state = (ws: string) =>
    ["raft-flume", "proj"].map((r) => {
      const d = join(ws, r);
      return `${git(d, "rev-parse", "HEAD")}${git(d, "status", "--porcelain", "-uall")}`;
    });

  /** Run `args` in each folder of a workspace: all refuse with `line`, and nothing changes. */
  function refuses(ws: string, line: string, ...args: string[]): void {
    const before = state(ws);
    for (const folder of folders) {
      const cwd = join(ws, folder);
      const r = flume(cwd, ...args);
      expect([r.status, r.stdout, r.stderr], folder).toEqual([1, "", line]);
      expect(existsSync(join(cwd, ".flume")), folder).toBe(false);
    }
    expect(state(ws)).toEqual(before);
  }

  it("s-7e3c init inside a workspace", () => {
    const ws = workspace("nest-init");
    const line = `flume: already inside the workspace ${ws}, nothing set up\n`;
    refuses(ws, line, "init");
    refuses(ws, line, "init", "--root", join(ws, "raft-flume"));
  }, 60_000);

  it("s-9b10 serve inside a workspace", () => {
    const ws = workspace("nest-serve");
    refuses(ws, `flume: run flume serve in the workspace folder: ${ws}\n`, "serve");
  }, 30_000);
});
