import { execFileSync, spawn } from "node:child_process";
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
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { currentForm } from "./layout-fixture.ts";

// fl-jde4: agent start --task assigns the task once the agent has started, after the assign rules
// are checked. A fake tmux, a temporary HOME and an in-process daemon: nothing of the human's.

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const saved = { PATH: process.env.PATH, HOME: process.env.HOME };
let dir: string;
let ws: string;
let d: Daemon | undefined;

const tmux = (st: string) => `#!/bin/sh
case "$1" in
  list-panes) cat "${st}/panes" ;;
  capture-pane) cat "${st}/screen" 2>/dev/null ;;
  send-keys) echo "$*" >> "${st}/keys" ;;
  new-window) echo "$*" >> "${st}/keys"; echo %9 ;;
  set-option) echo "$*" >> "${st}/opts" ;;
esac
exit 0
`;
const git = (...a: string[]) =>
  execFileSync("git", a, {
    cwd: ws,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "t",
      GIT_AUTHOR_EMAIL: "t@example.com",
      GIT_COMMITTER_NAME: "t",
      GIT_COMMITTER_EMAIL: "t@example.com",
    },
  });

beforeEach(async () => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-jde4-start-")));
  for (const n of ["bin", "st", "home"]) mkdirSync(join(dir, n));
  ws = join(dir, "ws");
  mkdirSync(join(ws, ".flume"), { recursive: true });
  writeFileSync(join(ws, ".flume", "config.yaml"), "agents: managed\n");
  writeFileSync(join(dir, "bin", "tmux"), tmux(join(dir, "st")));
  chmodSync(join(dir, "bin", "tmux"), 0o755);
  writeFileSync(join(dir, "st", "panes"), "");
  process.env.PATH = `${join(dir, "bin")}:${saved.PATH}`;
  process.env.HOME = join(dir, "home");
  git("init", "-q", "-b", "main");
  git("config", "user.name", "t");
  git("config", "user.email", "t@example.com");
  writeFileSync(join(ws, "README.md"), "x\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  currentForm(ws);
  d = await startDaemon({ root: ws, workspace: ws });
});
afterEach(async () => {
  await d?.close();
  d = undefined;
  process.env.PATH = saved.PATH;
  process.env.HOME = saved.HOME;
  rmSync(dir, { recursive: true, force: true });
});

const api = async (path: string, body: object) => {
  const r = await fetch(`${d?.url}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const out = (await r.json()) as any;
  if (!r.ok) throw new Error(`POST ${path}: ${r.status} ${JSON.stringify(out)}`);
  return out;
};
const task = async (assignee?: string) =>
  (await api("/api/tasks", { area: "misc", title: "Work", ...(assignee ? { assignee } : {}) }))
    .id as string;
const get = async (id: string) => (await fetch(`${d?.url}/api/tasks/${id}`)).json() as any;
const stage = (name: string) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(dir, "home", ".flume", "agents", `${name}.yaml`),
    stringify({ name, project: "", role: "", pane: "", created: "x", last_launch: "x" }),
  );
};
const keys = (): string => {
  try {
    return readFileSync(join(dir, "st", "keys"), "utf8");
  } catch {
    return "";
  }
};
const commits = () => Number(git("rev-list", "--count", "HEAD").trim());

function flume(args: string[], as = ""): Promise<{ err: string; code: number | null }> {
  return new Promise((res) => {
    const c = spawn("node", [bin, ...args], {
      cwd: ws,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        FLUME_URL: d?.url ?? "",
        ...(as ? { AGENT_NAME: as } : {}),
      },
    });
    let err = "";
    c.stderr.on("data", (x) => {
      err += x;
    });
    c.on("close", (code) => res({ err, code }));
  });
}

describe("agent start --task assigns the task (fl-jde4)", () => {
  it("s-ff7d the started agent owns and holds the task, in one commit", async () => {
    stage("alpha");
    const id = await task();
    const before = commits();
    const r = await flume(["agent", "start", "--name", "alpha", "--task", id]);
    expect(r.code).toBe(0);
    const t = await get(id);
    expect([t.owner, t.assignee]).toEqual(["alpha", "alpha"]);
    expect(commits() - before).toBe(1);
    expect(keys()).toContain("new-window");
  });

  it("s-2482 a started agent's task is at its first step", async () => {
    writeFileSync(join(ws, "flume.yaml"), "dir: flume\nworkflows:\n  default: [light]\n");
    stage("alpha");
    const id = await task();
    const before = commits();
    expect((await flume(["agent", "start", "--name", "alpha", "--task", id])).code).toBe(0);
    const t = await get(id);
    expect([t.workflow, t.step]).toEqual(["light", "proposal"]);
    const actions = (await get(`${id}/history`)).map((h: { action: string }) => h.action);
    expect(actions).toContain("step_start");
    expect(commits() - before).toBe(1);
  });

  it("s-1c49 a refused assignment starts nothing and changes nothing", async () => {
    stage("alpha");
    const id = await task("scout");
    const before = commits();
    const r = await flume(["agent", "start", "--name", "alpha", "--task", id], "rook");
    expect(r.code).toBe(1);
    expect(r.err).toContain("scout");
    expect(keys()).toBe("");
    expect((await get(id)).assignee).toBe("scout");
    expect(commits()).toBe(before);
    // the human is never refused
    const h = await flume(["agent", "start", "--name", "alpha", "--task", id]);
    expect(h.code).toBe(0);
    expect((await get(id)).assignee).toBe("alpha");
  });

  it("s-15b3 the assignment cannot be recorded", async () => {
    stage("alpha");
    const id = await task("scout");
    const { path } = await get(id);
    const state = () => [
      ...["task.yaml", "history.jsonl"].map((f) => readFileSync(join(ws, path, f), "utf8")),
      git("status", "--porcelain", path),
      git("ls-files", "--stage"),
      git("rev-parse", "HEAD"),
    ];
    const before = state();
    const hook = join(ws, ".git", "hooks", "pre-commit");
    mkdirSync(join(hook, ".."), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\necho 'the hook says no' >&2\nexit 1\n", { mode: 0o755 });
    const r = await flume(["agent", "start", "--name", "alpha", "--task", id]);
    expect(r.code).toBe(1);
    expect(r.err).toContain(
      `agent alpha was started, but task ${id} was not assigned to it: the hook says no`,
    );
    expect(keys()).toContain("new-window");
    expect(state()).toEqual(before);
  });

  it("s-0f60 an owner that lent the task keeps the loan", async () => {
    stage("alpha");
    const id = await task("alpha");
    await api(`/api/tasks/${id}/ask`, {
      assignee: "human",
      for: "decision",
      actor: "alpha",
      details: "Go?",
      standalone: true,
    });
    const before = commits();
    const r = await flume(["agent", "start", "--name", "alpha", "--task", id]);
    expect(r.code).toBe(0);
    const t = await get(id);
    expect([t.owner, t.assignee, t.asked_for]).toEqual(["alpha", "human", "decision"]);
    expect(commits()).toBe(before);
  });
});
