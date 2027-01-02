// What the tests of notifications share (4e5c): a home folder, a workspace and a daemon of their own,
// with a clock that the test moves. Nothing here can reach a real agent (i-1de4).
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach } from "vitest";
import { parse, stringify } from "yaml";
import { type Entry, processStart, readEntry } from "../src/core/agents.ts";
import type { Notification } from "../src/core/notifications.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { type FakeClock, fakeClock } from "./fake-clock.ts";
import { killAllFakes } from "./fake-process.ts";
import { currentForm } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;

export interface Ran {
  out: string;
  err: string;
  code: number | null;
}

export interface Place {
  dir: string;
  ws: string;
  /** Another workspace on the same computer. */
  other: string;
  clock: FakeClock;
  url(): string;
  start(): Promise<Daemon>;
  stop(): Promise<void>;
  config(c: Record<string, string>): void;
  /** Make an agent of the workspace; `over` are fields of its entry. */
  agent(name: string, over?: Partial<Entry>): void;
  /** The fields of an entry whose launcher is a process that runs. */
  running(pid?: number): Partial<Entry>;
  file(name: string): string;
  /** What the agent's file holds. */
  kept(name: string): Notification[];
  keep(name: string, list: Partial<Notification>[]): void;
  /** The command of an agent, or with no `as` of the human. */
  flume(args: string[], o?: RunOptions): Promise<Ran>;
  spawn(args: string[], o?: RunOptions): ChildProcess;
  api(
    method: string,
    path: string,
    body?: unknown,
    as?: string,
  ): Promise<{ status: number; body: any }>;
  /** Report an agent's context, as its status line does. */
  context(name: string, tokens: number, session: string): Promise<void>;
  /** Make a task and return its ID. */
  task(title: string, more?: Record<string, unknown>, as?: string): Promise<string>;
}

export interface RunOptions {
  as?: string;
  session?: string;
  env?: Record<string, string>;
  input?: string;
  cwd?: string;
}

/** Use in a test file's top level: each test gets a new place. */
export function place(): Place {
  const savedHome = process.env.HOME;
  const savedConfig = process.env.CLAUDE_CONFIG_DIR;
  let daemon: Daemon | undefined;
  const children: ChildProcess[] = [];
  const p = {} as Place;
  const entryPath = (name: string) => join(p.dir, "home", ".flume", "agents", `${name}.yaml`);
  const env = (o: RunOptions): Record<string, string> => ({
    PATH: process.env.PATH ?? "",
    HOME: join(p.dir, "home"),
    CLAUDE_CONFIG_DIR: join(p.dir, "claude"),
    NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE ?? "",
    ...(o.as ? { AGENT_NAME: o.as } : {}),
    ...(o.session ? { CLAUDE_CODE_SESSION_ID: o.session } : {}),
    ...o.env,
  });
  const record = (url: string) =>
    writeFileSync(
      join(p.ws, ".flume", "daemon.json"),
      JSON.stringify({ url, pid: process.pid, root: p.ws }),
    );
  Object.assign(p, {
    url: () => daemon?.url ?? "",
    async start() {
      daemon = await startDaemon({ root: p.ws, workspace: p.ws, clock: p.clock });
      record(daemon.url);
      return daemon;
    },
    async stop() {
      await daemon?.close();
      daemon = undefined;
    },
    config: (c) => writeFileSync(join(p.ws, ".flume", "config.yaml"), stringify(c)),
    agent(name, over = {}) {
      mkdirSync(join(p.dir, "home", ".flume", "agents"), { recursive: true });
      const time = "2026-01-01T00:00:00.000Z";
      const own = { name, project: "", role: "", pane: "", folder: p.ws, created: time };
      writeFileSync(entryPath(name), stringify({ ...own, last_launch: time, ...over }));
    },
    running: (pid = process.pid) => ({
      launcher_pid: String(pid),
      launcher_start: processStart(pid) as string,
    }),
    file: (name) => join(p.ws, ".flume", "notifications", `${name}.yaml`),
    kept(name) {
      try {
        return parse(readFileSync(p.file(name), "utf8")) ?? [];
      } catch {
        return [];
      }
    },
    keep(name, list) {
      mkdirSync(join(p.ws, ".flume", "notifications"), { recursive: true });
      const at = new Date(p.clock.now()).toISOString();
      const full = { at, kind: "comment", by: "human", text: "a text", read: "" };
      writeFileSync(p.file(name), stringify(list.map((n, i) => ({ id: i + 1, ...full, ...n }))));
    },
    spawn(args, o = {}) {
      const c = spawn("node", [bin, ...args], { cwd: o.cwd ?? p.ws, env: env(o) });
      children.push(c);
      c.stdin?.end(o.input ?? "");
      return c;
    },
    flume(args, o = {}) {
      return new Promise((done) => {
        const c = p.spawn(args, o);
        const r: Ran = { out: "", err: "", code: null };
        c.stdout?.on("data", (x) => {
          r.out += x;
        });
        c.stderr?.on("data", (x) => {
          r.err += x;
        });
        c.on("close", (code) => done({ ...r, code }));
      });
    },
    async api(method, path, body, as) {
      const r = await fetch(`${daemon?.url}${path}`, {
        method,
        headers: { "content-type": "application/json", ...(as ? { "x-flume-agent": as } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: r.status, body: await r.json().catch(() => null) };
    },
    async context(name, tokens, session) {
      const r = await p.api("POST", `/api/agents/${name}/context`, { tokens, session });
      if (r.status !== 200) throw new Error(JSON.stringify(r.body));
    },
    async task(title, more = {}, as) {
      const r = await p.api("POST", "/api/tasks", { title, area: "misc", ...more }, as);
      if (r.status !== 201) throw new Error(JSON.stringify(r.body));
      return r.body.id;
    },
  } satisfies Partial<Place>);

  beforeEach(() => {
    p.dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-notify-")));
    p.ws = join(p.dir, "ws");
    p.other = join(p.dir, "other");
    for (const d of ["home", "ws/.flume", "other/.flume"])
      mkdirSync(join(p.dir, d), { recursive: true });
    currentForm(p.ws);
    p.clock = fakeClock();
    process.env.HOME = join(p.dir, "home");
    process.env.CLAUDE_CONFIG_DIR = join(p.dir, "claude");
  });
  afterEach(async () => {
    for (const c of children.splice(0)) c.kill("SIGKILL");
    await p.stop();
    killAllFakes();
    process.env.HOME = savedHome;
    if (savedConfig === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = savedConfig;
    rmSync(p.dir, { recursive: true, force: true });
  });
  return p;
}

/** Wait until `seen` gives something true, for a few seconds at most; what it gave. */
export async function until<T>(seen: () => T | Promise<T>, ms = 8000): Promise<T> {
  for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 20))) {
    const v = await seen();
    if (v || Date.now() > end) return v;
  }
}

/** One agent's entry as it is now. */
export const entryOf = (name: string): Entry => readEntry(name) as Entry;
