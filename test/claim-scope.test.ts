import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { register } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const home = realpathSync(mkdtempSync(join(tmpdir(), "flume-cs-home-")));
const env = {
  ...process.env,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
  AGENT_NAME: "",
  AGENT_PROJECT: "",
  CLAUDECODE: "",
  CLAUDE_CODE_SESSION_ID: "",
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

const flume = (cwd: string, args: string[], extra: NodeJS.ProcessEnv = {}) =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env: { ...env, ...extra } });

async function project(): Promise<string> {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-cs-")));
  dirs.push(d);
  const git = (...a: string[]) => execFileSync("git", a, { cwd: d, env });
  git("init", "-q", "-b", "main");
  writeFileSync(join(d, "README.md"), "x\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  spawnSync("node", [bin, "init"], { cwd: d, env });
  register(d, "web");
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
  return d;
}

/** An agent entry in the temporary home; project "" means none. */
function agent(name: string, proj: string): void {
  mkdirSync(join(home, ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(home, ".flume", "agents", `${name}.yaml`),
    `name: ${name}\n${proj ? `project: ${proj}\n` : ""}`,
  );
}
const mk = (repo: string, ...args: string[]): string => {
  const r = flume(repo, ["task", "new", "--area", "misc", "A task", ...args]);
  expect(r.status).toBe(0);
  return r.stdout.trim();
};
const assignee = (repo: string, id: string): string =>
  JSON.parse(flume(repo, ["task", "show", id, "--json"]).stdout).assignee;
const as = (name: string): NodeJS.ProcessEnv => ({ AGENT_NAME: name });

describe("an agent takes only its own project's tasks (fl-k52d)", () => {
  it("s-a90c a cross-project claim is refused, with or without --force", async () => {
    const repo = await project();
    agent("scout", "api");
    const id = mk(repo, "--project", "web");
    for (const extra of [[], ["--force"]]) {
      const r = flume(repo, ["task", "claim", id, ...extra], as("scout"));
      expect(r.status).toBe(1);
      expect(r.stderr).toContain("web");
      expect(r.stderr).toContain("api");
      expect(r.stderr).toContain("flume agent --project web");
    }
    expect(assignee(repo, id)).toBe("");
    flume(repo, ["serve", "stop"]);
  });

  it("s-9134 a self-assign across projects is refused", async () => {
    const repo = await project();
    agent("scout", "api");
    const id = mk(repo, "--project", "web");
    expect(flume(repo, ["task", "assign", id, "scout"], as("scout")).status).toBe(1);
    expect(assignee(repo, id)).toBe("");
    flume(repo, ["serve", "stop"]);
  });

  it("s-30f2 a workspace task and an own-project task are claimable", async () => {
    const repo = await project();
    agent("scout", "web");
    const own = mk(repo, "--project", "web");
    const ws = mk(repo, "--workspace");
    expect(flume(repo, ["task", "claim", own], as("scout")).status).toBe(0);
    expect(flume(repo, ["task", "claim", ws], as("scout")).status).toBe(0);
    expect([assignee(repo, own), assignee(repo, ws)]).toEqual(["scout", "scout"]);
    flume(repo, ["serve", "stop"]);
  });

  it("s-b4da an agent with no project is refused on a project task", async () => {
    const repo = await project();
    agent("rook", "");
    const proj = mk(repo, "--project", "web");
    const ws = mk(repo, "--workspace");
    const r = flume(repo, ["task", "claim", proj], as("rook"));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("not in a project");
    expect(flume(repo, ["task", "claim", ws], as("rook")).status).toBe(0);
    flume(repo, ["serve", "stop"]);
  });

  it("s-48df the human is never refused", async () => {
    const repo = await project();
    agent("scout", "api");
    const id = mk(repo, "--project", "web");
    expect(flume(repo, ["task", "assign", id, "scout"]).status).toBe(0);
    expect(assignee(repo, id)).toBe("scout");
    flume(repo, ["serve", "stop"]);
  });
});
