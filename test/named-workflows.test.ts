import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
// The daemon looks agents up in the home folder: not in this computer's own.
const home = realpathSync(mkdtempSync(join(tmpdir(), "flume-named-home-")));
const env = {
  ...process.env,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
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

const flume = (cwd: string, ...args: string[]) =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env });

const put = (repo: string, file: string, text: string) => {
  mkdirSync(dirname(join(repo, file)), { recursive: true });
  writeFileSync(join(repo, file), text);
};

const workflow = (name: string, body: string, description = "mine") =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}`;

/** A set up repository holding `files`, whose flume.yaml has `yaml` after its dir. */
function project(yaml: string, files: Record<string, string> = {}): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-named-")));
  dirs.push(d);
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: d, env });
  expect(flume(d, "init").status).toBe(0);
  put(d, "flume.yaml", `dir: flume\n${yaml}`);
  for (const [file, text] of Object.entries(files)) put(d, `flume/${file}`, text);
  return d;
}

async function serve(d: string): Promise<void> {
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
}

const prime = (d: string, name?: string) =>
  flume(d, "prime", "--name", "a", ...(name ? ["--project", name] : []));
const element = (text: string, tag: string) =>
  new RegExp(`<${tag}(?: name="[^"]*")?>\\n([\\s\\S]*?)\\n</${tag}>`).exec(text)?.[1] ?? "";

/** What an agent gets that claims `id`, or a new task of project `name`. */
const claim = (d: string, name?: string, id = task(d, name)) =>
  spawnSync("node", [bin, "task", "claim", id], {
    cwd: d,
    encoding: "utf8",
    env: { ...env, AGENT_NAME: "scout" },
  });
const task = (d: string, name?: string, kind = "feature") =>
  flume(
    d,
    "task",
    "new",
    "x",
    "--area",
    "misc",
    "--kind",
    kind,
    ...(name ? ["--project", name] : []),
  ).stdout.trim();
/** The workflow a new task of `kind` in project `name` follows once an agent claims it. */
const followed = (d: string, kind: string, name?: string): string => {
  const r = claim(d, name, task(d, name, kind));
  expect(r.status, r.stderr).toBe(0);
  return /^<workflow name="([^"]+)">/.exec(r.stdout)?.[1] ?? "";
};

const holder = (d: string, id: string): string =>
  JSON.parse(flume(d, "task", "show", id, "--json").stdout).assignee ?? "";

const LIGHT = "its last step closes it.";
const STANDARD = "## The human is in control";
const NONE = "This workflow has no steps.";

const projects = (entries: Record<string, string>) =>
  `projects:\n${Object.entries(entries)
    .map(([n, v]) => `  ${n}:\n    workflows: ${v}\n`)
    .join("")}`;

