// flume doctor (fl-hjfb). Every run has its own HOME, a private tmux socket folder and its own
// daemon; nothing here touches the human's daemon, tmux or Claude files.
import { type ChildProcess, spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parse, stringify } from "yaml";
import { bin, documentedWorkspace, git, run, sandbox } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const { top, home, env: base } = sandbox("flume-doctor-");
const which = (c: string) =>
  (process.env.PATH ?? "")
    .split(":")
    .map((d) => join(d, c))
    .find((p) => existsSync(p)) as string;

// A shell run: no agent variables, a tmux socket folder of its own (so no server answers).
const shellEnv: NodeJS.ProcessEnv = {
  ...base,
  TMUX_TMPDIR: join(top, "tmux"),
  CLAUDE_CONFIG_DIR: join(top, "claude"),
};
mkdirSync(join(top, "tmux"));
const agentEnv = {
  ...shellEnv,
  AGENT_NAME: "alpha",
  CLAUDECODE: "1",
  CLAUDE_CODE_SESSION_ID: "sess-1",
};
// A PATH with node and git only: no tmux.
const bare = join(top, "bare");
mkdirSync(bare);
for (const c of ["node", "git"]) symlinkSync(which(c), join(bare, c));
// A tmux that never answers.
const hang = join(top, "hang");
mkdirSync(hang);
writeFileSync(join(hang, "tmux"), "#!/bin/sh\nsleep 30\n");
chmodSync(join(hang, "tmux"), 0o755);
for (const c of ["node", "git", "sleep"]) symlinkSync(which(c), join(hang, c));

type Check = { id: string; status: string; reason: string; loses: string; config?: string };
const doctor = (env: NodeJS.ProcessEnv, cwd: string, ...a: string[]) =>
  run(env, cwd, ["doctor", ...a]);
const checks = (json: string): Record<string, Check> =>
  Object.fromEntries((JSON.parse(json).checks as Check[]).map((c) => [c.id, c]));
const files = (ws: string) => {
  try {
    return readdirSync(join(ws, "raft-flume", "environment")).sort();
  } catch {
    return [];
  }
};

let served: string;
let plain: string;
let daemon: ChildProcess;
let url: string;

