import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { listGuides } from "../src/core/guides.ts";
import { register } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
};
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const flume = (d: string, ...args: string[]) =>
  spawnSync("node", [bin, ...args], { cwd: d, encoding: "utf8", env });
const git = (d: string, ...a: string[]) =>
  execFileSync("git", a, { cwd: d, env, encoding: "utf8" }).trim();
const count = (d: string) => Number(git(d, "rev-list", "--count", "HEAD"));

/** A committed workspace (flume init) with the given files under flume/. */
function workspace(files: Record<string, string>): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-packs-")));
  dirs.push(d);
  git(d, "init", "-q", "-b", "main");
  flume(d, "init");
  register(d, "web");
  for (const [rel, text] of Object.entries(files)) {
    const f = join(d, "flume", rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
  git(d, "add", "-A");
  git(d, "commit", "-qm", "files");
  return d;
}

const wf = (section: string, text: string) => `# Flume workflow\n\n## ${section} @add\n\n${text}\n`;
const over = (section: string, text: string) => `# Flume workflow\n\n## ${section}\n\n${text}\n`;
const yamlOf = (...entries: string[]) => `packs:\n${entries.map((e) => `  - ${e}`).join("\n")}\n`;

describe("packs as layers", () => {
  it("s-7d12 packs merge in order", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: one", "name: two"),
      "workspace/packs/one/workflows/standard/workflow.md": wf("Alpha", "from one"),
      "workspace/packs/two/workflows/standard/workflow.md": `# Flume workflow\n\n## Alpha\n\nfrom two\n\n## Beta @add\n\npack beta\n`,
      "workspace/workflows/standard/workflow.md": over("Beta", "from workspace"),
      "projects/web/packs/packs.yaml": yamlOf("name: webpack"),
      "projects/web/packs/webpack/workflows/standard/workflow.md": over("Alpha", "from web pack"),
    });
    const ws = flume(d, "workflow", "show", "standard");
    expect(ws.status).toBe(0);
    expect(ws.stdout).toContain("## Alpha\n\nfrom two");
    expect(ws.stdout).toContain("## Beta\n\nfrom workspace");
    expect(ws.stdout).not.toContain("pack beta");
    const web = flume(d, "workflow", "show", "standard", "--project", "web");
    expect(web.status).toBe(0);
    expect(web.stdout).toContain("## Alpha\n\nfrom web pack");
    expect(web.stdout).toContain("## Beta\n\nfrom workspace");
  });

  it("s-1b6c a disabled, unlisted or folderless pack is not read", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: off\n    enabled: false", "name: gone"),
      "workspace/packs/off/workflows/standard/workflow.md": wf("Off", "off text"),
      "workspace/packs/loose/workflows/standard/workflow.md": wf("Loose", "loose text"),
    });
    const r = flume(d, "workflow", "show", "standard");
    expect(r.status).toBe(0);
    expect(r.stdout).not.toContain("off text");
    expect(r.stdout).not.toContain("loose text");
  });

  it("s-a94e a pack's guide", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: k8s"),
      "workspace/packs/k8s/guides/kubectl.md":
        "---\nname: kubectl\ndescription: use kubectl\n---\n# Kubectl\n\nRun it.\n",
    });
    const r = flume(d, "guide", "kubectl", "--layers");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("Run it.");
    expect(listGuides(d, "").map((g) => g.name)).toContain("kubectl");
  });
});

describe("checking packs", () => {
  it("s-e425 each pack problem", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: gone", "name: bad"),
      "workspace/packs/loose/workflows/standard/workflow.md": wf("Loose", "x"),
      "workspace/packs/bad/workflows/standard/workflow.md": over("Nothing", "matches nothing"),
    });
    const r = flume(d, "check");
    expect(r.status).toBe(1);
    const lines = r.stdout.trim().split("\n");
    expect(lines).toHaveLength(3);
    expect(r.stdout).toContain(
      "flume/workspace/packs/packs.yaml: pack 'gone' is listed but has no folder",
    );
    expect(r.stdout).toContain("flume/workspace/packs/loose: pack folder is not listed");
    expect(r.stdout).toContain("flume/workspace/packs/bad/workflows/standard/workflow.md:");
  });

  it("s-e8d1 valid packs pass", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: a", "name: b\n    enabled: false"),
      "workspace/packs/a/workflows/standard/workflow.md": wf("A", "x"),
      "workspace/packs/b/workflows/standard/workflow.md": wf("B", "y"),
    });
    const r = flume(d, "check");
    expect(r.stdout).toBe("");
    expect(r.status).toBe(0);
  });
});