describe("named workflows", () => {
  it("s-3343 a project follows light", async () => {
    const d = project(projects({ web: "{ default: [light] }" }), {
      "workspace/workspace.md": "# Workspace\n\nFILEBUGS\n",
    });
    await serve(d);
    const web = claim(d, "web");
    expect(web.status, web.stderr).toBe(0);
    expect(element(web.stdout, "workflow")).toContain(LIGHT);
    expect(element(web.stdout, "workflow")).not.toContain(STANDARD);
    expect(element(web.stdout, "workflow")).not.toContain("description:");
    expect(element(claim(d).stdout, "workflow")).toContain(STANDARD);
    for (const { stdout: out } of [prime(d, "web"), prime(d)]) {
      expect(element(out, "flume_orientation")).toContain("# Using flume");
      expect(element(out, "workspace")).toContain("FILEBUGS");
    }
  });

  it("s-a0b4 the workspace's choice, replaced by a project", async () => {
    const d = project(
      `workflows:\n  default: [none]\n${projects({ web: "{ default: [standard, light] }" })}`,
    );
    await serve(d);
    expect(element(claim(d).stdout, "workflow")).toContain(NONE);
    expect(element(claim(d, "web").stdout, "workflow")).toContain(STANDARD);
  });

  it("s-d868 another workflow by configuration alone", async () => {
    const d = project("workflows:\n  default: [standard]\n");
    await serve(d);
    const [before, after] = [task(d), task(d)];
    const first = claim(d, undefined, before);
    expect(first.stdout, first.stderr).toContain('<workflow name="standard">');
    put(d, "flume.yaml", "dir: flume\nworkflows:\n  default: [light]\n");
    const got = claim(d, undefined, after);
    expect(got.stdout, got.stderr).toContain('<workflow name="light">');
    expect(got.stdout).toContain("is at step proposal (workflow light)");
    expect(claim(d, undefined, before).stdout).toContain('<workflow name="standard">');
  });

  it("s-2d91 a workflow for one kind", async () => {
    const d = project(projects({ web: "{ default: [standard], kinds: { bug: light } }" }));
    await serve(d);
    expect(followed(d, "docs", "web")).toBe("standard");
    expect(followed(d, "bug", "web")).toBe("light");
    const check = flume(d, "check");
    expect([check.status, check.stdout]).toEqual([0, ""]);
  });

  it("s-4b6e the workspace's kind before the project's default", async () => {
    const d = project(
      `workflows:\n  kinds: { research: none }\n${projects({ web: "{ default: [light] }" })}`,
    );
    await serve(d);
    expect(followed(d, "research", "web")).toBe("none");
    expect(followed(d, "feature", "web")).toBe("light");
  });

  it("s-6618 the project's kind before the workspace's", async () => {
    const d = project(
      `workflows:\n  kinds: { research: none, bug: light }\n${projects({
        web: "{ kinds: { research: light } }",
        docs: "{}",
      })}`,
    );
    await serve(d);
    expect(followed(d, "research", "web")).toBe("light");
    expect(followed(d, "bug", "web")).toBe("light");
    expect(followed(d, "research", "docs")).toBe("none");
  });

  it("s-fd1b no workflow named for a kind", async () => {
    const d = project("workflows:\n  default: [light]\n");
    await serve(d);
    for (const kind of ["feature", "bug", "chore", "docs", "research"])
      expect(followed(d, kind), kind).toBe("light");
  });

  it("s-3ab6 a workspace changes a built-in workflow and adds its own", async () => {
    const d = project(projects({ web: "{ default: [light] }", docs: "{ default: [review] }" }), {
      "workspace/workflows/light/workflow.md": workflow(
        "light",
        "# Flume workflow\n\n## Working a task @append\n\nEXTRA\n",
      ),
      "workspace/workflows/review/workflow.md": workflow("review", "# Review\n\nREVIEWTEXT\n"),
    });
    await serve(d);
    const web = element(claim(d, "web").stdout, "workflow");
    expect(web).toContain(LIGHT);
    expect(web).toContain("EXTRA");
    expect(element(claim(d, "docs").stdout, "workflow")).toContain("REVIEWTEXT");
    const check = flume(d, "check");
    expect(check.status, check.stdout).toBe(0);
  });

  it("s-9650 bad front matter", async () => {
    const d = project("workflows:\n  default: [review]\n", {
      "workspace/workflows/review/workflow.md": workflow("other", "# Review\n\ntext\n"),
    });
    await serve(d);
    const check = flume(d, "check");
    expect(check.status).toBe(1);
    const primed = prime(d);
    expect(primed.status, primed.stderr).toBe(0);
    expect(primed.stdout).toContain("<flume_orientation>");
    const id = task(d);
    const claimed = claim(d, undefined, id);
    expect(claimed.status, claimed.stderr).toBe(0);
    expect(holder(d, id)).toBe("scout");
    for (const said of [check.stdout, claimed.stderr]) {
      expect(said).toContain("workflows/review/workflow.md");
      expect(said).toContain("front matter name other");
    }
  });

  it("s-0207 a project changes one section of a workflow", async () => {
    const d = project("workflows:\n  default: [light]\nprojects:\n  web: {}\n  docs: {}\n", {
      "projects/web/workflows/light/workflow.md":
        "# Flume workflow\n\n## Working a task\n\nWEBSTEPS\n",
    });
    await serve(d);
    const got = claim(d, "web");
    const web = got.stdout;
    expect(web, got.stderr).toContain("WEBSTEPS");
    expect(web).not.toContain(LIGHT);
    const docs = claim(d, "docs").stdout;
    expect(docs).toContain(LIGHT);
    expect(docs).not.toContain("WEBSTEPS");
    const check = flume(d, "check");
    expect(check.status, check.stdout).toBe(0);
  });

  it("s-4115 a file in the old form is not read and check names it", async () => {
    const d = project("projects:\n  web: {}\n", {
      "workspace/workflow.md": "# Flume workflow\n\n## Mine @add\n\nOLDTOP\n",
      "projects/web/packs/p/workflows/light.md": workflow("light", "# Flume workflow\n\nx\n"),
      "projects/web/packs/packs.yaml": "packs:\n  - name: p\n",
    });
    await serve(d);
    const claimed = claim(d, "web");
    expect(claimed.status, claimed.stderr).toBe(0);
    expect(element(claimed.stdout, "workflow")).toContain(STANDARD);
    expect(claimed.stdout).not.toContain("OLDTOP");
    const check = flume(d, "check");
    expect(check.status).toBe(1);
    expect(check.stdout).toContain("flume/workspace/workflow.md");
    expect(check.stdout).toContain("move it to flume/workspace/workflows/standard/workflow.md");
    expect(check.stdout).toContain("flume/projects/web/packs/p/workflows/light.md");
    expect(check.stdout).toContain("flume/projects/web/packs/p/workflows/light/workflow.md");
  });

  it("s-3191 check reports a folder that is no workflow", () => {
    const d = project("projects:\n  web: {}\n  docs: {}\n", {
      "workspace/workflows/review/workflow.yaml": "steps: {}\n",
      "projects/web/packs/p/workflows/audit/instructions/plan.md": "# plan\n\nX\n",
      "projects/web/packs/packs.yaml": "packs:\n  - name: p\n",
      "projects/docs/workflows/audit/workflow.md": workflow("audit", "# Audit\n\nx\n"),
    });
    const check = flume(d, "check");
    expect(check.status).toBe(1);
    const lines = check.stdout.trim().split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^flume\/workspace\/workflows\/review: .*needs a workflow\.md$/);
    expect(lines[1]).toMatch(
      /^flume\/projects\/web\/packs\/p\/workflows\/audit: .*needs a workflow\.md$/,
    );
  });

  it("s-98e6 check does not report a folder that overlays part of a workflow", () => {
    const d = project("projects:\n  web: {}\n", {
      "projects/web/workflows/light/templates/body.md": "# Proposal\n\nx\n",
      "workspace/workflows/review/instructions/draft.md": "# draft\n\nX\n",
      "projects/web/workflows/review/workflow.md": workflow("review", "# Review\n\nx\n"),
      "projects/web/workflows/review/workflow.yaml": "steps:\n  draft:\n",
    });
    const check = flume(d, "check");
    expect(check.stdout).toBe("");
    expect(check.status, check.stderr).toBe(0);
  });

  it("s-34e2 check flags an unknown name", async () => {
    const d = project(
      `workflows:\n  default: [standard, bogus]\n${projects({ web: "{ default: [nothing] }" })}`,
    );
    await serve(d);
    const check = flume(d, "check");
    expect(check.status).toBe(1);
    expect(check.stdout).toContain("flume.yaml: workflows.default: no workflow named 'bogus'");
    expect(check.stdout).toContain(
      "flume.yaml: projects.web.workflows.default: no workflow named 'nothing'",
    );
    expect(prime(d, "web").status).toBe(0);
    expect(claim(d).status).toBe(0);
    const id = task(d, "web");
    const web = claim(d, undefined, id);
    expect([web.status, web.stdout]).toEqual([1, ""]);
    expect(web.stderr).toContain("no workflow named 'nothing'");
    expect(holder(d, id)).toBe("");
  });

  it("s-50ee a malformed entry", async () => {
    const d = project("workflows:\n  default: light\n");
    await serve(d);
    expect(prime(d).status).toBe(0);
    for (const r of [flume(d, "check"), claim(d)]) {
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain("flume.yaml: workflows.default must be a list");
    }
  });

  it("s-d4f1 wrong kinds and names are reported", () => {
    const d = project(
      `workflows:\n  kinds:\n    bugs: light\n    epic: light\n    docs:\n${projects({
        web: "{ kinds: { bug: x } }",
      })}`,
    );
    const check = flume(d, "check");
    expect(check.status).toBe(1);
    for (const says of [
      "flume.yaml: workflows.kinds.bugs: no kind 'bugs'; the kinds are feature, bug, chore, docs, research\n",
      "flume.yaml: workflows.kinds.epic: an epic has no workflow",
      "flume.yaml: workflows.kinds.docs must be",
      "flume.yaml: projects.web.workflows.kinds.bug: no workflow named 'x'\n",
    ])
      expect(check.stdout).toContain(says);
  });

  it("s-ffc6 a wrong name stops only its own kind", async () => {
    const d = project("workflows:\n  kinds: { bug: x }\n");
    await serve(d);
    const id = task(d, undefined, "bug");
    const bug = claim(d, undefined, id);
    expect([bug.status, bug.stdout]).toEqual([1, ""]);
    expect(bug.stderr).toContain("no workflow named 'x'");
    expect(holder(d, id)).toBe("");
    expect(followed(d, "feature")).toBe("standard");
  });

  it("s-bb8a a wrong kind stops every task the entry applies to", async () => {
    const d = project(
      `${projects({ web: "{ kinds: { bugs: light } }", docs: "{ kinds: [light] }" })}  api: {}\n`,
    );
    await serve(d);
    for (const [name, says] of [
      ["web", "projects.web.workflows.kinds.bugs"],
      ["docs", "projects.docs.workflows.kinds"],
    ] as const) {
      const r = claim(d, name);
      expect([r.status, r.stdout]).toEqual([1, ""]);
      expect(r.stderr).toContain(`flume.yaml: ${says}`);
    }
    expect(followed(d, "feature", "api")).toBe("standard");
  });

  it("s-b500 a chosen workflow needs no kinds", async () => {
    const d = project("workflows:\n  kinds: [light]\n");
    await serve(d);
    const id = task(d);
    expect(flume(d, "task", "update", id, "workflow", "light").status).toBe(0);
    const r = claim(d, undefined, id);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('<workflow name="light">');
  });

  it("s-4d4c the choice and the available workflows", () => {
    const d = project(projects({ web: "{ default: [light, review] }" }), {
      "workspace/workflows/review/workflow.md": workflow(
        "review",
        "# Review\n\ntext\n",
        "read it first",
      ),
    });
    const web = flume(d, "workflow", "--project", "web");
    expect(web.status, web.stderr).toBe(0);
    expect(web.stdout).toMatch(/^NAME +CHOICE +DESCRIPTION\n/);
    expect(web.stdout).toMatch(/^light +default +\S/m);
    expect(web.stdout).toMatch(/^review +listed +read it first$/m);
    const json = JSON.parse(flume(d, "workflow", "--project", "web", "--json").stdout);
    expect(json.project).toBe("web");
    expect(json.workflows).toEqual({ default: ["light", "review"], kinds: {} });
    expect(json.available.map((w: { name: string }) => w.name)).toEqual([
      "standard",
      "light",
      "none",
      "review",
    ]);
    const workspace = flume(d, "workflow", "show");
    expect(workspace.stdout).toMatch(/^standard +default +\S/m);
    expect(web.stdout + workspace.stdout).not.toContain("KINDS");
  });

  it("s-0501 the workflow of each kind", () => {
    const d = project(
      `workflows:\n  kinds: { bug: light, research: none }\n${projects({
        web: "{ kinds: { docs: light, chore: x } }",
      })}`,
    );
    const web = flume(d, "workflow", "--project", "web");
    expect(web.status, web.stderr).toBe(0);
    expect(web.stdout).toMatch(/^NAME +CHOICE +KINDS +DESCRIPTION\n/);
    expect(web.stdout).toMatch(/^light +bug, docs +\S/m);
    expect(web.stdout).toMatch(/^none +research +\S/m);
    expect(web.stdout).toMatch(/^x +chore +no such workflow/m);
    const json = JSON.parse(flume(d, "workflow", "--project", "web", "--json").stdout);
    expect(json.workflows).toEqual({
      default: ["standard"],
      kinds: { bug: "light", chore: "x", docs: "light", research: "none" },
    });
  });

  /** What `flume workflow show` prints with `args`, which must succeed. */
  const shown = (d: string, ...args: string[]) => {
    const r = flume(d, "workflow", "show", ...args);
    expect(r.status, r.stderr).toBe(0);
    return r.stdout;
  };

  it("s-bf22 the text of a changed workflow that is not the default", () => {
    const file = "projects/web/workflows/light/workflow.md";
    const d = project("workflows:\n  default: [standard]\nprojects:\n  web: {}\n", {
      [file]: "# Flume workflow\n\n## Working a task\n\nWEBSTEPS\n",
    });
    const web = shown(d, "light", "--project", "web");
    expect(web).toContain("<!-- from: flume's own base/workflows/light/workflow.md -->\n# Flume");
    expect(web).toContain(`<!-- from: flume/${file} -->\n## Working a task\n\nWEBSTEPS\n`);
    expect(web).not.toContain(STANDARD);
    const json = JSON.parse(shown(d, "light", "--project", "web", "--json"));
    expect(json.name).toBe("Flume workflow");
    const section = json.children.find((c: { name: string }) => c.name === "Working a task");
    expect(section).toMatchObject({ text: "WEBSTEPS", sources: [`flume/${file}`] });
    const other = shown(d, "light");
    expect(other).toContain("## Working a task");
    expect(other).not.toContain("WEBSTEPS");
  });

  it("s-2bd8 what flume workflow show is for", () => {
    const d = project("");
    for (const text of [shown(d, "--help"), flume(d, "help", "layers").stdout]) {
      const words = text.replace(/\s+/g, " ");
      expect(words).toContain("for writing and checking workflows");
      expect(words).toContain("an agent gets its workflow with its task");
    }
  });

  it("s-a11e only one step", () => {
    const file = "projects/web/workflows/light/instructions/code.md";
    const d = project("workflows:\n  default: [standard]\nprojects:\n  web: {}\n", {
      [file]: "# Code @append\n\nWEBCODE\n",
    });
    const args = ["light", "--step", "code", "--project", "web"];
    const text = shown(d, ...args);
    expect(text).toMatch(
      /^<!-- from: flume's own base\/workflows\/light\/instructions\/code\.md, /,
    );
    expect(text).toContain(`flume/${file} -->\n# Code\n`);
    expect(text).toContain("WEBCODE");
    expect(text).not.toContain("# Flume workflow");
    expect(text.match(/^# /gm)).toHaveLength(1);
    const json = JSON.parse(shown(d, ...args, "--json"));
    expect(json.name).toBe("Code");
    expect(json.sources).toContain(`flume/${file}`);
  });

  it("s-85db only one template", () => {
    const d = project("workflows:\n  default: [standard]\n", {
      "workspace/templates/body.md": "# Body\n\nSHARED\n",
      "workspace/templates/notes.md": "# Notes\n\nNOTES\n",
    });
    const body = shown(d, "light", "--template", "body");
    expect(body).toContain("<!-- from: flume's own base/workflows/light/templates/body.md -->");
    expect(body).not.toContain("SHARED");
    const notes = shown(d, "light", "--template", "notes");
    expect(notes).toBe("<!-- from: flume/workspace/templates/notes.md -->\n# Notes\n\nNOTES\n");
  });

  it("s-981d refused requests to show a workflow", () => {
    const d = project("", {
      "workspace/workflows/review/workflow.md": workflow("review", "# Review\n\ntext\n"),
      "workspace/workflows/review/workflow.yaml": "steps:\n  draft:\n  ship: { needs: [draft] }\n",
      "workspace/workflows/review/instructions/draft.md": "# draft\n\nX\n",
    });
    const cases: [string[], string][] = [
      [["nope"], "the workflows are standard, light, none, review"],
      [["review", "--step", "nope"], "its steps are draft, ship"],
      [["review", "--step", "ship"], "workflows/review/instructions/ship.md"],
      [["review", "--template", "nope"], "templates/nope.md"],
      [["review", "--step", "draft", "--template", "body"], "not both"],
      [["--step", "draft"], "need the name of a workflow"],
      [["--template", "body"], "need the name of a workflow"],
    ];
    for (const [args, says] of cases) {
      const r = flume(d, "workflow", "show", ...args);
      expect([r.status, r.stdout], args.join(" ")).toEqual([1, ""]);
      expect(r.stderr).toContain(says);
    }
  });

  it("s-dd96 standard has its own body template", async () => {
    const d = project("workflows:\n  default: [standard]\n", {
      "workspace/templates/body.md": "# Body\n\nSHARED\n",
    });
    await serve(d);
    const r = flume(d, "task", "template", "body");
    expect(r.status, r.stderr).toBe(0);
    for (const h of [
      "Why",
      "What changes",
      "Not included",
      "Technical considerations",
      "Questions",
      "Ask",
    ])
      expect(r.stdout).toContain(`## ${h}\n`);
    expect(r.stdout).not.toContain("SHARED");
  });
});