beforeAll(async () => {
  served = documentedWorkspace(top, "served");
  plain = documentedWorkspace(top, "plain");
  daemon = spawn("node", [bin, "serve"], {
    cwd: served,
    env: shellEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  url = await serveAddress(daemon);
});

afterAll(async () => {
  if (daemon.exitCode === null) {
    const gone = new Promise((r) => daemon.once("exit", r));
    daemon.kill("SIGTERM");
    await gone;
  }
  rmSync(top, { recursive: true, force: true });
});

describe("flume doctor (fl-hjfb)", () => {
  it("s-ede3 every check prints a line, shell run, agent checks unknown", () => {
    const r = doctor(shellEnv, served);
    expect(r.status, r.stderr).toBe(0);
    const lines = r.stdout.split("\n");
    expect(lines[0]).toMatch(/^shell run, /);
    for (const n of [
      "node and git",
      "the daemon answers",
      "workspace and tasks repo",
      "tmux answers",
      "AGENT_NAME reaches",
      "session ID reaches",
      "transcript is readable",
      "flume statusline has run",
      "inbox can be used",
      "background commands are allowed",
    ])
      expect(r.stdout, n).toContain(n);
    const c = checks(doctor(shellEnv, served, "--json").stdout);
    expect(c.daemon?.status).toBe("ok");
    for (const id of [
      ...["agent-name", "session-id", "transcript", "statusline"],
      ...["inbox", "background"],
    ])
      expect(c[id]?.status).toBe("unknown");
    expect(existsSync(join(served, "raft-flume", ".flume-doctor-1"))).toBe(false);
  });

  it("s-11b5 without a daemon the daemon check fails, the rest run, no path leaks", () => {
    const r = doctor(shellEnv, plain, "--json");
    expect(r.status).toBe(0);
    const c = checks(r.stdout);
    expect(c.daemon?.status).toBe("failed");
    expect(c.daemon?.loses).not.toBe("");
    expect(c.files?.status).toBe("ok");
    expect(Object.keys(c)).toHaveLength(11);
    expect(r.stdout).not.toContain(top);
    expect(
      readdirSync(join(plain, "raft-flume")).filter((n) => n.startsWith(".flume-doctor")),
    ).toEqual([]);
    expect(readdirSync(join(plain, ".flume")).filter((n) => n.startsWith(".flume-doctor"))).toEqual(
      [],
    );
  });

  it("s-937d a hanging check is a result", () => {
    const env = { ...shellEnv, PATH: hang, FLUME_DOCTOR_TIMEOUT_MS: "700" };
    const r = doctor(env, plain, "--json");
    expect(r.status, r.stderr).toBe(0);
    const c = checks(r.stdout);
    expect(c.tmux?.status).toBe("timed out");
    const t = doctor(env, plain);
    expect(t.stdout).toMatch(/TIMED OUT +tmux answers/);
    expect(Object.values(c).every((x) => x.status !== undefined)).toBe(true);
    expect(c["node-git"]?.status).toBe("ok");
  });

  it("s-cae5 an agent run reads its identity and the transcript", () => {
    const dir = join(top, "claude", "projects", "p");
    mkdirSync(dir, { recursive: true });
    const line = JSON.stringify({
      type: "assistant",
      message: { usage: { input_tokens: 10, cache_read_input_tokens: 5 } },
    });
    writeFileSync(join(dir, "sess-1.jsonl"), `${line}\n`);
    const r = doctor(agentEnv, served, "--json");
    expect(r.status, r.stderr).toBe(0);
    expect(JSON.parse(r.stdout).kind).toBe("agent");
    const c = checks(r.stdout);
    expect(c["agent-name"]?.status).toBe("ok");
    expect(c["session-id"]?.status).toBe("ok");
    expect(c.transcript?.status).toBe("ok");
    expect(c.statusline?.status).toBe("unknown");
    expect(r.stdout).not.toContain("alpha");
    expect(r.stdout).not.toContain("sess-1");
    expect([c.inbox?.status, c.background?.status]).toEqual(["failed", "ok"]);
    const more = {
      CLAUDE_CODE_MESSAGING_SOCKET: "/run/secret-inbox.sock",
      CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1",
    };
    const other = doctor({ ...agentEnv, ...more }, served, "--json");
    const o = checks(other.stdout);
    expect([o.inbox?.status, o.background?.status]).toEqual(["ok", "failed"]);
    expect(other.stdout).not.toContain("secret-inbox");
  });

  it("s-de56 the statusline check reads the agent's entry", async () => {
    const entry = {
      name: "alpha",
      folder: served,
      created: "2026-01-01T00:00:00Z",
      last_launch: "2026-01-01T00:00:00Z",
      context_tokens: "5",
      context_session: "sess-1",
      claude_session: "sess-1",
    };
    mkdirSync(join(home, ".flume", "agents"), { recursive: true });
    writeFileSync(join(home, ".flume", "agents", "alpha.yaml"), stringify(entry));
    const first = checks(doctor(agentEnv, served, "--json").stdout);
    expect(first.statusline?.status).toBe("failed");
    expect(first.statusline?.reason).toContain("brand-new");
    const post = await fetch(`${url}/api/agents/alpha/context`, {
      method: "POST",
      headers: { "content-type": "application/json", connection: "close" },
      body: JSON.stringify({ tokens: 9, session: "sess-1" }),
    });
    expect(post.status).toBe(200);
    const second = checks(doctor(agentEnv, served, "--json").stdout);
    expect(second.statusline?.status).toBe("ok");
    rmSync(join(home, ".flume", "agents", "alpha.yaml"));
  });

  it("s-16d1 a failed tmux check suggests a config key and changes nothing", () => {
    const cfg = join(served, ".flume", "config.yaml");
    const before = readFileSync(cfg, "utf8");
    const r = doctor({ ...shellEnv, PATH: bare }, plain);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/FAILED +tmux answers/);
    expect(r.stdout).toContain("agents: managed");
    expect(readFileSync(cfg, "utf8")).toBe(before);
    expect(readFileSync(join(plain, ".flume", "config.yaml"), "utf8")).toBe("root: raft-flume\n");
  });

  it("s-7a3a saved and committed through the daemon", () => {
    const tasks = join(served, "raft-flume");
    const shell = () => files(served).filter((f) => f.endsWith("-shell.yaml"));
    const n = shell().length;
    const a = doctor(shellEnv, served);
    const b = doctor(shellEnv, served, "--json");
    const names = shell().slice(n);
    expect(names).toHaveLength(2);
    for (const f of names) {
      expect(f).toMatch(/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\dZ-shell\.yaml$/);
      const y = parse(readFileSync(join(tasks, "environment", f), "utf8"));
      expect(y.kind).toBe("shell");
      expect(y.checks).toHaveLength(11);
      expect(git(tasks, "log", "--format=%s", "-1", "--", `environment/${f}`)).toBe(
        "environment: shell result",
      );
    }
    expect(git(tasks, "status", "--porcelain")).toBe("");
    expect(a.stdout).toContain("saved (committed): environment/");
    expect(JSON.parse(b.stdout).saved).toBe("committed");
  });

  it("s-ad22 written uncommitted without a daemon", () => {
    const n = files(plain).length;
    const r = doctor(shellEnv, plain);
    expect(r.stdout).toContain("saved (uncommitted): environment/");
    expect(files(plain)).toHaveLength(n + 1);
    expect(git(join(plain, "raft-flume"), "status", "--porcelain")).toContain("?? environment/");
  });

  it("s-736b a daemon that refuses is not worked around", async () => {
    const fake = createServer((_q, res) => {
      res.statusCode = 404;
      res.end("{}");
    });
    await new Promise<void>((r) => fake.listen(0, "127.0.0.1", r));
    const port = (fake.address() as { port: number }).port;
    const n = files(plain).length;
    // Asynchronous: the fake server must answer while the command runs.
    const r = await new Promise<{ status: number | null; stdout: string }>((done) => {
      const c = spawn("node", [bin, "doctor"], {
        cwd: plain,
        env: { ...shellEnv, FLUME_URL: `http://127.0.0.1:${port}` },
      });
      let stdout = "";
      c.stdout.on("data", (d) => {
        stdout += d;
      });
      c.on("exit", (status) => done({ status, stdout }));
    });
    fake.close();
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/not saved: the daemon refused it/);
    expect(files(plain)).toHaveLength(n);
  });

  it("s-af05 a read-only tasks repo", () => {
    const ws = documentedWorkspace(top, "readonly");
    const tasks = join(ws, "raft-flume");
    chmodSync(tasks, 0o555);
    try {
      const r = doctor(shellEnv, ws, "--json");
      expect(r.status).toBe(0);
      const j = JSON.parse(r.stdout);
      const c = checks(r.stdout);
      expect(c.files?.status).toBe("failed");
      expect(c.files?.reason).toContain("can be read but not written");
      expect(j.saved).toBe("not saved");
      expect(files(ws)).toEqual([]);
    } finally {
      chmodSync(tasks, 0o755);
    }
  });

  it("s-fe18 not saved when nothing can be written", () => {
    const loose = join(top, "loose");
    mkdirSync(loose);
    const r = doctor(shellEnv, loose);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("not saved");
    expect(r.stdout).toContain("node and git");
    const j = doctor(shellEnv, loose, "--json");
    expect(JSON.parse(j.stdout).saved).toBe("not saved");
  });

  it("s-1b0e --last prints the latest of each kind without running", () => {
    const ws = documentedWorkspace(top, "lastws");
    expect(doctor(shellEnv, ws, "--last").stdout).toContain("no saved shell result");
    doctor(shellEnv, ws);
    // Names have second resolution; a second run bumps to the next free second.
    doctor(shellEnv, ws);
    const [first, second] = files(ws);
    expect(first).not.toBe(second);
    const n = files(ws).length;
    const t = doctor(shellEnv, ws, "--last");
    const later = parse(
      readFileSync(join(ws, "raft-flume", "environment", second as string), "utf8"),
    );
    expect(t.stdout).toContain(later.ran_at);
    expect(t.stdout).toContain("no saved agent result");
    const j = JSON.parse(doctor(shellEnv, ws, "--last", "--json").stdout);
    expect(j.shell.ran_at).toBe(later.ran_at);
    expect(j.agent).toBeNull();
    expect(files(ws)).toHaveLength(n);
    const out = doctor(shellEnv, join(top, "loose"), "--last");
    expect(out.status).toBe(1);
  });

  it("s-b2bd the environment endpoint over HTTP", async () => {
    const result = {
      kind: "agent",
      ran_at: new Date().toISOString(),
      flume: "0.0.0 (x)",
      claude_code: "1.0.0",
      node: "22.18.0",
      os: "linux 6",
      checks: [{ id: "daemon", name: "d", status: "ok", reason: "r", loses: "l" }],
    };
    const post = (b: unknown) =>
      fetch(`${url}/api/environment`, {
        method: "POST",
        headers: { "content-type": "application/json", connection: "close" },
        body: JSON.stringify(b),
      });
    const ok = await post(result);
    expect(ok.status).toBe(200);
    const { file } = (await ok.json()) as { file: string };
    const tasks = join(served, "raft-flume");
    expect(parse(readFileSync(join(tasks, file), "utf8")).kind).toBe("agent");
    expect(git(tasks, "log", "--format=%s", "-1", "--", file)).toBe("environment: agent result");
    expect(
      (await post({ ...result, checks: [{ ...result.checks[0], status: "great" }] })).status,
    ).toBe(400);
    expect(
      (await fetch(`${url}/api/environment`, { headers: { connection: "close" } })).status,
    ).toBe(405);
    expect(dirname(file)).toBe("environment");
  });
});
