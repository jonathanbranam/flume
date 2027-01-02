import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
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
import { parse, stringify } from "yaml";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const dirs: string[] = [];
const pids: number[] = [];
const temp = (p: string) => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), p)));
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

// A home with a fake claude that logs its project and last argument, and no tmux pane.
const home = temp("flume-st-home-");
const log = join(home, "claude.log");
writeFileSync(
  join(home, "claude"),
  `#!/bin/sh\nfor a in "$@"; do l="$a"; done\nprintf '%s\\n%s' "$AGENT_PROJECT" "$l" > "${log}"\n`,
);
writeFileSync(join(home, "tmux"), "#!/bin/sh\nexit 0\n");
chmodSync(join(home, "claude"), 0o755);
chmodSync(join(home, "tmux"), 0o755);
const env: NodeJS.ProcessEnv = {
  ...process.env,
  PATH: `${home}:${process.env.PATH}`,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const flume = (cwd: string, args: string[], input = "") =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env, input });
/** What the last launch gave claude: its project and its last argument. */
const launched = () => {
  const [project, ...rest] = readFileSync(log, "utf8").split("\n");
  return { project, prompt: rest.join("\n") };
};
const show = (repo: string, name: string) =>
  JSON.parse(flume(repo, ["agent", "show", name, "--json"]).stdout);
const entryPath = (n: string) => join(home, ".flume", "agents", `${n}.yaml`);

/** A repo with a project web and a real `flume serve`. */
async function project(): Promise<{ repo: string; url: string }> {
  rmSync(join(home, ".flume"), { recursive: true, force: true });
  const repo = temp("flume-st-");
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "README.md"), "x\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "init");
  flume(repo, ["init"]);
  writeFileSync(join(repo, "flume.yaml"), "dir: flume\nprojects:\n  web: {}\n");
  mkdirSync(join(repo, "flume", "workspace", "roles"), { recursive: true });
  writeFileSync(join(repo, "flume", "workspace", "roles", "worker.md"), "# Worker\n\nBuild.\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "web");
  const child = spawn("node", [bin, "serve"], { cwd: repo, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
  const { url } = JSON.parse(readFileSync(join(repo, ".flume", "daemon.json"), "utf8"));
  return { repo, url };
}

/** An entry whose launcher is a running process. */
function live(name: string) {
  const c = spawn("sleep", ["60"]);
  const pid = c.pid as number;
  pids.push(pid);
  const start = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "C" },
  }).stdout.trim();
  mkdirSync(join(home, ".flume", "agents"), { recursive: true });
  writeFileSync(
    entryPath(name),
    stringify({
      name,
      project: "",
      role: "",
      pane: "",
      created: "2026-01-01T00:00:00.000Z",
      last_launch: "2026-01-01T00:00:00.000Z",
      launcher_pid: String(pid),
      launcher_start: start,
    }),
  );
}

