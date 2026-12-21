import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { register } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
};

let d = "";
let pid = 0;
const flume = (...args: string[]) =>
  spawnSync("node", [bin, ...args], { cwd: d, encoding: "utf8", env });
const put = (rel: string, text: string) => {
  const f = join(d, "flume", rel);
  mkdirSync(join(f, ".."), { recursive: true });
  writeFileSync(f, text);
};
const guideFile = (name: string) =>
  `---\nname: ${name}\ndescription: about ${name}\n---\n# Flume guide\n\nTEXT-${name}\n`;
const yamlOf = (...entries: string[]) => `packs:\n${entries.map((e) => `  - ${e}`).join("\n")}\n`;

beforeAll(async () => {
  d = realpathSync(mkdtempSync(join(tmpdir(), "flume-packfiles-")));
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: d, env });
  flume("init");
  register(d, "web");
  put("workspace/packs/packs.yaml", yamlOf("name: wp", "name: off\n    enabled: false"));
  put("workspace/packs/wp/guides/kubectl.md", guideFile("kubectl"));
  put("workspace/packs/wp/roles/zed.md", "# Zed\n\nZED-ROLE\n");
  put("workspace/packs/wp/templates/risks.md", "# Risks\n\nRISKS-TEMPLATE\n");
  put("workspace/packs/off/guides/old.md", guideFile("old"));
  put("workspace/packs/off/roles/ghost.md", "# Ghost\n\nGHOST\n");
  put("workspace/packs/off/templates/gone.md", "# Gone\n\nGONE\n");
  put("projects/web/packs/packs.yaml", yamlOf("name: pp"));
  put("projects/web/packs/pp/guides/deploy.md", guideFile("deploy"));
  put("projects/web/packs/pp/roles/lead.md", "# Lead\n\nLEAD-ROLE\n");
  put("projects/web/packs/pp/templates/notes.md", "# Notes\n\nNOTES-TEMPLATE\n");
  execFileSync("git", ["add", "-A"], { cwd: d, env });
  execFileSync("git", ["commit", "-qm", "files"], { cwd: d, env });
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  pid = child.pid as number;
  await serveAddress(child);
});
afterAll(() => {
  try {
    process.kill(pid);
  } catch {}
  rmSync(d, { recursive: true, force: true });
});

describe("a pack's files are found by every command", () => {
  it("s-4d10 files only a workspace pack has", () => {
    const list = flume("guide");
    expect(list.status).toBe(0);
    expect(list.stdout).toMatch(/^kubectl +about kubectl$/m);
    expect(
      JSON.parse(flume("guide", "--json").stdout).map((g: { name: string }) => g.name),
    ).toEqual(["kubectl"]);
    const g = flume("guide", "kubectl");
    expect(g.status).toBe(0);
    expect(g.stdout).toContain("TEXT-kubectl");
    const p = flume("prime", "--name", "a", "--role", "zed");
    expect(p.status).toBe(0);
    expect(p.stdout).toContain("ZED-ROLE");
    expect(p.stdout).toContain('<guide name="kubectl">');
    const t = flume("task", "template", "risks");
    expect(t.status).toBe(0);
    expect(t.stdout).toContain("RISKS-TEMPLATE");
  });

  it("s-8b27 files only a project pack has", () => {
    const names = (project?: string) =>
      JSON.parse(flume("guide", "--json", ...(project ? ["--project", project] : [])).stdout).map(
        (g: { name: string }) => g.name,
      );
    expect(names("web")).toEqual(["deploy", "kubectl"]);
    expect(names()).not.toContain("deploy");
    const g = flume("guide", "deploy", "--project", "web");
    expect(g.status).toBe(0);
    expect(g.stdout).toContain("TEXT-deploy");
    const p = flume("prime", "--name", "a", "--project", "web", "--role", "lead");
    expect(p.status).toBe(0);
    expect(p.stdout).toContain("LEAD-ROLE");
    expect(p.stdout).toContain('<guide name="deploy">');
    const t = flume("task", "template", "notes", "--project", "web");
    expect(t.status).toBe(0);
    expect(t.stdout).toContain("NOTES-TEMPLATE");
  });

  it("s-c36e a disabled pack's files are found nowhere", () => {
    expect(flume("guide").stdout).not.toContain("old");
    expect(flume("guide", "old").status).toBe(1);
    expect(flume("prime", "--name", "a", "--role", "ghost").status).toBe(1);
    const t = flume("task", "template", "gone");
    expect(t.stdout).not.toContain("GONE");
  });

  it("s-e0b2 a missing guide and a missing role exit 1", () => {
    const g = flume("guide", "nope");
    expect(g.status).toBe(1);
    expect(g.stderr).toContain("flume: no guide named 'nope' (flume guide list shows the guides)");
    expect(g.stdout).toBe("");
    const r = flume("prime", "--name", "a", "--role", "nope");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("flume: no role nope (flume agent roles lists the roles)");
    expect(r.stdout).toBe("");
  });
});
