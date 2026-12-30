import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { register } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const version = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
};
const dirs: string[] = [];
const tmp = (p: string) => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), p)));
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const flume = (d: string, ...args: string[]) =>
  spawnSync("node", [bin, ...args], {
    cwd: d,
    encoding: "utf8",
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
const git = (d: string, ...a: string[]) =>
  execFileSync("git", a, { cwd: d, env, encoding: "utf8" }).trim();
const count = (d: string) => Number(git(d, "rev-list", "--count", "HEAD"));
const put = (root: string, files: Record<string, string>) => {
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    writeFileSync(join(root, f), text);
  }
};
const pack = (name: string, version = "", extra = "") =>
  `name: ${name}\ndescription: the ${name} pack\n${version ? `version: ${version}\n` : ""}${extra}`;

function workspace(): string {
  const d = tmp("flume-pi-");
  git(d, "init", "-q", "-b", "main");
  flume(d, "init");
  register(d, "web");
  return d;
}

/** A source folder with nested packs. */
function source(): string {
  const s = tmp("flume-src-");
  put(s, {
    "cloud/kubeflow/pack.yaml": pack("kubeflow", "1.0.0"),
    "cloud/kubeflow/guides/pipelines.md": "# Pipelines\n",
    "cloud/kubeflow/inner/pack.yaml": pack("inner"),
    "serving/kserve/pack.yaml": pack("kserve"),
    "serving/kserve/workflows/standard/workflow.md": "# Flume workflow @replace\n\ntext\n",
    "docs/readme.md": "nothing\n",
    "bad/nodesc/pack.yaml": "name: nodesc\n",
  });
  return s;
}

/** A bare repo with pack k at tag v1.0.0 (version 1.0.0) and a newer main (2.0.0). */
function bare(): { url: string; tagCommit: string; mainCommit: string } {
  const w = tmp("flume-gitw-");
  git(w, "init", "-q", "-b", "main");
  put(w, { "k/pack.yaml": pack("k", "1.0.0"), "k/guides/old.md": "old\n" });
  git(w, "add", "-A");
  git(w, "commit", "-qm", "v1");
  git(w, "tag", "v1.0.0");
  const tagCommit = git(w, "rev-parse", "HEAD");
  rmSync(join(w, "k/guides/old.md"));
  put(w, { "k/pack.yaml": pack("k", "2.0.0"), "k/guides/new.md": "new\n" });
  git(w, "add", "-A");
  git(w, "commit", "-qm", "v2");
  const mainCommit = git(w, "rev-parse", "HEAD");
  const b = tmp("flume-bare-");
  git(b, "clone", "-q", "--bare", w, ".");
  return { url: b, tagCommit, mainCommit };
}

describe("pack install, update and remove", { timeout: 60_000 }, () => {
  it("s-f31a lists packs at any depth, not inside a pack", () => {
    const d = workspace();
    const n = count(d);
    const r = flume(d, "pack", "install", source());
    expect(r.status).toBe(0);
    const lines = r.stdout.split("\n").filter(Boolean);
    expect(lines[0]).toMatch(/^PATH +NAME +VERSION +DESCRIPTION$/);
    expect(
      lines.some((l) => /^cloud\/kubeflow +kubeflow +1\.0\.0 +the kubeflow pack$/.test(l)),
    ).toBe(true);
    expect(lines.some((l) => /^serving\/kserve +kserve +the kserve pack$/.test(l))).toBe(true);
    expect(lines.some((l) => l.startsWith("cloud/kubeflow/inner"))).toBe(false);
    expect(lines.some((l) => l.startsWith("docs"))).toBe(false);
    expect(count(d)).toBe(n);
    const refd = flume(d, "pack", "install", source(), "--ref", "x");
    expect(refd.status).toBe(2);
  });

  it("s-9fe9 source listing with no header and empty", () => {
    const d = workspace();
    const none = tmp("flume-nopacks-");
    const empty = flume(d, "pack", "install", none);
    expect([empty.status, empty.stdout]).toEqual([0, "PATH  NAME  VERSION  DESCRIPTION\n"]);
    const nothing = flume(d, "pack", "install", none, "--no-header");
    expect([nothing.status, nothing.stdout]).toEqual([0, ""]);
    const one = tmp("flume-onepack-");
    put(one, { "a/pack.yaml": pack("a") });
    const full = flume(d, "pack", "install", one).stdout.split("\n");
    expect(full).toHaveLength(3);
    const bare = flume(d, "pack", "install", one, "--no-header");
    expect([bare.status, bare.stdout]).toEqual([0, `${full[1]}\n`]);
  });

  it("s-5823 source listing as JSON", () => {
    const d = workspace();
    const one = tmp("flume-jsonpack-");
    put(one, { "a/pack.yaml": pack("a", "2.1.0") });
    const r = flume(d, "pack", "install", one, "--json");
    expect(r.status).toBe(0);
    expect(JSON.parse(r.stdout)).toEqual([
      { path: "a", name: "a", version: "2.1.0", description: "the a pack" },
    ]);
    const none = tmp("flume-jsonnone-");
    const empty = flume(d, "pack", "install", none, "--json", "--no-header");
    expect([empty.status, empty.stdout]).toEqual([0, "[]\n"]);
  });

  it("s-2e12 installs from a local folder", () => {
    const d = workspace();
    const s = source();
    const n = count(d);
    const r = flume(d, "pack", "install", s, "cloud/kubeflow");
    expect(r.status).toBe(0);
    expect(
      readFileSync(join(d, "flume/workspace/packs/kubeflow/guides/pipelines.md"), "utf8"),
    ).toBe("# Pipelines\n");
    const y = readFileSync(join(d, "flume/workspace/packs/packs.yaml"), "utf8");
    expect(y).toContain("name: kubeflow");
    expect(y).toContain(`source: ${s}`);
    expect(y).toContain("path: cloud/kubeflow");
    expect(y).toContain("version: 1.0.0");
    expect(y).not.toMatch(/ref:|commit:/);
    expect(count(d)).toBe(n + 1);
    expect(git(d, "status", "--porcelain")).toBe("");
    for (const w of ["fetching", "using local folder", "copied", "committed"].slice(1))
      expect(r.stdout).toContain(w);
    expect(flume(d, "pack", "list").stdout).toMatch(/ kubeflow +enabled/);
  });

  it("s-2e13 installs from git at a tag", () => {
    const d = workspace();
    const b = bare();
    const r = flume(d, "pack", "install", b.url, "k", "--ref", "v1.0.0");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("fetching");
    expect(existsSync(join(d, "flume/workspace/packs/k/guides/old.md"))).toBe(true);
    const y = readFileSync(join(d, "flume/workspace/packs/packs.yaml"), "utf8");
    expect(y).toContain("ref: v1.0.0");
    expect(y).toContain(`commit: ${b.tagCommit}`);
    expect(y).toContain(`source: ${b.url}`);
  });

  it("s-2e14 installs into a project", () => {
    const d = workspace();
    const r = flume(
      d,
      "pack",
      "install",
      source(),
      "serving/kserve",
      "--force",
      "--project",
      "web",
    );
    expect(r.status).toBe(0);
    expect(existsSync(join(d, "flume/projects/web/packs/kserve/pack.yaml"))).toBe(true);
    expect(existsSync(join(d, "flume/workspace/packs"))).toBe(false);
  });

  it("s-2e15 refuses another source or an unlisted folder", () => {
    const d = workspace();
    expect(flume(d, "pack", "install", source(), "cloud/kubeflow").status).toBe(0);
    const other = tmp("flume-src-");
    put(other, { "x/pack.yaml": pack("kubeflow") });
    put(d, { "flume/workspace/packs/other/pack.yaml": pack("other") });
    git(d, "add", "-A");
    git(d, "commit", "-qm", "unlisted");
    const o2 = tmp("flume-src-");
    put(o2, { "o/pack.yaml": pack("other") });
    const n = count(d);
    for (const [src, p] of [
      [other, "x"],
      [o2, "o"],
    ] as const) {
      const r = flume(d, "pack", "install", src, p, "--force");
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("flume:");
    }
    expect(count(d)).toBe(n);
  });

  it("s-2e16 confirmation is needed, --force gives it", () => {
    const d = workspace();
    const s = source();
    expect(flume(d, "pack", "install", s, "cloud/kubeflow").status).toBe(0);
    const n = count(d);
    for (const p of ["cloud/kubeflow", "serving/kserve"]) {
      const r = flume(d, "pack", "install", s, p);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("--force");
    }
    expect(count(d)).toBe(n);
    put(s, { "cloud/kubeflow/guides/extra.md": "x\n" });
    expect(flume(d, "pack", "install", s, "cloud/kubeflow", "--force").status).toBe(0);
    expect(flume(d, "pack", "install", s, "serving/kserve", "--force").status).toBe(0);
    expect(count(d)).toBe(n + 2);
  });

  it("s-e0eb install and update report a pack in the old form and copy it as it is", () => {
    const d = workspace();
    const s = tmp("flume-oldpack-");
    put(s, { "a/pack.yaml": pack("a"), "a/workflow.md": "# Flume workflow\n" });
    for (const args of [
      ["install", s, "a"],
      ["update", "a", "--force"],
    ]) {
      const r = flume(d, "pack", ...args);
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toMatch(
        /workflow\.md is in the old form.*workflows\/standard\/workflow\.md/,
      );
    }
    expect(readFileSync(join(d, "flume/workspace/packs/a/workflow.md"), "utf8")).toBe(
      "# Flume workflow\n",
    );
  });

  it("s-2e17 refuses what is not a pack", () => {
    const d = workspace();
    const s = source();
    const n = count(d);
    for (const src of [
      [s, "docs"],
      [s, "bad/nodesc"],
      [s, "missing"],
      ["/no/such/place/x", "a"],
    ])
      expect(flume(d, "pack", "install", ...src).status).toBe(1);
    expect(count(d)).toBe(n);
  });

  it("s-2e18 installs a built-in pack", () => {
    const d = workspace();
    const b = tmp("flume-builtin-");
    put(b, { "vitest/pack.yaml": pack("vitest"), "vitest/guides/vitest.md": "# V\n" });
    const e = { ...env, FLUME_BUILTIN_PACKS: b };
    const run = (...a: string[]) =>
      spawnSync("node", [bin, ...a], {
        cwd: d,
        encoding: "utf8",
        env: e,
        stdio: ["ignore", "pipe", "pipe"],
      });
    expect(run("pack", "install", "--builtin").stdout).toMatch(/^vitest +vitest/m);
    const n = count(d);
    const r = run("pack", "install", "--builtin", "vitest");
    expect(r.status).toBe(0);
    const y = readFileSync(join(d, "flume/workspace/packs/packs.yaml"), "utf8");
    expect(y).toContain("source: builtin");
    expect(y).toContain("path: vitest");
    expect(y).toContain(`version: ${version}`);
    expect(y).not.toMatch(/ref:|commit:/);
    expect(count(d)).toBe(n + 1);
  });

  it("s-4490 installs the shipped vitest built-in pack and it checks", () => {
    const d = workspace();
    // FLUME_BUILTIN_PACKS empty: use the packs/ folder shipped in this checkout.
    const r = spawnSync("node", [bin, "pack", "install", "--builtin", "vitest", "--force"], {
      cwd: d,
      encoding: "utf8",
      env: { ...env, FLUME_BUILTIN_PACKS: "" },
    });
    expect(r.status).toBe(0);
    expect(existsSync(join(d, "flume/workspace/packs/vitest/guides/vitest-worktrees.md"))).toBe(
      true,
    );
    const c = flume(d, "check");
    expect(c.stdout).toBe("");
    expect(c.status).toBe(0);
  });

  it("s-3f22 updates to a branch, overwriting the folder", () => {
    const d = workspace();
    const b = bare();
    expect(flume(d, "pack", "install", b.url, "k", "--ref", "v1.0.0").status).toBe(0);
    writeFileSync(join(d, "flume/workspace/packs/k/stray.md"), "mine\n");
    git(d, "add", "-A");
    git(d, "commit", "-qm", "stray");
    const n = count(d);
    const r = flume(d, "pack", "update", "k", "--ref", "main", "--force");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain(b.tagCommit);
    expect(r.stdout).toContain(b.mainCommit);
    const dir = join(d, "flume/workspace/packs/k");
    expect(existsSync(join(dir, "stray.md"))).toBe(false);
    expect(existsSync(join(dir, "guides/new.md"))).toBe(true);
    expect(existsSync(join(dir, "guides/old.md"))).toBe(false);
    const y = readFileSync(join(d, "flume/workspace/packs/packs.yaml"), "utf8");
    expect(y).toContain("ref: main");
    expect(y).toContain(`commit: ${b.mainCommit}`);
    expect(y).toContain("version: 2.0.0");
    expect(count(d)).toBe(n + 1);
  });

  it("s-3f23 update needs confirmation", () => {
    const d = workspace();
    expect(flume(d, "pack", "install", source(), "serving/kserve", "--force").status).toBe(0);
    const n = count(d);
    const r = flume(d, "pack", "update", "kserve");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("--force");
    expect(flume(d, "pack", "update", "nope", "--force").status).toBe(1);
    expect(count(d)).toBe(n);
  });

  it("s-4a32 removes a pack", () => {
    const d = workspace();
    const s = source();
    flume(d, "pack", "install", s, "cloud/kubeflow");
    flume(d, "pack", "install", s, "serving/kserve", "--force");
    const n = count(d);
    expect(flume(d, "pack", "remove", "kubeflow").status).toBe(1);
    expect(count(d)).toBe(n);
    expect(flume(d, "pack", "remove", "kubeflow", "--force").status).toBe(0);
    expect(count(d)).toBe(n + 1);
    expect(existsSync(join(d, "flume/workspace/packs/kubeflow"))).toBe(false);
    const y = readFileSync(join(d, "flume/workspace/packs/packs.yaml"), "utf8");
    expect(y).not.toContain("kubeflow");
    expect(y).toContain("kserve");
    expect(flume(d, "pack", "remove", "kubeflow", "--force").status).toBe(1);
  });
});