const post = (url: string, path: string, body?: unknown) =>
  fetch(`${url}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("flume agent stage", () => {
  it("s-dba2 stage then launch", async () => {
    const { repo } = await project();
    expect(
      flume(repo, ["agent", "handover", "write", "--name", "alpha"], "note body\n").status,
    ).toBe(0);
    const s = flume(repo, [
      "agent",
      "stage",
      "--name",
      "alpha",
      "--project",
      "web",
      "--role",
      "worker",
      "build X",
    ]);
    expect([s.status, s.stderr]).toEqual([0, ""]);
    const e = show(repo, "alpha");
    expect([e.project, e.role, e.staged_prompt]).toEqual(["web", "worker", "build X"]);
    // Staged and not yet launched, it has no folder to tell its workspace by (jvx5).
    expect([e.workspace, e.folder]).toEqual([repo, undefined]);
    const l1 = flume(repo, ["agent", "--name", "alpha"]);
    expect([l1.status, l1.stderr]).toEqual([0, ""]);
    expect(launched()).toEqual({ project: "web", prompt: "build X" });
    const after = show(repo, "alpha");
    expect([after.workspace, after.folder]).toEqual([repo, repo]);
    // show works the workspace out (ascq); the entry itself no longer names one.
    const file = join(home, ".flume", "agents", "alpha.yaml");
    expect(parse(readFileSync(file, "utf8"))).not.toHaveProperty("workspace");
    expect(show(repo, "alpha").staged_prompt).toBeNull();
    expect(flume(repo, ["agent", "handover", "show", "--name", "alpha"]).stdout).toContain(
      "note body",
    );
    expect(flume(repo, ["agent", "--name", "alpha"]).status).toBe(0);
    expect(launched().prompt).toContain("note body");
  }, 40000);

  it("s-dba3 restage, clear, prompt from the user, file and stdin", async () => {
    const { repo } = await project();
    flume(repo, ["agent", "stage", "--name", "alpha", "--project", "web", "one"]);
    flume(repo, ["agent", "stage", "--name", "alpha", "--file", "-"], "two\n");
    expect(show(repo, "alpha")).toMatchObject({ project: "web", staged_prompt: "two\n" });
    flume(repo, ["agent", "--name", "alpha", "mine"]);
    expect(launched().prompt).toBe("mine");
    expect(show(repo, "alpha").staged_prompt).toBe("two\n");
    const f = join(repo, "p.md");
    writeFileSync(f, "three");
    flume(repo, ["agent", "stage", "--name", "alpha", "--file", f]);
    expect(show(repo, "alpha").staged_prompt).toBe("three");
    const c = flume(repo, ["agent", "stage", "--name", "alpha", "--clear"]);
    expect(c.status).toBe(0);
    expect(show(repo, "alpha")).toMatchObject({ project: "web", staged_prompt: null });
    flume(repo, ["agent", "--name", "alpha"]);
    expect(launched().prompt).not.toBe("three");
    expect(launched().prompt).not.toBe("");
  }, 40000);

  it("s-5124 stage saves the model", async () => {
    const { repo } = await project();
    flume(repo, ["agent", "stage", "--name", "alpha", "--model", "opus", "one"]);
    expect(show(repo, "alpha").model).toBe("opus");
    flume(repo, ["agent", "stage", "--name", "alpha", "two"]);
    expect(show(repo, "alpha").model).toBe("opus");
    const bin2 = join(home, "claude");
    writeFileSync(
      bin2,
      `#!/bin/sh\nprintf '%s\\n' "$@" | grep -c '^--model$' > "${log}.m"\nprintf '%s\\n' "$@" | grep -A1 '^--model$' | tail -1 >> "${log}.m"\n`,
    );
    flume(repo, ["agent", "--name", "alpha"]);
    expect(readFileSync(`${log}.m`, "utf8")).toBe("1\nopus\n");
  }, 40000);

  it("s-e252 stage makes an agent flexible, leaves it so, and takes it away", async () => {
    const { repo } = await project();
    const stage = (...a: string[]) => {
      const r = flume(repo, ["agent", "stage", "--name", "alpha", ...a]);
      expect([r.status, r.stderr]).toEqual([0, ""]);
      return show(repo, "alpha").flexible;
    };
    expect(stage("--flexible", "one")).toBe(true);
    expect(stage("two")).toBe(true);
    expect(stage("--no-flexible", "three")).toBe(false);
    expect(stage("--flexible", "--clear")).toBe(true);
    expect(stage("--flexible", "--no-flexible", "--clear")).toBe(false);
  }, 40000);

  it("s-b2c0 stage a flexible agent over HTTP", async () => {
    const { url } = await project();
    const stage = async (body: object) => {
      const r = await post(url, "/api/agents/beta/stage", { clear: true, ...body });
      return [r.status, parse(readFileSync(entryPath("beta"), "utf8")).flexible];
    };
    expect(await stage({ flexible: true })).toEqual([200, "true"]);
    expect(await stage({})).toEqual([200, "true"]);
    expect(await stage({ flexible: false })).toEqual([200, undefined]);
    expect(await stage({ flexible: "yes" })).toEqual([400, undefined]);
  }, 30000);

  it("s-dba4 refusals", async () => {
    const { repo } = await project();
    live("alpha");
    const before = readFileSync(entryPath("alpha"), "utf8");
    const code = (...a: string[]) => flume(repo, ["agent", "stage", ...a]).status;
    expect(code("--name", "alpha", "x")).toBe(1);
    expect(code("--name", "Bad", "x")).toBe(2);
    expect(code("--name", "beta")).toBe(2);
    expect(code("--name", "beta", "--clear", "x")).toBe(2);
    expect(readFileSync(entryPath("alpha"), "utf8")).toBe(before);
  }, 30000);

  it("s-dba6 stage over HTTP", async () => {
    const { url } = await project();
    live("alpha");
    const a = await post(url, "/api/agents/beta/stage", { prompt: "p", project: "web" });
    expect([a.status, (await a.json()).staged]).toEqual([200, true]);
    expect(parse(readFileSync(entryPath("beta"), "utf8")).project).toBe("web");
    const b = await post(url, "/api/agents/beta/stage", { clear: true });
    expect([b.status, (await b.json()).staged]).toEqual([200, false]);
    expect((await post(url, "/api/agents/beta/stage", {})).status).toBe(400);
    await post(url, "/api/agents/beta/stage", { prompt: "p", model: "opus" });
    await post(url, "/api/agents/beta/stage", { prompt: "q" });
    expect(parse(readFileSync(entryPath("beta"), "utf8")).model).toBe("opus");
    expect((await post(url, "/api/agents/beta/stage", { prompt: "q", model: 3 })).status).toBe(400);
    expect((await post(url, "/api/agents/alpha/stage", { prompt: "p" })).status).toBe(409);
    expect((await post(url, "/api/agents/Bad/stage", { prompt: "p" })).status).toBe(400);
    expect((await fetch(`${url}/api/agents/beta/stage`)).status).toBe(405);
  }, 30000);
});
