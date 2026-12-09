import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { processStart } from "../src/core/agents.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const savedHome = process.env.HOME;
let dir: string;
let ws: string;
let d: Daemon | undefined;

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-context-")));
  mkdirSync(join(dir, "home"));
  ws = join(dir, "ws");
  mkdirSync(join(ws, ".flume"), { recursive: true });
  process.env.HOME = join(dir, "home");
});
afterEach(async () => {
  await d?.close();
  d = undefined;
  process.env.HOME = savedHome;
  rmSync(dir, { recursive: true, force: true });
});

const config = (c: Record<string, string>) =>
  writeFileSync(join(ws, ".flume", "config.yaml"), stringify(c));
const entry = (name: string) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(dir, "home", ".flume", "agents", `${name}.yaml`),
    stringify({ name, project: "", role: "", pane: "", created: "x", last_launch: "x" }),
  );
};
const start = async () => {
  d = await startDaemon({ root: ws, workspace: ws });
};

function flume(
  args: string[],
  o: { as?: string; input?: string; url?: boolean; cwd?: string } = {},
): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((res) => {
    const env: Record<string, string> = {
      PATH: process.env.PATH ?? "",
      HOME: process.env.HOME ?? "",
      FLUME_URL: o.url === false ? "" : (d?.url ?? ""),
    };
    if (o.as) env.AGENT_NAME = o.as;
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
    expect(r.out).toContain("6k");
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
    expect(text[0]).toMatch(/CONTEXT$/);
    expect(text.find((l) => l.startsWith("alpha"))).toMatch(/123k$/);
    expect(text.find((l) => l.startsWith("beta"))).toMatch(/ -$/);
    const json = JSON.parse((await flume(["agent", "list", "--json"])).out);
    expect(json.find((e: any) => e.name === "alpha").context_tokens).toBe(123456);
    expect(json.find((e: any) => e.name === "beta").context_tokens).toBeNull();
  });

  it("s-c0c7 notice at the first threshold", async () => {
    entry("alpha");
    config({ context_notice_tokens: "1000", context_final_tokens: "2000" });
    await start();
    await report("alpha", 1500);
    const a = await flume(["task", "list"], { as: "alpha" });
    const b = await flume(["task", "list"], { as: "alpha" });
    expect(a.err).toContain("may be time to write a handover note");
    expect(b.err).not.toContain("handover");
    expect([a.code, b.code]).toEqual([0, 0]);
  });

  it("s-c0c8 final notice with management off", async () => {
    entry("alpha");
    config({ context_notice_tokens: "1000", context_final_tokens: "2000" });
    await start();
    await report("alpha", 2500);
    const r = await flume(["task", "list"], { as: "alpha" });
    expect(r.err).toContain("Write a handover note now");
    expect(r.err).toContain("ask the human to restart you");
  });

  it("s-c0c9 final notice with management on", async () => {
    entry("alpha");
    config({ agents: "managed", context_final_tokens: "2000", context_restart_minutes: "5" });
    await start();
    await report("alpha", 2500);
    const r = await flume(["task", "list"], { as: "alpha" });
    expect(r.err).toContain("Write a handover note now");
    expect(r.err).toContain("restarted in 5 minutes");
  });

  it("s-c0d0 default thresholds", async () => {
    entry("alpha");
    await start();
    await report("alpha", 199000);
    await report("alpha", 200000);
    const r = await flume(["task", "list"], { as: "alpha" });
    expect(r.err).toContain("may be time to write a handover note");
    expect(r.err).not.toContain("Write a handover note now");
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
