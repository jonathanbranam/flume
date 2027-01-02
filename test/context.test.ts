import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { processStart } from "../src/core/agents.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { currentForm } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const savedHome = process.env.HOME;
const savedConfig = process.env.CLAUDE_CONFIG_DIR;
let dir: string;
let ws: string;
let d: Daemon | undefined;

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-context-")));
  mkdirSync(join(dir, "home"));
  ws = join(dir, "ws");
  mkdirSync(join(ws, ".flume"), { recursive: true });
  currentForm(ws);
  process.env.HOME = join(dir, "home");
  process.env.CLAUDE_CONFIG_DIR = join(dir, "claude");
});
afterEach(async () => {
  await d?.close();
  d = undefined;
  process.env.HOME = savedHome;
  if (savedConfig === undefined) delete process.env.CLAUDE_CONFIG_DIR;
  else process.env.CLAUDE_CONFIG_DIR = savedConfig;
  rmSync(dir, { recursive: true, force: true });
});

const config = (c: Record<string, string>) =>
  writeFileSync(join(ws, ".flume", "config.yaml"), stringify(c));
const entry = (name: string) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(dir, "home", ".flume", "agents", `${name}.yaml`),
    stringify({
      name,
      project: "",
      role: "",
      pane: "",
      folder: ws,
      created: "x",
      last_launch: "x",
    }),
  );
};
const start = async (contextPollMs?: number) => {
  d = await startDaemon({ root: ws, workspace: ws, contextPollMs });
};

function flume(
  args: string[],
  o: {
    as?: string;
    input?: string;
    url?: boolean;
    cwd?: string;
    session?: string;
    path?: string;
  } = {},
): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((res) => {
    const env: Record<string, string> = {
      PATH: o.path ?? process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      FLUME_URL: o.url === false ? "" : (d?.url ?? ""),
    };
    if (o.as) env.AGENT_NAME = o.as;
    if (o.session) env.CLAUDE_CODE_SESSION_ID = o.session;
    const c = spawn("node", [bin, ...args], { cwd: o.cwd ?? ws, env });
    let out = "";
    let err = "";
    c.stdout.on("data", (x) => {
      out += x;
    });
    c.stderr.on("data", (x) => {
      err += x;
    });
    c.on("close", (code) => res({ out, err, code }));
    c.stdin.end(o.input ?? "");
  });
}
const report = (name: string, tokens: number, session = "s1") =>
  fetch(`${d?.url}/api/agents/${name}/context`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tokens, session }),
  });
const show = async (name: string) =>
  JSON.parse((await flume(["agent", "show", name, "--json"])).out);

