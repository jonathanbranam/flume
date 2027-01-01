import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { currentForm, register } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const env = { ...process.env, FLUME_URL: "" };
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

/** A tasks repo with flume's folder (flume/) and the given files under it. */
function repo(files: Record<string, string>): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-layers-")));
  dirs.push(d);
  mkdirSync(join(d, ".flume"));
  writeFileSync(join(d, ".flume", "config.yaml"), "root: .\n");
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: d, env });
  currentForm(d);
  for (const [rel, text] of Object.entries(files)) {
    const f = join(d, "flume", rel);
    mkdirSync(join(f, ".."), { recursive: true });
    writeFileSync(f, text);
  }
  register(d, "acme");
  return d;
}

const flume = (d: string, ...args: string[]) =>
  spawnSync("node", [bin, ...args], { cwd: d, encoding: "utf8", env });

/** The workspace layer adds Extra; the acme project replaces it. */
const OVERRIDE = {
  "workspace/workflows/standard/workflow.md": "# Flume workflow\n\n## Extra @add\n\nBase text.\n",
  "projects/acme/workflows/standard/workflow.md": "# Flume workflow\n\n## Extra\n\nProject text.\n",
};

describe("--layers prints a merged document", () => {
  it("s-0117 a project's override in the layers", () => {
    const d = repo(OVERRIDE);
    const r = flume(d, "workflow", "show", "standard", "--project", "acme");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("## Working a task");
    expect(r.stdout).toContain("## Extra\n\nProject text.");
    expect(r.stdout).not.toContain("Base text.");
    const prime = flume(d, "prime", "--layers", "--project", "acme");
    expect(prime.status).toBe(0);
    expect(prime.stdout).toContain("# Using flume");
    for (const t of ["# Flume workflow", "Project text.", "You are agent"])
      expect(prime.stdout).not.toContain(t);
  });

  it("s-d4a8 each other target prints its document", () => {
    const d = repo({
      "workspace/roles/worker.md": "# Worker\n\nRole text.\n",
      "workspace/workspace.md": "# Workspace\n\nSpace text.\n",
      "workspace/guides/g.md": "---\nname: g\ndescription: a guide\n---\n# G\n\nGuide text.\n",
      "workspace/workflows/standard/templates/body.md": "# Proposal\n\nTemplate text.\n",
      "workspace/first-prompt.md": "# First prompt\n\nFirst text.\n",
    });
    const role = flume(d, "prime", "--layers", "--role", "worker");
    const guide = flume(d, "guide", "g", "--layers");
    const template = flume(d, "task", "template", "body", "--layers");
    expect(role.status).toBe(0);
    const order = ["# Using flume", "Space text.", "Role text."].map((x) => role.stdout.indexOf(x));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    expect(guide.status).toBe(0);
    expect(guide.stdout).toContain("Guide text.");
    expect(template.status).toBe(0);
    expect(template.stdout).toContain("Template text.");
    const first = flume(d, "prime", "--first-prompt", "--layers");
    expect(first.status).toBe(0);
    expect(first.stdout).toContain("First text.");
  });

  it("s-9c6a sources mark each section's file", () => {
    const d = repo(OVERRIDE);
    const r = flume(d, "workflow", "show", "standard", "--project", "acme");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(
      "<!-- from: flume/projects/acme/workflows/standard/workflow.md -->\n## Extra",
    );
    expect(r.stdout).toContain("<!-- from: flume's own base/workflows/standard/workflow.md -->");
  });

  it("s-abcd layers as JSON with each section's sources", () => {
    const d = repo(OVERRIDE);
    const r = flume(d, "workflow", "show", "standard", "--json");
    expect(r.status).toBe(0);
    const root = JSON.parse(r.stdout) as {
      name: string;
      children: { name: string; sources: string[] }[];
    };
    expect(root.name).toBe("Flume workflow");
    const extra = root.children.find((c) => c.name === "Extra");
    expect(extra?.sources).toEqual(["flume/workspace/workflows/standard/workflow.md"]);
    const prime = flume(d, "prime", "--layers", "--json");
    expect(prime.status).toBe(0);
    expect(Object.keys(JSON.parse(prime.stdout))).toEqual(["orientation"]);
  });

  it("s-830d a broken project layer prints file, line and heading and exits 1", () => {
    const d = repo({
      ...OVERRIDE,
      "projects/acme/workflows/standard/workflow.md":
        "# Flume workflow\n\n## Missing\n\nNo such heading below.\n",
    });
    const r = flume(d, "workflow", "show", "standard", "--project", "acme");
    expect(r.status).toBe(1);
    expect(r.stdout).toBe("");
    expect(r.stderr).toContain("flume/projects/acme/workflows/standard/workflow.md: line 3");
    expect(r.stderr).toContain('heading "## Missing"');
  });

  it("s-f7b7 a document no layer has exits 1", () => {
    const d = repo({});
    const r = flume(d, "guide", "nope", "--layers");
    expect(r.status).toBe(1);
    expect(r.stdout).toBe("");
    expect(r.stderr).toContain("guides/nope.md");
  });

  it("s-ce44 a template name that is not plain is refused", () => {
    const d = repo({});
    const r = flume(d, "task", "template", "../escape", "--layers");
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain("../escape");
  });
});
