import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { startableSteps, workflowSteps } from "../src/core/index.ts";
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

/** A set up repository holding `files`, whose flume.yaml has `yaml` after its dir. */
function project(files: Record<string, string>, yaml = ""): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-steps-")));
  dirs.push(d);
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: d, env });
  expect(flume(d, "init").status).toBe(0);
  writeFileSync(join(d, "flume.yaml"), `dir: flume\n${yaml}`);
  for (const [file, text] of Object.entries(files)) {
    const path = join(d, "flume", file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return d;
}

function check(d: string): { status: number | null; problems: string[] } {
  const r = flume(d, "check", "--json");
  const list = JSON.parse(r.stdout) as { path: string; message: string }[];
  return { status: r.status, problems: list.map((p) => `${p.path}: ${p.message}`) };
}

const review = "workspace/workflows/review";
const workflow = "---\nname: review\ndescription: mine\n---\n\n# Review\n\nTEXT\n";
const instructions = (...steps: string[]) =>
  Object.fromEntries(steps.map((s) => [`${review}/instructions/${s}.md`, `# ${s}\n\nDo ${s}.\n`]));
const reviewed = (yaml: string, ...steps: string[]) => ({
  [`${review}/workflow.md`]: workflow,
  [`${review}/workflow.yaml`]: yaml,
  ...instructions(...steps),
});

const branching = `steps:
  draft: { writes: [body] }
  sketch: { needs: [draft] }
  2: { needs: [draft] }
  ship: { needs: [sketch, 2] }
`;

describe("workflow steps", () => {
  it("s-f22a a workflow of its own with a branch passes check", () => {
    const d = project(reviewed(branching, "draft", "sketch", "2", "ship"));
    expect(check(d)).toEqual({ status: 0, problems: [] });

    const steps = workflowSteps(d, "", "review");
    expect(steps.map((s) => s.name)).toEqual(["draft", "sketch", "2", "ship"]);
    expect(steps[0]).toEqual({ name: "draft", needs: [], writes: ["body"] });
    const next = (done: string[]) => startableSteps(steps, done).map((s) => s.name);
    expect(next([])).toEqual(["draft"]);
    expect(next(["draft"])).toEqual(["sketch", "2"]);
    expect(next(["draft", "sketch"])).toEqual(["2"]);
    expect(next(["draft", "sketch", "2"])).toEqual(["ship"]);
  });

  it("s-d5d4 a project replaces the steps, with no complaint about the unused instructions", () => {
    const d = project({
      ...reviewed("steps:\n  draft:\n  ship: { needs: [draft] }\n", "draft", "ship"),
      "projects/web/workflows/review/workflow.yaml": "steps:\n  ship:\n",
    });
    expect(check(d)).toEqual({ status: 0, problems: [] });
    expect(workflowSteps(d, "web", "review").map((s) => s.name)).toEqual(["ship"]);
  });

  it("s-1663 check names a workflow.yaml that is not in the form", () => {
    const bad: [string, string, string][] = [
      ["a", "steps: [", "not YAML"],
      ["b", "stages: {}\n", "unknown key stages"],
      ["c", "steps: [plan]\n", "steps must be a map"],
      ["d", "steps:\n  plan: { after: [x] }\n", "unknown key after"],
      ["e", "steps:\n  plan: { needs: x }\n", "needs must be a list"],
    ];
    const d = project(
      Object.fromEntries(
        bad.flatMap(([n, yaml]) => [
          [`workspace/workflows/${n}/workflow.md`, workflow.replace("review", n)],
          [`workspace/workflows/${n}/workflow.yaml`, yaml],
        ]),
      ),
    );
    const r = check(d);
    expect(r.status).toBe(1);
    expect(r.problems).toHaveLength(bad.length);
    for (const [n, , message] of bad) {
      const file = `flume/workspace/workflows/${n}/workflow.yaml: `;
      expect(r.problems.find((p) => p.startsWith(file))).toContain(message);
    }
  });

  it("s-72c9 check reports a step needed but missing, and a circle", () => {
    const yaml = `steps:
  draft: { needs: [nothing] }
  one: { needs: [two] }
  two: { needs: [one] }
`;
    const d = project(reviewed(yaml, "draft", "one", "two"));
    const r = check(d);
    expect(r.status).toBe(1);
    const file = `flume/${review}/workflow.yaml`;
    expect(r.problems).toEqual([
      `${file}: step draft needs nothing, which is not a step of the workflow`,
      `${file}: steps one, two need each other in a circle`,
    ]);
  });

  it("s-c3dc check reports instructions missing and instructions for no step", () => {
    const d = project({
      ...reviewed("steps:\n  draft:\n  ship:\n", "draft", "typo"),
      "projects/web/workflows/review/instructions/other.md": "# other\n\nX\n",
    });
    const r = check(d);
    expect(r.status).toBe(1);
    expect(r.problems).toHaveLength(3);
    expect(r.problems.join("\n")).toContain("step ship has no instructions");
    expect(r.problems.join("\n")).toContain(`flume/${review}/instructions/typo.md: `);
    expect(r.problems.join("\n")).toContain(
      "flume/projects/web/workflows/review/instructions/other.md: ",
    );
  });

  it("s-446d instructions and workflow templates layer by heading", () => {
    const stray = (title: string) => `# ${title}\n\n## Nowhere\n\nX\n`;
    const d = project({
      ...reviewed("steps:\n  draft:\n", "draft"),
      [`${review}/templates/design.md`]: "# Design\n\nOWN\n",
      "projects/web/workflows/review/instructions/draft.md": stray("draft"),
      "projects/web/workflows/review/templates/design.md": stray("Design"),
    });
    const r = check(d);
    expect(r.status).toBe(1);
    expect(r.problems).toHaveLength(2);
    for (const f of ["instructions/draft.md", "templates/design.md"])
      expect(r.problems.join("\n")).toContain(`flume/projects/web/workflows/review/${f}: line 3`);
  });

  it("s-35df a workflow's own template comes before the shared one", async () => {
    const d = project(
      {
        [`${review}/workflow.md`]: workflow,
        [`${review}/templates/design.md`]: "# Design\n\nOWN\n",
        "workspace/templates/design.md": "# Design @replace\n\nSHARED\n",
      },
      "projects:\n  web:\n    workflows: { default: [review] }\n",
    );
    const child = spawn("node", [bin, "serve"], { cwd: d, env });
    if (child.pid) pids.push(child.pid);
    await serveAddress(child);
    const template = (...args: string[]) => {
      const r = flume(d, "task", "template", ...args);
      expect(r.status, r.stderr).toBe(0);
      return r.stdout;
    };
    for (const layers of [[], ["--layers"]]) {
      const own = template("design", "--project", "web", ...layers);
      expect(own).toContain("OWN");
      expect(own).not.toContain("SHARED");
    }
    expect(template("design")).toContain("SHARED");
    expect(template("spec", "--project", "web")).toContain("Scenario");
  });
});