describe("context reporting specs", () => {
  it("s-c0c2 statusline reports the context", async () => {
    entry("alpha");
    await start();
    const input = JSON.stringify({
      session_id: "s1",
      context_window: {
        context_window_size: 1000000,
        current_usage: {
          input_tokens: 1000,
          cache_creation_input_tokens: 2000,
          cache_read_input_tokens: 3000,
        },
      },
    });
    const r = await flume(["statusline"], { as: "alpha", input });
    expect(r.code).toBe(0);
    expect(r.out.trim().split("\n")).toHaveLength(1);
    expect(r.out).toContain("alpha");
    expect(r.out).toContain("1% 6k");
    expect((await show("alpha")).context_tokens).toBe(6000);
  });

  it("s-c0c3 statusline falls back to the transcript", async () => {
    entry("alpha");
    await start();
    const t = join(dir, "t.jsonl");
    const line = (n: number) =>
      JSON.stringify({
        type: "assistant",
        message: {
          usage: {
            input_tokens: n,
            cache_creation_input_tokens: 2 * n,
            cache_read_input_tokens: 3 * n,
          },
        },
      });
    writeFileSync(t, `${line(1)}\n${line(10)}\n${JSON.stringify({ type: "user" })}\n`);
    const r = await flume(["statusline"], {
      as: "alpha",
      input: JSON.stringify({ transcript_path: t }),
    });
    expect(r.code).toBe(0);
    expect((await show("alpha")).context_tokens).toBe(60);
  });

  it("s-c0c4 statusline never fails", async () => {
    const r = await flume(["statusline"], { as: "alpha", input: "not json", url: false, cwd: dir });
    expect(r.code).toBe(0);
    expect(r.out.trim().split("\n")).toHaveLength(1);
    expect(existsSync(join(dir, ".flume"))).toBe(false);
  });

  it("s-c0c5 context in list", async () => {
    entry("alpha");
    entry("beta");
    await start();
    await report("alpha", 123456);
    const text = (await flume(["agent", "list"])).out.split("\n");
    expect(text[0]).toMatch(/CONTEXT +PLACE +NOTE$/);
    expect(text.find((l) => l.startsWith("alpha"))).toMatch(/ 123k +kept +-$/);
    expect(text.find((l) => l.startsWith("beta"))).toMatch(/ - +kept +-$/);
    const json = JSON.parse((await flume(["agent", "list", "--json"])).out);
    expect(json.find((e: any) => e.name === "alpha").context_tokens).toBe(123456);
    expect(json.find((e: any) => e.name === "beta").context_tokens).toBeNull();
  });

  it("s-c0c7 notice at the first threshold", async () => {
    entry("alpha");
    config({ context_notice_tokens: "1000", context_final_tokens: "2000" });
    await start();
    await report("alpha", 1500);
    await report("alpha", 1600);
    const as = { as: "alpha" };
    const a = await flume(["task", "list"], as);
    const b = await flume(["agent", "notifications", "read"], as);
    const c = await flume(["task", "list"], as);
    expect(a.err).toContain("1 notification waits for you");
    // s-c0c7 names the command in the first notice (fl-968z)
    expect(
      b.out.split("may be time to write a handover note (flume agent handover write)"),
    ).toHaveLength(2);
    expect(c.err).toBe("");
    expect([a.code, b.code, c.code]).toEqual([0, 0, 0]);
  });

  it("s-c0c8 final notice with management off", async () => {
    entry("alpha");
    config({ context_notice_tokens: "1000", context_final_tokens: "2000" });
    await start();
    await report("alpha", 2500);
    const r = await flume(["agent", "notifications", "read"], { as: "alpha" });
    expect(r.out).toContain("Write a handover note now");
    expect(r.out).toContain("ask the human to restart you");
  });

  it("s-c0c9 final notice with management on", async () => {
    entry("alpha");
    config({ agents: "managed", context_final_tokens: "2000", context_restart_minutes: "5" });
    await start();
    await report("alpha", 2500);
    const r = await flume(["agent", "notifications", "read"], { as: "alpha" });
    expect(r.out).toContain("Write a handover note now");
    expect(r.out).toContain("restarted in 5 minutes");
  });

  it("s-c0d0 default thresholds", async () => {
    entry("alpha");
    await start();
    const list = async () => (await flume(["agent", "notifications", "list"], { as: "alpha" })).out;
    await report("alpha", 199000);
    expect(await list()).not.toContain("handover");
    await report("alpha", 200000);
    expect(await list()).toContain("may be time to write a handover note");
    expect(await list()).not.toContain("Write a handover note now");
  });

  it("s-c0d2 context over HTTP", async () => {
    entry("alpha");
    await start();
    const post = (path: string, body: unknown, method = "POST") =>
      fetch(`${d?.url}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: method === "GET" ? undefined : JSON.stringify(body),
      }).then((r) => r.status);
    expect(await post("/api/agents/alpha/context", { tokens: 5 })).toBe(200);
    expect(await post("/api/agents/alpha/context", { tokens: -1 })).toBe(400);
    expect(await post("/api/agents/nope/context", { tokens: 5 })).toBe(404);
    expect(await post("/api/agents/Bad/context", { tokens: 5 })).toBe(400);
    expect(await post("/api/agents/alpha/context", {}, "GET")).toBe(405);
  });

  it("s-94bb remove over HTTP", async () => {
    entry("beta");
    mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
    writeFileSync(
      join(dir, "home", ".flume", "agents", "alpha.yaml"),
      stringify({
        name: "alpha",
        project: "",
        role: "",
        pane: "",
        created: "x",
        last_launch: "x",
        launcher_pid: String(process.pid),
        launcher_start: processStart(process.pid),
      }),
    );
    await start();
    const has = (n: string) => existsSync(join(dir, "home", ".flume", "agents", `${n}.yaml`));
    const call = async (method: string, path: string, body?: unknown) => {
      const r = await fetch(`${d?.url}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    };
    const codes = [];
    for (const [m, path] of [
      ["DELETE", "/api/agents/alpha"],
      ["DELETE", "/api/agents/nope"],
      ["DELETE", "/api/agents/Bad"],
      ["GET", "/api/agents/alpha"],
    ] as const)
      codes.push((await call(m, path)).status);
    expect(codes).toEqual([409, 404, 400, 405]);
    expect((await call("DELETE", "/api/agents/alpha?force=1")).body).toEqual({ removed: "alpha" });
    expect((await call("DELETE", "/api/agents/beta")).status).toBe(200);
    expect([has("alpha"), has("beta")]).toEqual([false, false]);
  });

  it("s-5718 prune over HTTP", async () => {
    entry("beta");
    mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
    writeFileSync(
      join(dir, "home", ".flume", "agents", "alpha.yaml"),
      stringify({
        name: "alpha",
        project: "",
        role: "",
        pane: "",
        folder: ws,
        created: "x",
        last_launch: "x",
        launcher_pid: String(process.pid),
        launcher_start: processStart(process.pid),
      }),
    );
    await start();
    const has = (n: string) => existsSync(join(dir, "home", ".flume", "agents", `${n}.yaml`));
    const call = async (method: string, path: string, body?: unknown) => {
      const r = await fetch(`${d?.url}${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    };
    const dry = await call("POST", "/api/agents/prune", { dry_run: true });
    expect([dry.status, dry.body]).toEqual([
      200,
      { dry_run: true, names: ["beta"], skipped_unknown: [] },
    ]);
    expect(has("beta")).toBe(true);
    expect((await call("POST", "/api/agents/prune", { older_than_ms: -1 })).status).toBe(400);
    const real = await call("POST", "/api/agents/prune", {});
    expect([real.status, real.body.names]).toEqual([200, ["beta"]]);
    expect(has("beta")).toBe(false);
    expect((await call("GET", "/api/agents/prune")).status).toBe(405);
  });

  it("s-c0d4 setup help names statusline", async () => {
    const r = await flume(["help", "setup"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("flume statusline");
    expect(r.out).toContain("statusLine");
  });
});

describe("context from the transcript", () => {
  const runningEntry = (name: string) => {
    mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
    writeFileSync(
      join(dir, "home", ".flume", "agents", `${name}.yaml`),
      stringify({
        name,
        project: "",
        role: "",
        pane: "",
        folder: ws,
        created: "x",
        last_launch: "x",
        launcher_pid: String(process.pid),
        launcher_start: processStart(process.pid),
      }),
    );
  };
  const transcript = (session: string, n: number, mtime?: Date) => {
    const folder = join(dir, "claude", "projects", "-some-project");
    mkdirSync(folder, { recursive: true });
    const f = join(folder, `${session}.jsonl`);
    const usage = {
      input_tokens: n,
      cache_creation_input_tokens: 2 * n,
      cache_read_input_tokens: 13 * n,
    };
    writeFileSync(
      f,
      `${JSON.stringify({ type: "assistant", message: { usage } })}\n${JSON.stringify({ type: "assistant", isSidechain: true, message: { usage: { input_tokens: 99999 } } })}\n`,
    );
    if (mtime) utimesSync(f, mtime, mtime);
  };
  const until = async (f: () => Promise<boolean>) => {
    for (let i = 0; i < 100; i++) {
      if (await f()) return true;
      await new Promise((r) => setTimeout(r, 50));
    }
    return false;
  };
  const cfg = () => config({ context_notice_tokens: "1000", context_final_tokens: "2000" });

  it("s-5675 context read from the transcript", async () => {
    runningEntry("alpha");
    cfg();
    transcript("sess-1", 100);
    await start(50);
    await flume(["task", "list"], { as: "alpha", session: "sess-1" });
    expect(await until(async () => (await show("alpha")).context_tokens === 1600)).toBe(true);
    const r = await flume(["agent", "notifications", "list"], { as: "alpha" });
    expect(r.out).toContain("may be time to write a handover note");
  });

  it("s-1fd7 newer figure wins, unchanged figure repeats nothing", async () => {
    runningEntry("alpha");
    cfg();
    transcript("sess-1", 100, new Date(Date.now() - 60_000));
    await start(50);
    await flume(["task", "list"], { as: "alpha", session: "sess-1" });
    expect(await until(async () => (await show("alpha")).context_tokens === 1600)).toBe(true);
    const read = async () => (await flume(["agent", "notifications", "read"], { as: "alpha" })).out;
    expect(await read()).toContain("handover");
    // statusline reports after the transcript's last change: it stays
    await report("alpha", 5000, "sess-1");
    await new Promise((r) => setTimeout(r, 300));
    expect((await show("alpha")).context_tokens).toBe(5000);
    // the transcript changes to a figure above the final threshold: it wins, and notices once
    transcript("sess-1", 200, new Date(Date.now() + 60_000));
    expect(await until(async () => (await show("alpha")).context_tokens === 3200)).toBe(true);
    expect(await read()).toContain("Write a handover note now");
    await new Promise((r) => setTimeout(r, 300));
    expect(await read()).not.toContain("handover");
  });

  it("s-891e unsafe, missing or unreadable", async () => {
    runningEntry("alpha");
    mkdirSync(join(dir, "claude", "projects", "p"), { recursive: true });
    writeFileSync(join(dir, "claude", "projects", "p", "junk-1.jsonl"), "not a transcript\n");
    await start(50);
    const hit = (agent: string, session: string) =>
      fetch(`${d?.url}/api/status`, {
        headers: { "x-flume-agent": agent, "x-flume-session": session },
      });
    await hit("alpha", "../x");
    await hit("ghost", "sess-2");
    expect(existsSync(join(dir, "home", ".flume", "agents", "ghost.yaml"))).toBe(false);
    const saved = () =>
      readFileSync(join(dir, "home", ".flume", "agents", "alpha.yaml"), "utf8").includes(
        "claude_session",
      );
    expect(saved()).toBe(false);
    await hit("alpha", "no-file-1");
    expect(saved()).toBe(true);
    await new Promise((r) => setTimeout(r, 200));
    await hit("alpha", "junk-1");
    await new Promise((r) => setTimeout(r, 200));
    expect((await show("alpha")).context_tokens).toBeNull();
  });
});

// The status line content (fl-76qk): the parts, their separators, git's part in a folder.
const git = (cwd: string, args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args], {
    cwd,
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout;
};
const repo = (p: string) => {
  mkdirSync(p, { recursive: true });
  git(p, ["init", "-q", "-b", "main"]);
  return p;
};
const commit = (p: string) => git(p, ["commit", "-q", "--allow-empty", "-m", "init"]);
const kiln = () => repo(join(dir, "kiln"));
/** Runs flume statusline in `cwd` (a folder with no daemon) with the JSON or text as input. */
const statusline = (input: unknown, o: { as?: string; cwd?: string; path?: string } = {}) =>
  flume(["statusline"], {
    url: false,
    cwd: o.cwd ?? dir,
    as: o.as,
    path: o.path,
    input: typeof input === "string" ? input : JSON.stringify(input),
  });

describe("status line content specs", () => {
  it("s-24b1 the full status line", async () => {
    const k = kiln();
    const r = await statusline(
      {
        model: { display_name: "Opus 5.5" },
        context_window: { context_window_size: 400000, current_usage: { input_tokens: 183000 } },
        rate_limits: { five_hour: { used_percentage: 9.4 }, seven_day: { used_percentage: 10 } },
        workspace: { current_dir: k },
        cost: { total_cost_usd: 24.068 },
      },
      { as: "alpha" },
    );
    expect(r.code).toBe(0);
    expect(r.out).toBe(
      "alpha \u00b7 Opus 5.5 \u00b7 46% 183k \u00b7 5h 9% \u00b7 7d 10% \u00b7 kiln \u00b7 main \u00b7 $24.07\n",
    );
  });

  it("s-f9bf each missing part leaves out its separator", async () => {
    const k = kiln();
    const r = await statusline({
      context_window: { context_window_size: 400000, current_usage: { input_tokens: 183000 } },
      workspace: { current_dir: k },
    });
    expect(r.out).toBe("46% 183k \u00b7 kiln \u00b7 main\n");
    const alone = await statusline({ workspace: { current_dir: k } }, { as: "alpha" });
    expect(alone.out).toBe("alpha \u00b7 kiln \u00b7 main\n");
  });

  it("s-5c59 an unknown window size leaves out the percent", async () => {
    const k = kiln();
    const r = await statusline(
      {
        context_window: { current_usage: { input_tokens: 183000 } },
        workspace: { current_dir: k },
      },
      { as: "alpha" },
    );
    expect(r.out).toBe("alpha \u00b7 183k \u00b7 kiln \u00b7 main\n");
  });

  it("s-e87c empty and invalid JSON still print a line", async () => {
    const k = kiln();
    for (const input of ["", "not json"]) {
      const r = await statusline(input, { as: "alpha", cwd: k });
      expect(r.code).toBe(0);
      expect(r.out).toBe("alpha \u00b7 kiln \u00b7 main\n");
    }
    // No name, no JSON, and a folder with no name ("/") leaves every part out.
    const none = await statusline("", { cwd: "/" });
    expect(none.code).toBe(0);
    expect(none.out).toBe("flume\n");
  });

  it("s-4a7b zero is data and a wrong type is missing", async () => {
    const k = kiln();
    const r = await statusline(
      {
        rate_limits: { five_hour: { used_percentage: 0 } },
        cost: { total_cost_usd: 0 },
        model: { display_name: 7 },
        context_window: { context_window_size: "big" },
        workspace: { current_dir: k },
      },
      { as: "alpha" },
    );
    expect(r.code).toBe(0);
    expect(r.out).toBe("alpha \u00b7 5h 0% \u00b7 kiln \u00b7 main \u00b7 $0.00\n");
  });

  it("s-b6f7 control characters become spaces", async () => {
    const k = kiln();
    const r = await statusline(
      { model: { display_name: "Opus\n5.5" }, workspace: { current_dir: k } },
      { as: "alpha" },
    );
    expect(r.out.split("\n")).toHaveLength(2);
    expect(r.out).toBe("alpha \u00b7 Opus 5.5 \u00b7 kiln \u00b7 main\n");
  });

  it("s-7657 a worktree shows the repository's name", async () => {
    const k = kiln();
    commit(k);
    const wt = join(dir, "kiln-feature");
    git(k, ["worktree", "add", "-q", "-b", "feature", wt]);
    const r = await statusline({ workspace: { current_dir: wt } });
    expect(r.out).toBe("kiln \u00b7 feature\n");
  });

  it("s-a6bf a folder that is not a repository shows its own name", async () => {
    const notes = join(dir, "notes");
    mkdirSync(notes);
    const r = await statusline({ workspace: { current_dir: notes } });
    expect(r.out).toBe("notes\n");
  });

  it("s-e909 a detached HEAD leaves out the branch", async () => {
    const k = kiln();
    commit(k);
    git(k, ["checkout", "-q", "--detach"]);
    const r = await statusline({ workspace: { current_dir: k } });
    expect(r.out).toBe("kiln\n");
  });

  it("s-b51a a hanging git is stopped", async () => {
    const k = kiln();
    const bin = join(dir, "bin");
    mkdirSync(bin);
    // A git that never ends: exec replaces the shell, so the kill reaches the one process.
    writeFileSync(join(bin, "git"), "#!/bin/sh\nexec sleep 30\n", { mode: 0o755 });
    const started = Date.now();
    const r = await statusline(
      { workspace: { current_dir: k } },
      { as: "alpha", path: `${bin}:${process.env.PATH ?? ""}` },
    );
    expect(r.code).toBe(0);
    expect(r.out).toBe(`alpha \u00b7 ${basename(k)}\n`);
    expect(Date.now() - started).toBeLessThan(5000);
  }, 15000);
});
