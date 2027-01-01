import { execFileSync, spawn, spawnSync } from "node:child_process";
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
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { startText } from "../src/migrations/format.ts";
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
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const count = (repo: string) => git(repo, "rev-list", "--count", "HEAD");
function folder(): string {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-shipped-")));
  dirs.push(d);
  return d;
}
function repository(): string {
  const d = folder();
  git(d, "init", "-q", "-b", "main");
  writeFileSync(join(d, "README.md"), "x\n");
  git(d, "add", "-A");
  git(d, "commit", "-qm", "first");
  return d;
}
/** A repository set up with flume init. */
function project(): string {
  const d = repository();
  expect(flume(d, "init").status).toBe(0);
  register(d, "web");
  return d;
}
/** Start a real `flume serve` (stopped by pid in afterAll). */
async function serve(d: string): Promise<void> {
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
}

/** A tasks repo that is in the current form. */
const record = (repo: string) => {
  mkdirSync(join(repo, "flume"), { recursive: true });
  writeFileSync(join(repo, "flume/migrations.yaml"), startText());
};
const flumeYaml = (repo: string) => readFileSync(join(repo, "flume.yaml"), "utf8");

describe("shipped workflows", () => {
  it("s-204c each built-in workflow is what a claim prints", async () => {
    const repo = project();
    await serve(repo);
    const text = {
      standard: "## The human is in control",
      light: "its last step closes it.",
      none: "This workflow has no steps.",
    };
    const yaml = flumeYaml(repo);
    for (const [name, mine] of Object.entries(text)) {
      writeFileSync(join(repo, "flume.yaml"), `${yaml}workflows:\n  default: [${name}]\n`);
      const id = flume(repo, "task", "new", "x", "--area", "misc").stdout.trim();
      const claim = spawnSync("node", [bin, "task", "claim", id], {
        cwd: repo,
        encoding: "utf8",
        env: { ...env, AGENT_NAME: "scout" },
      });
      expect(claim.status, claim.stderr).toBe(0);
      for (const t of Object.values(text)) expect(claim.stdout.includes(t), t).toBe(t === mine);
      expect(flume(repo, "check").status).toBe(0);
    }
  });

  it("s-637a init chooses a workflow", () => {
    const repo = repository();
    expect(flume(repo, "init", "--workflow", "light").status).toBe(0);
    expect(flumeYaml(repo)).toContain("workflows:\n  default:\n    - light\n");
    expect(existsSync(join(repo, "flume/workspace"))).toBe(false);
    expect(git(repo, "status", "--porcelain")).toBe("");
  });

  it("init writes the choice into a flume.yaml that is there, keeping the rest", () => {
    const repo = repository();
    writeFileSync(join(repo, "flume.yaml"), "# mine\ndir: flume\n");
    record(repo);
    git(repo, "add", "-A");
    git(repo, "commit", "-qm", "mine");
    const before = Number(count(repo));
    expect(flume(repo, "init", "--workflow", "none").status).toBe(0);
    expect(flumeYaml(repo)).toContain("# mine\ndir: flume\nworkflows:");
    expect(Number(count(repo))).toBe(before + 1);
    expect(git(repo, "status", "--porcelain")).toBe("");
  });

  it("s-6ef1 init refuses and sets up nothing", () => {
    const bogus = repository();
    expect(flume(bogus, "init", "--workflow", "bogus").status).toBe(2);
    expect(existsSync(join(bogus, "flume.yaml"))).toBe(false);
    const taken = repository();
    const yaml = "dir: flume\nworkflows:\n  default: [standard]\n";
    writeFileSync(join(taken, "flume.yaml"), yaml);
    record(taken);
    git(taken, "add", "-A");
    git(taken, "commit", "-qm", "mine");
    const r = flume(taken, "init", "--workflow", "none");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("flume.yaml");
    expect(flumeYaml(taken)).toBe(yaml);
    for (const repo of [bogus, taken]) expect(existsSync(join(repo, ".flume"))).toBe(false);
  });
});