const LISTED = {
  "workspace/packs/packs.yaml": `# Later packs override earlier ones.
packs:
  - name: kubeflow
    source: https://example.com/k8s
    version: 1.4.0
  - name: spare
    enabled: false
  - name: gone
`,
  "workspace/packs/kubeflow/workflows/standard/workflow.md": wf("K", "k"),
  "workspace/packs/spare/workflows/standard/workflow.md": wf("S", "s"),
  "workspace/packs/loose/workflows/standard/workflow.md": wf("L", "l"),
};

describe("pack list, enable and disable", () => {
  it("s-4e77 list with a disabled and an unlisted pack", () => {
    const d = workspace(LISTED);
    const t = flume(d, "pack", "list");
    expect(t.status).toBe(0);
    const [header, ...lines] = t.stdout.trim().split("\n");
    expect(header).toMatch(/^LAYER +NAME +STATE +SOURCE +VERSION +NOTE$/);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe("workspace  kubeflow  enabled   https://example.com/k8s  1.4.0");
    expect(lines[1]).toMatch(/ spare +disabled/);
    expect(lines[2]).toContain("gone");
    expect(lines[2]).toContain("folder is missing");
    expect(lines[3]).toMatch(/ loose +disabled/);
    expect(lines[3]).toContain("not listed");
    const j = JSON.parse(flume(d, "pack", "list", "--json").stdout);
    expect(
      j.map((r: { name: string; enabled: boolean; status: string }) => [
        r.name,
        r.enabled,
        r.status,
      ]),
    ).toEqual([
      ["kubeflow", true, "ok"],
      ["spare", false, "ok"],
      ["gone", true, "missing"],
      ["loose", false, "unlisted"],
    ]);
    expect(j[0].version).toBe("1.4.0");
  });

  it("s-9a30 list for a project", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: base"),
      "workspace/packs/base/workflows/standard/workflow.md": wf("A", "a"),
      "projects/web/packs/packs.yaml": yamlOf("name: webonly"),
      "projects/web/packs/webonly/workflows/standard/workflow.md": wf("B", "b"),
    });
    const ws = flume(d, "pack", "list", "--no-header").stdout.trim().split("\n");
    expect(ws).toHaveLength(1);
    const both = flume(d, "pack", "list", "--project", "web", "--no-header")
      .stdout.trim()
      .split("\n");
    expect(both).toHaveLength(2);
    expect(both[0]).toMatch(/^workspace +base +enabled/);
    expect(both[1]).toMatch(/^project web +webonly +enabled/);
    expect(flume(d, "pack", "list", "--project", "a/b").status).toBe(2);
  });

  it("s-58b8 list with no header and empty", () => {
    const d = workspace({ "workspace/packs/packs.yaml": "packs: []\n" });
    const t = flume(d, "pack", "list");
    expect([t.status, t.stdout]).toEqual([0, "LAYER  NAME  STATE  SOURCE  VERSION  NOTE\n"]);
    const bare = flume(d, "pack", "list", "--no-header");
    expect([bare.status, bare.stdout]).toEqual([0, ""]);
  });

  it("s-d2f5 disable and enable", () => {
    const d = workspace(LISTED);
    const n = count(d);
    expect(flume(d, "pack", "disable", "kubeflow").status).toBe(0);
    expect(count(d)).toBe(n + 1);
    expect(JSON.parse(flume(d, "pack", "list", "--json").stdout)[0].enabled).toBe(false);
    const file = join(d, "flume/workspace/packs/packs.yaml");
    expect(readFileSync(file, "utf8")).toContain("# Later packs override earlier ones.");
    expect(flume(d, "pack", "enable", "kubeflow").status).toBe(0);
    expect(count(d)).toBe(n + 2);
    expect(JSON.parse(flume(d, "pack", "list", "--json").stdout)[0].enabled).toBe(true);
    expect(readFileSync(file, "utf8")).toBe(LISTED["workspace/packs/packs.yaml"]);
    expect(git(d, "status", "--porcelain")).toBe("");
  });

  it("s-3b19 already in that state, or unknown", () => {
    const d = workspace(LISTED);
    const n = count(d);
    expect(flume(d, "pack", "enable", "kubeflow").status).toBe(0);
    const r = flume(d, "pack", "disable", "nope");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("nope");
    expect(count(d)).toBe(n);
  });

  it("s-6e48 a project's pack", () => {
    const d = workspace({
      "workspace/packs/packs.yaml": yamlOf("name: same"),
      "workspace/packs/same/workflows/standard/workflow.md": wf("A", "a"),
      "projects/web/packs/packs.yaml": yamlOf("name: same"),
      "projects/web/packs/same/workflows/standard/workflow.md": wf("B", "b"),
    });
    expect(flume(d, "pack", "disable", "same", "--project", "web").status).toBe(0);
    const j = JSON.parse(flume(d, "pack", "list", "--project", "web", "--json").stdout);
    expect(j.map((r: { layer: string; enabled: boolean }) => [r.layer, r.enabled])).toEqual([
      ["workspace", true],
      ["project web", false],
    ]);
  });
});
