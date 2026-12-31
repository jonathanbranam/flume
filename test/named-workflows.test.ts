import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
  AGENT_NAME: "",
  CLAUDECODE: "",
  CLAUDE_CODE_SESSION_ID: "",
};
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
  new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`).exec(text)?.[1] ?? "";

const LIGHT = "need no task: just do them.";
const STANDARD = "## The human is in control";
const NONE = "This repo does not follow a set workflow.";

const projects = (entries: Record<string, string>) =>
  `projects:\n${Object.entries(entries)
    .map(([n, v]) => `  ${n}:\n    workflows: ${v}\n`)
    .join("")}`;

describe("named workflows", () => {
  it("s-3343 a project primes with light and keeps orientation and workspace", async () => {
    const d = project(projects({ web: "{ default: [light] }" }), {
      "workspace/workspace.md": "# Workspace\n\nFILEBUGS\n",
    });
    await serve(d);
    const web = prime(d, "web");
    expect(web.status, web.stderr).toBe(0);
    expect(element(web.stdout, "workflow")).toContain(LIGHT);
    expect(element(web.stdout, "workflow")).not.toContain(STANDARD);
    expect(element(web.stdout, "workflow")).not.toContain("description:");
    const other = prime(d);
    expect(element(other.stdout, "workflow")).toContain(STANDARD);
    for (const out of [web.stdout, other.stdout]) {
      expect(element(out, "flume_orientation")).toContain("# Using flume");
      expect(element(out, "workspace")).toContain("FILEBUGS");
    }
    const layers = flume(d, "prime", "--layers", "--project", "web");
    expect(layers.stdout).toContain("<!-- from: flume's own base/workflows/light/workflow.md -->");
  });

  it("s-a0b4 the workspace's choice, replaced by a project", async () => {
    const d = project(
      `workflows:\n  default: [none]\n${projects({ web: "{ default: [standard, light] }" })}`,
    );
    await serve(d);
    expect(element(prime(d).stdout, "workflow")).toContain(NONE);
    expect(element(prime(d, "web").stdout, "workflow")).toContain(STANDARD);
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
    const web = element(prime(d, "web").stdout, "workflow");
    expect(web).toContain(LIGHT);
    expect(web).toContain("EXTRA");
    expect(element(prime(d, "docs").stdout, "workflow")).toContain("REVIEWTEXT");
    const check = flume(d, "check");
    expect(check.status, check.stdout).toBe(0);
  });

  it("s-9650 bad front matter", async () => {
    const d = project("workflows:\n  default: [review]\n", {
      "workspace/workflows/review/workflow.md": workflow("other", "# Review\n\ntext\n"),
    });
    await serve(d);
    for (const r of [flume(d, "check"), prime(d)]) {
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain("workflows/review/workflow.md");
      expect(r.stdout + r.stderr).toContain("front matter name other");
    }
  });

  it("s-0207 a project changes one section of a workflow", async () => {
    const d = project("workflows:\n  default: [light]\nprojects:\n  web: {}\n  docs: {}\n", {
      "projects/web/workflows/light/workflow.md":
        "# Flume workflow\n\n## Working a task\n\nWEBSTEPS\n",
    });
    await serve(d);
    const web = element(prime(d, "web").stdout, "workflow");
    expect(web).toContain("WEBSTEPS");
    expect(web).not.toContain(LIGHT);
    const docs = element(prime(d, "docs").stdout, "workflow");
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
    expect(prime(d, "web").stdout).not.toContain("OLDTOP");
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
    expect(prime(d).status).toBe(0);
    const web = prime(d, "web");
    expect(web.status).toBe(1);
    expect(web.stdout).toBe("");
    expect(web.stderr).toContain("no workflow named 'nothing'");
  });

  it("s-50ee a malformed entry", async () => {
    const d = project("workflows:\n  default: light\n");
    await serve(d);
    for (const r of [flume(d, "check"), prime(d)]) {
      expect(r.status).toBe(1);
      expect(r.stdout + r.stderr).toContain("flume.yaml: workflows.default must be a list");
    }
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
    expect(json.workflows).toEqual({ default: ["light", "review"] });
    expect(json.available.map((w: { name: string }) => w.name)).toEqual([
      "standard",
      "light",
      "none",
      "review",
    ]);
    const workspace = flume(d, "workflow", "show");
    expect(workspace.stdout).toMatch(/^standard +default +\S/m);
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
