import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { workflowSteps } from "../src/core/index.ts";
import { serveAddress } from "./serve-ready.ts";

// fl-2a6n: the steps flume ships with light, in a new workspace that chooses it.

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const home = realpathSync(mkdtempSync(join(tmpdir(), "flume-light-home-")));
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
let repo = "";
let pid: number | undefined;

const flume = (args: string[], extra: NodeJS.ProcessEnv = {}) =>
  spawnSync("node", [bin, ...args], { cwd: repo, encoding: "utf8", env: { ...env, ...extra } });
const ok = (args: string[], extra: NodeJS.ProcessEnv = {}) => {
  const r = flume(args, extra);
  expect(r.status, `${args.join(" ")}\n${r.stderr}`).toBe(0);
  return r.stdout;
};
const scout = { AGENT_NAME: "scout" };

beforeAll(async () => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), "flume-light-")));
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: repo, env });
  ok(["init", "--workflow", "light"]);
  const child = spawn("node", [bin, "serve"], { cwd: repo, env });
  pid = child.pid;
  await serveAddress(child);
});
afterAll(() => {
  if (pid) process.kill(pid);
  for (const d of [repo, home]) rmSync(d, { recursive: true, force: true });
});

const claimed = () => {
  const id = ok(["task", "new", "--area", "misc", "Work"]).trim();
  return [id, ok(["task", "claim", id], scout)] as const;
};
const step = (name: string, id: string, ...more: string[]) =>
  ok(["task", "step", name, id, ...more], scout);

describe("light's steps", () => {
  it("s-e736 a new workspace with light passes check", () => {
    expect(JSON.parse(ok(["check", "--json"]))).toEqual([]);
    expect(workflowSteps(repo, "", "light")).toEqual([
      { name: "proposal", needs: [], writes: ["body"] },
      { name: "design", needs: ["proposal"], writes: ["design"] },
      { name: "plan", needs: ["design"], writes: ["plan"] },
      { name: "code", needs: ["plan"], writes: [] },
      { name: "land", needs: ["code"], writes: [] },
    ]);
    // standard and none are text only.
    for (const name of ["standard", "none"]) expect(workflowSteps(repo, "", name)).toEqual([]);
    for (const s of ["proposal", "design", "plan", "code", "land"]) {
      const text = readFileSync(
        new URL(`../base/workflows/light/instructions/${s}.md`, import.meta.url),
        "utf8",
      ).split("\n");
      // No instructions name another step (i-2d0b); "plan" is an ordinary word.
      expect(text.join("\n")).not.toMatch(
        /next step|proposal step|design step|code step|land step/i,
      );
    }
  });

  it("s-cbb1 a light task goes through its steps and is closed as done", () => {
    const [id, first] = claimed();
    for (const t of [
      "is at step proposal",
      "Read the ask",
      "Document to write: body",
      "## Technical considerations",
      "## Ask",
    ])
      expect(first).toContain(t);
    const done = ["--comment", "did it"];
    const design = step("complete", id, ...done);
    for (const t of ["is at step design", "Document to write: design", "## Approach"])
      expect(design).toContain(t);
    const plan = step("complete", id, ...done);
    for (const t of [
      "is at step plan",
      "do not repeat it",
      "Document to write: plan",
      "1.1 <item>",
    ])
      expect(plan).toContain(t);
    expect(step("complete", id, ...done)).toContain("Run the tests.");
    expect(step("complete", id, ...done)).toContain("merge it into main");
    const refused = flume(["task", "close", id], scout);
    expect(refused.status).toBe(1);
    expect(step("back", id, "code", "--comment", "Review: no test.")).toContain("Run the tests.");
    expect(ok(["task", "show", id, "comments"])).toContain("Review: no test.");
    step("complete", id, ...done);
    expect(step("complete", id, ...done)).toContain(`task ${id} is done`);
    expect(JSON.parse(ok(["task", "show", id, "--json"]))).toMatchObject({
      state: "resolved",
      resolution: "done",
    });
  });

  it("s-f7d9 the plan template can be written as it is", () => {
    const [id] = claimed();
    const path = join(home, "plan.md");
    writeFileSync(path, ok(["task", "template", "plan"]));
    ok(["task", "write", id, "plan", "--file", path], scout);
  });
});
