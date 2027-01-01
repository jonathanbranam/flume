// fl-r868: every command with a project scope has the same current project, in the documented layout.
import { type ChildProcess, spawn } from "node:child_process";
import { chmodSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bin, documentedWorkspace, git, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const { top, home, env } = sandbox("flume-current-");
const stubs = join(top, "bin");
// A claude that logs AGENT_PROJECT, and a tmux whose pane is named for agent a.
write(stubs, {
  claude: `#!/bin/sh\nprintf '%s' "\${AGENT_PROJECT-unset}" > "${top}/claude.log"\n`,
  tmux: '#!/bin/sh\n[ "$1" = show-options ] && echo a\nexit 0\n',
});
chmodSync(join(stubs, "claude"), 0o755);
chmodSync(join(stubs, "tmux"), 0o755);
env.PATH = `${stubs}:${env.PATH}`;
delete env.AGENT_PROJECT;

let ws: string;
let daemon: ChildProcess;

const flume = (at: string, ...args: string[]) => run(env, join(ws, at), args);
const ok = (at: string, ...args: string[]) => {
  const r = flume(at, ...args);
  expect(r.status, `${args.join(" ")} in ${at}: ${r.stderr}`).toBe(0);
  return r.stdout;
};
/** Folders of project proj; "wt/one" is a git worktree of it. */
const IN_PROJ = ["proj", "proj/src", "wt/one"];
/** Folders of no project. */
const OUTSIDE = [".", "raft-flume"];

const entry = (name: string, project: string) =>
  write(home, {
    [`.flume/agents/${name}.yaml`]: `name: ${name}\nproject: "${project}"\nrole: ""\npane: ""\nfolder: ${ws}\ncreated: x\nlast_launch: x\n`,
  });
const saved = (name: string) =>
  readFileSync(join(home, ".flume", "agents", `${name}.yaml`), "utf8");
const guide = (name: string) =>
  `---\nname: ${name}\ndescription: about ${name}\n---\n# G\n\ntext\n`;
const flumeRoot = (rel: string) => join(ws, "raft-flume", "flume", rel);
const commits = () => git(join(ws, "raft-flume"), "rev-list", "--count", "HEAD");

/** Every command with a project scope, with arguments that would otherwise work. */
const SCOPED: string[][] = [
  ["prime", "--name", "a"],
  ["prime", "--layers"],
  ["prime", "--name", "a", "--first-prompt"],
  ["guide"],
  ["guide", "list"],
  ["guide", "proj-guide"],
  ["task", "new", "--area", "misc", "X"],
  ["task", "list"],
  ["task", "template", "design"],
  ["task", "template", "design", "--layers"],
  ["pack", "list"],
  ["pack", "install", "--builtin"],
  ["pack", "update", "x", "--force"],
  ["pack", "remove", "x", "--force"],
  ["pack", "enable", "x"],
  ["pack", "disable", "x"],
  ["agent", "--name", "a"],
  ["agent", "list"],
  ["agent", "roles"],
];

beforeAll(async () => {
  ws = documentedWorkspace(top, "ws", {
    "projects/proj/guides/proj-guide.md": guide("proj-guide"),
    "projects/other/guides/other-guide.md": guide("other-guide"),
    "projects/proj/workflows/standard/workflow.md":
      "# Flume workflow\n\n## Proj @add\n\nPROJ-WORKFLOW\n",
    "projects/proj/project.md": "# Project\n\n## Proj @add\n\nPROJ-TEXT\n",
    "projects/proj/first-prompt.md": "# First prompt\n\nPROJ-PROMPT\n",
    "projects/proj/templates/design.md": "# Design @replace\n\nPROJ-DESIGN\n",
    "projects/proj/packs/packs.yaml": "packs:\n  - name: pp\n",
    "projects/proj/packs/pp/pack.yaml": "name: pp\ndescription: d\n",
    "projects/other/packs/packs.yaml": "packs:\n  - name: op\n",
    "projects/other/packs/op/pack.yaml": "name: op\ndescription: d\n",
  });
  write(ws, { "raft-flume/flume.yaml": "dir: flume\nprojects:\n  proj: {}\n  other: {}\n" });
  git(join(ws, "raft-flume"), "commit", "-qam", "two projects");
  repo(join(ws, "other"), {});
  git(join(ws, "proj"), "worktree", "add", "-q", join(ws, "wt", "one"), "-b", "one");
  daemon = spawn("node", [bin, "serve"], { cwd: ws, env, stdio: ["ignore", "pipe", "pipe"] });
  await serveAddress(daemon);
});

afterAll(async () => {
  if (daemon.exitCode === null) {
    const gone = new Promise((r) => daemon.once("exit", r));
    daemon.kill("SIGTERM");
    await gone;
  }
  rmSync(top, { recursive: true, force: true });
});

const taskProject = (at: string, ...args: string[]) =>
  JSON.parse(ok(at, "task", "new", "--area", "misc", "X", "--json", ...args)).project ?? "";

describe("the current project", () => {
  it("s-c494 the project's files from its folder", () => {
    for (const at of IN_PROJ) {
      expect(ok(at, "guide")).toContain("proj-guide");
      const prime = ok(at, "prime", "--name", "a");
      expect(prime).toContain("You are working on project proj");
      expect(prime).toContain("PROJ-TEXT");
      expect(ok(at, "prime", "--layers")).toContain("PROJ-TEXT");
      expect(ok(at, "workflow", "show", "standard")).toContain("PROJ-WORKFLOW");
      expect(ok(at, "prime", "--name", "a", "--first-prompt")).toBe("PROJ-PROMPT\n");
      expect(ok(at, "task", "template", "design")).toContain("PROJ-DESIGN");
      expect(ok(at, "task", "template", "design", "--layers")).toContain("PROJ-DESIGN");
      expect(ok(at, "guide", "proj-guide", "--layers")).toContain("text");
    }
  });

  it("s-5444 outside a project's folder", () => {
    for (const at of OUTSIDE) {
      expect(ok(at, "guide")).not.toContain("proj-guide");
      for (const args of [
        ["prime", "--name", "a"],
        ["prime", "--layers"],
        ["prime", "--name", "a", "--first-prompt"],
        ["workflow", "show", "standard"],
        ["task", "template", "design"],
      ])
        expect(ok(at, ...args)).not.toContain("PROJ-");
    }
  });

  it("s-6545 a new task from a project's folder", () => {
    expect(taskProject("proj")).toBe("proj");
    for (const at of OUTSIDE) expect(taskProject(at)).toBe("");
    expect(taskProject("proj", "--workspace")).toBe("");
  });

  it("s-6f30 an agent outside any project folder", () => {
    entry("a", "proj");
    const as = (at: string) => run({ ...env, AGENT_NAME: "a" }, join(ws, at), ["guide"]).stdout;
    expect(as(".")).toContain("proj-guide");
    expect(as("other")).toContain("other-guide");
    expect(as("other")).not.toContain("proj-guide");
  });

  it("s-8849 an agent whose saved project flume.yaml does not name", () => {
    entry("w", "web");
    const as = (...args: string[]) => run({ ...env, AGENT_NAME: "w" }, ws, args);
    const src = join(top, "web-src");
    write(src, { "pack.yaml": "name: webby\ndescription: d\n" });
    const state = () => [commits(), git(join(ws, "raft-flume"), "status", "--porcelain")];
    const before = state();
    const refused = (flag: string, ...args: string[]) => {
      const r = as(...args);
      expect([r.status, r.stdout, r.stderr], args.join(" ")).toEqual([
        1,
        "",
        `flume: agent w's saved project web is not in flume.yaml; use --project or ${flag}\n`,
      ]);
    };
    refused("--workspace", "pack", "install", src, ".", "--force");
    refused("--workspace", "pack", "update", "webby", "--force");
    refused("--workspace", "pack", "remove", "webby", "--force");
    refused("--workspace", "pack", "enable", "webby");
    refused("--workspace", "pack", "disable", "webby");
    refused("--workspace", "task", "new", "--area", "misc", "X");
    refused("--all-projects", "agent", "prune");
    expect(saved("w")).toContain('project: "web"');
    expect(state()).toEqual(before);
    for (const args of [
      ["pack", "list"],
      ["pack", "install", src],
      ["task", "list"],
      ["agent", "prune", "--dry-run"],
      ["prime", "--name", "w"],
      ["agent", "--name", "w"],
    ]) {
      const r = as(...args);
      expect(r.status, `${args.join(" ")}: ${r.stderr}`).toBe(0);
    }
    const r = as("pack", "install", src, ".", "--force", "--workspace");
    expect(r.status, r.stderr).toBe(0);
    expect(existsSync(flumeRoot("workspace/packs/webby/pack.yaml"))).toBe(true);
  });

  it("s-8e26 the tmux pane's name does not choose a project", () => {
    entry("a", "proj");
    const inPane = (...args: string[]) => run({ ...env, TMUX_PANE: "%1" }, ws, args);
    expect(inPane("guide").stdout).not.toContain("proj-guide");
    const prime = inPane("prime");
    expect(prime.stdout).toContain("You are agent a");
    expect(prime.stdout).not.toContain("PROJ-TEXT");
  });

  it("s-fb3a a launch takes the folder's project", () => {
    const launched = () => readFileSync(join(top, "claude.log"), "utf8");
    ok("other", "agent", "--name", "l");
    expect([saved("l").includes("project: other"), launched()]).toEqual([true, "other"]);
    ok(".", "agent", "--name", "l");
    expect([saved("l").includes("project: other"), launched()]).toEqual([true, "other"]);
    ok("other", "agent", "--name", "l", "--workspace");
    expect([saved("l").includes('project: ""'), launched()]).toEqual([true, "unset"]);
  });

  it("s-a30c --project from a project folder, the workspace folder and the tasks repo", () => {
    for (const at of ["proj", ...OUTSIDE]) {
      expect(ok(at, "guide", "--project", "other")).toContain("other-guide");
      expect(taskProject(at, "--project", "other")).toBe("other");
    }
  });

  it("s-35be a project flume.yaml does not name", () => {
    const before = commits();
    for (const args of SCOPED) {
      const r = flume("proj", ...args, "--project", "nope");
      expect([r.status, r.stdout, r.stderr], args.join(" ")).toEqual([
        1,
        "",
        "flume: no project nope in flume.yaml\n",
      ]);
    }
    expect(commits()).toBe(before);
  });

  it("s-c77e a change to the workspace from a project folder", () => {
    // pack commands: the project's pack from its folder, the workspace's with --workspace.
    ok("proj", "pack", "disable", "pp");
    ok("proj", "pack", "enable", "pp");
    expect(flume("proj", "pack", "disable", "pp", "--workspace").status).toBe(1);
    const src = join(top, "cloud-src");
    write(src, { "pack.yaml": "name: cloud\ndescription: d\n" });
    ok("proj", "pack", "install", src, ".", "--force");
    expect(existsSync(flumeRoot("projects/proj/packs/cloud/pack.yaml"))).toBe(true);
    ok("proj", "pack", "update", "cloud", "--force");
    ok("proj", "pack", "remove", "cloud", "--force");
    expect(existsSync(flumeRoot("projects/proj/packs/cloud"))).toBe(false);
    ok("proj", "pack", "install", src, ".", "--force", "--workspace");
    expect(existsSync(flumeRoot("workspace/packs/cloud/pack.yaml"))).toBe(true);
  });

  it("s-72a4 --workspace with --project", () => {
    const before = commits();
    for (const args of [
      ["task", "new", "--area", "misc", "X"],
      ["pack", "install", "--builtin"],
      ["pack", "update", "pp"],
      ["pack", "remove", "pp"],
      ["pack", "enable", "pp"],
      ["pack", "disable", "pp"],
      ["agent", "--name", "a"],
    ]) {
      const r = flume("proj", ...args, "--workspace", "--project", "proj");
      expect(r.status, args.join(" ")).toBe(2);
    }
    expect(commits()).toBe(before);
  });

  it("s-722b every project's records", () => {
    const guides = JSON.parse(ok("proj", "guide", "--all-projects", "--json"));
    expect(guides).toContainEqual({
      project: "proj",
      name: "proj-guide",
      description: "about proj-guide",
    });
    expect(guides).toContainEqual({
      project: "other",
      name: "other-guide",
      description: "about other-guide",
    });
    expect(ok("proj", "guide", "--all-projects")).toMatch(/^PROJECT +NAME +DESCRIPTION/);
    const packs = ok("proj", "pack", "list", "--all-projects");
    expect(packs).toMatch(/^project proj +pp /m);
    expect(packs).toMatch(/^project other +op /m);
    entry("a", "proj");
    entry("b", "other");
    const agents = ok("proj", "agent", "list", "--all-projects");
    expect(agents).toMatch(/^a /m);
    expect(agents).toMatch(/^b /m);
  });

  it("s-c992 agent list in a project folder", () => {
    entry("a", "proj");
    entry("b", "other");
    const names = (at: string, ...args: string[]) =>
      (JSON.parse(ok(at, "agent", "list", "--json", ...args)) as { name: string }[])
        .map((e) => e.name)
        .filter((n) => n === "a" || n === "b");
    expect(names("proj")).toEqual(["a"]);
    expect(names("proj", "--project", "other")).toEqual(["b"]);
    expect(names(".")).toEqual(["a", "b"]);
  });

  it("s-e9d9 --all-projects with --project", () => {
    for (const args of [["guide"], ["pack", "list"], ["agent", "list"]])
      expect(flume("proj", ...args, "--all-projects", "--project", "proj").status).toBe(2);
    expect(flume("proj", "guide", "proj-guide", "--all-projects").status).toBe(2);
  });

  it("s-ec37 help of every command states the default", () => {
    const paths = new Set(
      SCOPED.map((a) =>
        a
          .slice(0, ["task", "pack", "workflow"].includes(a[0] as string) ? 2 : 1)
          .concat(
            a[0] === "agent" && ["list", "roles"].includes(a[1] as string) ? [a[1] as string] : [],
          )
          .join(" "),
      ),
    );
    for (const path of paths) {
      const text = ok(".", ...path.split(" "), "--help").replace(/\s+/g, " ");
      expect(text, path).toContain("--project");
      expect(text, path).toMatch(/project whose folder you are in|In a project's folder/);
    }
  });
});
