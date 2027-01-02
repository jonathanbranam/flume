// What flume does by itself (dmqu): r-420c of design/specs/agent.md. Processes are counted, not timed.
import { execFile, spawn, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stringify } from "yaml";
import { livenessOf, otherAgentIn, processStart, readEntry } from "../src/core/agents.ts";
import { createContext } from "../src/daemon/context.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { createNotify, type Notify } from "../src/daemon/notify.ts";
import { doneAgent, dropAllWork, startAgent, stopAgent } from "../src/daemon/sessions.ts";
import { createWatch } from "../src/daemon/watch.ts";
import { type Processes, standIns } from "./count-work.ts";
import { fakeClock } from "./fake-clock.ts";
import {
  claudeScreen,
  claudeState,
  fakeLauncher,
  fakeProcess,
  gone,
  killAllFakes,
  killFake,
} from "./fake-process.ts";
import { installTmux, looksIn, noteIn, sentIn, typedIn } from "./fake-tmux.ts";
import { bin, documentedWorkspace, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const NAMES = [
  "PATH",
  "HOME",
  "CLAUDE_CONFIG_DIR",
  "FLUME_SESSION_POLL_MS",
  "FLUME_SESSION_IDLE_TIMEOUT_MS",
];
let saved: [string, string | undefined][] = [];
let top: string;
let ws: string;
let processes: Processes;
let d: Daemon | undefined;
let context: ReturnType<typeof createContext> | undefined;
let notify: Notify | undefined;

beforeEach(() => {
  saved = NAMES.map((n) => [n, process.env[n]]);
  const made = sandbox("flume-background-");
  top = made.top;
  ws = documentedWorkspace(top, "ws");
  write(ws, {
    ".flume/config.yaml": "root: raft-flume\nagents: managed\npush_tasks_repo: false\n",
  });
  // The made-up tmux is found before the real one, and the stand-in for tmux becomes it.
  mkdirSync(join(top, "fake"));
  mkdirSync(join(top, "st"));
  installTmux(join(top, "fake"), join(top, "st"));
  process.env.PATH = `${join(top, "fake")}${delimiter}${process.env.PATH}`;
  processes = standIns(join(top, "work"));
  process.env.PATH = processes.path;
  process.env.HOME = made.home;
  process.env.CLAUDE_CONFIG_DIR = join(top, "claude");
});
afterEach(async () => {
  context?.close();
  context = undefined;
  notify?.close();
  notify = undefined;
  await d?.close();
  d = undefined;
  killAllFakes();
  vi.restoreAllMocks();
  for (const [name, value] of saved)
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  rmSync(top, { recursive: true, force: true });
});

const root = () => join(ws, "raft-flume");
const entry = (name: string, more: Record<string, string> = {}) =>
  write(process.env.HOME as string, {
    [`.flume/agents/${name}.yaml`]: stringify({
      name,
      project: "",
      role: "",
      pane: "",
      created: "x",
      last_launch: "x",
      ...more,
    }),
  });
const launcher = (pid: number) => ({
  launcher_pid: String(pid),
  launcher_start: processStart(pid) as string,
});
/** The transcript of a session, with `tokens` in use, changed at the second `at`. */
const transcript = (session: string, tokens: number, at: number) => {
  const file = join(top, "claude/projects/p", `${session}.jsonl`);
  const usage = { input_tokens: tokens };
  write(top, {
    [`claude/projects/p/${session}.jsonl`]: `${JSON.stringify({ message: { usage } })}\n`,
  });
  utimesSync(file, at, at);
};
/** So many running agents of the workspace, each with a session. */
async function running(count: number): Promise<string[]> {
  const names = Array.from({ length: count }, (_, i) => `agent${i}`);
  for (const name of names) {
    const own = launcher(await fakeProcess());
    entry(name, { folder: ws, claude_session: `s-${name}`, ...own });
  }
  return names;
}
/** The daemon's look at the contexts, here only when a test asks for it. */
const makeContext = () => {
  notify = createNotify(ws);
  return createContext(ws, root(), notify, 3_600_000);
};
const tokens = (name: string) => readEntry(name)?.context_tokens;
const now = () => Math.floor(Date.now() / 1000);

describe("one process check for all agents", () => {
  it("says how it stands with agents, and starts none (ze2a)", async () => {
    const pid = await fakeProcess();
    entry("runs", { folder: ws, ...launcher(pid) });
    entry("ended", { folder: ws });
    entry("other", { folder: top, ...launcher(pid) });
    notify = createNotify(ws);
    processes.clear();
    const names = ["runs", "ended", "other", "missing", "../x"];
    expect(names.map((n) => notify?.stateOf(n))).toEqual([
      ...["no way", "not running"],
      ...[undefined, undefined, undefined],
    ]);
    expect(processes.calls()).toEqual([]);
  });

  it("tells running, ended, reused and out-of-range process IDs apart", async () => {
    const [a, b] = [await fakeProcess(), await fakeProcess()];
    const was = launcher(b);
    killFake(b);
    await gone(b);
    const e = (more: Record<string, string>) => ({
      ...{ name: "x", project: "", role: "", pane: "", created: "", last_launch: "" },
      ...more,
    });
    const entries = [
      e(launcher(a)),
      e(was),
      e({ ...launcher(a), launcher_start: "Thu Jan  1 00:00:00 1970" }),
      e({ launcher_pid: "99999999999", launcher_start: "x" }),
      e({}),
      undefined,
    ];
    processes.clear();
    const live = livenessOf(entries);
    expect(processes.calls()).toHaveLength(1);
    expect(entries.map((x) => live.get(x))).toEqual(["yes", "no", "no", "unknown", "no", "no"]);
    processes.clear();
    expect([...livenessOf(entries.slice(3)).values()]).toEqual(["unknown", "no", "no"]);
    expect(processes.calls()).toEqual([]);
    writeFileSync(join(top, "fake/ps"), "#!/bin/sh\necho no >&2\nexit 1\n", { mode: 0o755 });
    process.env.PATH = `${join(top, "fake")}${delimiter}${process.env.PATH}`;
    const without = livenessOf(entries);
    expect(entries.map((x) => without.get(x))).toEqual([
      ...["unknown", "unknown", "unknown", "unknown"],
      ...["no", "no"],
    ]);
  });
});

describe("reading the transcripts (r-420c)", () => {
  it.each([1, 20])("s-a120: starts nothing when nothing is new, with %i agents", async (count) => {
    const names = await running(count);
    context = makeContext();
    for (const name of names) transcript(`s-${name}`, 7, now());
    context.poll();
    expect(names.map(tokens)).toEqual(names.map(() => "7"));
    processes.clear();
    for (let i = 0; i < 20; i++) context.poll();
    expect(processes.calls()).toEqual([]);
  });

  it("s-2a71: agents that another has started", async () => {
    const line = (file: string) => `raft-flume/flume/workspace/workflows/line/${file}`;
    write(ws, {
      [line("workflow.md")]: "---\nname: line\ndescription: x\n---\n\n# line\n",
      [line("workflow.yaml")]: "steps:\n  draft:\n",
      [line("instructions/draft.md")]: "# draft\n\nDo it.\n",
    });
    d = await startDaemon({ root: root(), workspace: ws, contextPollMs: 3_600_000 });
    entry("lead", { folder: ws });
    const clock = fakeClock();
    const at = (minutes: number) => new Date(clock.now() - minutes * 60_000).toISOString();
    for (let i = 0; i < 20; i++) {
      const own = { folder: ws, started_by: "lead", started_at: at(60) };
      if (i % 3 === 0) entry(`agent${i}`, { ...own, last_launch: at(90) });
      else if (i % 3 === 1) entry(`agent${i}`, { ...own, last_launch: at(50) });
      else {
        const pid = await fakeProcess();
        claudeState(join(top, "claude"), pid, "idle", Date.now(), clock.now() - 40 * 60_000);
        const session = { ...launcher(pid), claude_pid: String(pid) };
        entry(`agent${i}`, { ...own, ...session, last_launch: at(50) });
      }
      const task = { title: `T${i}`, area: "misc", workflow: "line", assignee: `agent${i}` };
      const r = await fetch(`${d.url}/api/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(task),
      });
      expect(r.status, await r.clone().text()).toBe(201);
    }
    const told: string[] = [];
    const quiet = { notify: (to: string, n: { kind: string }) => told.push(`${to} ${n.kind}`) };
    const watch = createWatch(ws, root(), quiet as unknown as Notify, clock);
    processes.clear();
    for (let i = 0; i < 20; i++) clock.move(60_000);
    watch.close();
    expect(processes.calls()).toEqual([]);
    const count = (kind: string) => told.filter((t) => t === `lead ${kind}`).length;
    expect([count("not-started"), count("ended"), count("idle")]).toEqual([7, 7, 6]);
    expect(told).toHaveLength(20);
  });

  it.each([1, 20])("s-2b20: starts one process a look, with %i agents", async (count) => {
    const names = await running(count);
    context = makeContext();
    processes.clear();
    for (let i = 1; i <= 20; i++) {
      for (const name of names) transcript(`s-${name}`, 100 + i, now() + i);
      context.poll();
      expect(names.map(tokens)).toEqual(names.map(() => String(100 + i)));
    }
    expect(processes.calls()).toHaveLength(20);
    expect(processes.calls("ps")).toHaveLength(20);
  });

  it("s-7a74: looks again after a failed check, and when the agent is launched again", async () => {
    const [name] = (await running(1)) as [string];
    context = makeContext();
    transcript(`s-${name}`, 5, now());
    const path = process.env.PATH;
    mkdirSync(join(top, "broken"));
    writeFileSync(join(top, "broken/ps"), "#!/bin/sh\necho no >&2\nexit 1\n", { mode: 0o755 });
    process.env.PATH = `${join(top, "broken")}${delimiter}${path}`;
    context.poll();
    expect(tokens(name)).toBeUndefined();
    process.env.PATH = path;
    context.poll();
    expect(tokens(name)).toBe("5");

    const pid = Number(readEntry(name)?.launcher_pid);
    killFake(pid);
    await gone(pid);
    transcript(`s-${name}`, 6, now() + 5);
    processes.clear();
    context.poll();
    context.poll();
    expect([tokens(name), processes.calls().length]).toEqual(["5", 1]);
    const again = { ...readEntry(name), ...launcher(await fakeProcess()) };
    entry(name, again as Record<string, string>);
    context.poll();
    expect(tokens(name)).toBe("6");
  });
});

describe("commands that look at all agents (r-420c)", () => {
  it.each([1, 20])("s-b21f: list and prune start one ps, with %i agents", async (count) => {
    const names = await running(count);
    d = await startDaemon({ root: root(), workspace: ws });
    const flume = async (...args: string[]) => {
      processes.clear();
      const env = { ...process.env, FLUME_URL: d?.url };
      const all = [bin, "agent", ...args, "--all-projects", "--json"];
      const { stdout } = await promisify(execFile)("node", all, { cwd: ws, env });
      expect(processes.calls("ps")).toHaveLength(1);
      return JSON.parse(stdout);
    };
    const listed = (await flume("list")) as { name: string; live: string }[];
    expect(listed.map((e) => e.live)).toEqual(names.map(() => "yes"));
    expect((await flume("prune")).names).toEqual([]);
  });
});

const EMPTY = claudeScreen("empty");
const st = (file: string, text: string) => writeFileSync(join(top, "st", file), text);

describe("waiting for one agent (r-420c)", () => {
  it("s-8990: looks less and less often during a long turn, and gives up in time", async () => {
    // As in real use, the wait lasts 1200 times the first pause.
    process.env.FLUME_SESSION_POLL_MS = "5";
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "6000";
    const fake = await fakeLauncher();
    entry("alpha", { folder: ws, pane: "%1", ...launcher(fake.launcher) });
    claudeState(join(top, "claude"), fake.claude, "busy");
    st("panes", "%1 1 alpha\n");
    st("screen", EMPTY);
    const said: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation((x) => {
      said.push(String(x));
      return true;
    });
    const began = Date.now();
    stopAgent("alpha", ws, ws);
    processes.clear();
    while (said.length === 0) await new Promise((r) => setTimeout(r, 20));
    expect(said).toEqual(["flume: alpha was not ended: it stayed busy, so it was not ended\n"]);
    const took = Date.now() - began;
    expect(took).toBeGreaterThanOrEqual(6000);
    expect(took).toBeLessThan(9000);
    const looks = processes.calls("ps").length;
    expect(looks).toBeGreaterThan(10);
    expect(looks).toBeLessThanOrEqual(80);
  });

  // `least` is the wait's own time: twice the idle limit for the note, 120 first pauses for the exit.
  it.each([
    {
      handover: true,
      poll: "5",
      idle: "3000",
      least: 6000,
      looks: 80,
      why: /^it wrote no handover note in time/,
    },
    {
      handover: false,
      poll: "20",
      idle: "6000",
      least: 2400,
      looks: 40,
      why: /^the agent did not exit$/,
    },
  ])("s-7582: looks less and less often for what does not come, handover $handover", async (c) => {
    process.env.FLUME_SESSION_POLL_MS = c.poll;
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = c.idle;
    const keys = join(top, "st");
    const fake = await fakeLauncher({ note: noteIn(keys, "alpha") });
    entry("alpha", { folder: ws, pane: "%1", ...launcher(fake.launcher) });
    claudeState(join(top, "claude"), fake.claude, "idle");
    st("panes", "%1 1 alpha\n");
    st("screen", EMPTY);
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    notify = createNotify(ws);
    const wait = () => new Promise((r) => setTimeout(r, 10));
    doneAgent("alpha", ws, root(), { handover: c.handover });
    // The request is made at once, and alpha is told to end a moment later.
    while (!c.handover && typedIn(keys).length === 0) await wait();
    const began = Date.now();
    processes.clear();
    while (readEntry("alpha")?.end_failed === undefined) await wait();
    expect(readEntry("alpha")?.end_failed).toMatch(c.why);
    // The wait begins a moment after that, and never before it.
    const took = Date.now() - began;
    expect(took).toBeGreaterThanOrEqual(c.least - 50);
    expect(took).toBeLessThan(c.least + 3000);
    const looks = processes.calls("ps").length;
    expect(looks).toBeGreaterThan(5);
    expect(looks).toBeLessThanOrEqual(c.looks);
  });

  it("s-4f26: starts no ps while it holds back for an input line that cannot be seen", async () => {
    process.env.FLUME_SESSION_POLL_MS = "5";
    const keys = join(top, "st");
    const fake = await fakeLauncher({ note: noteIn(keys, "alpha") });
    entry("alpha", { folder: ws, pane: "%1", ...launcher(fake.launcher) });
    claudeState(join(top, "claude"), fake.claude, "idle");
    st("panes", "%1 1 alpha\n");
    st("screen", claudeScreen("small-full-empty"));
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    stopAgent("alpha", ws, root());
    while (readEntry("alpha")?.end_held === undefined) await wait(1);
    processes.clear();
    // By now each pause is 20 times the first, 100 ms.
    await wait(1000);
    const before = looksIn(keys);
    await wait(1000);
    const looks = looksIn(keys) - before;
    expect(looks).toBeGreaterThan(1);
    expect(looks).toBeLessThanOrEqual(11);
    expect(processes.calls("ps")).toEqual([]);
    st("screen", EMPTY);
    while (typedIn(keys).length === 0) await wait(10);
    expect(typedIn(keys)).toEqual(["SIGTERM alpha"]);
  });

  it("s-cdb9: asks once what runs in the panes to choose one", async () => {
    const lines: string[] = [];
    for (let i = 1; i <= 5; i++)
      lines.push(`%${i} ${await fakeProcess(i < 5 ? "parent" : "leaf")}  @1 $1 1  ${ws}\n`);
    st("panes", lines.join(""));
    st("screen", "user@host $ \n");
    entry("alpha");
    processes.clear();
    expect(startAgent("alpha", ws, root()).pane).toBe("%5");
    expect(sentIn(join(top, "st")).join()).toContain("flume agent --name alpha");
    expect(processes.calls("ps").filter((c) => c.startsWith("ps -A"))).toHaveLength(1);
  });

  /** A launcher on record that has ended: its process ID is another process's now. */
  const ended = { launcher_pid: String(process.pid), launcher_start: "Thu Jan  1 00:00:00 1970" };

  it("s-df34: starts as many ps to choose a pane among 20 agents of each sort as among 1", async () => {
    const shell = await fakeProcess("leaf");
    const busy = await fakeProcess("parent");
    const runs = launcher(await fakeProcess());
    st("screen", "user@host $ \n");
    const counts: number[] = [];
    for (const count of [1, 20]) {
      const lines: string[] = [];
      for (let i = 1; i <= count; i++) {
        entry(`runs${i}`, { folder: ws, pane: `%${100 + i}`, ...runs });
        lines.push(`%${100 + i} ${busy} runs${i} @1 $1 1  ${ws}\n`);
        entry(`flexible${i}`, { folder: ws, pane: `%${200 + i}`, flexible: "true", ...ended });
        lines.push(`%${200 + i} ${busy} flexible${i} @1 $1 1  ${ws}\n`);
        entry(`ended${i}`, { folder: ws, pane: "%300", ...ended });
      }
      // The free pane comes last, so every other one is looked at before it.
      st("panes", `${lines.join("")}%300 ${shell}  @1 $1 1  ${ws}\n`);
      const name = `new${count}`;
      // It ran before, so flume has to check that it does not run now.
      entry(name, { folder: ws, ...ended });
      processes.clear();
      const { pane } = startAgent(name, ws, root(), { max: 100 });
      const ps = processes.calls("ps");
      expect(pane).toBe("%300");
      expect(ps.filter((c) => c.startsWith("ps -A"))).toHaveLength(1);
      counts.push(ps.length);
      // The next round starts with nobody coming up in the free pane.
      await dropAllWork();
    }
    expect(counts[1]).toBe(counts[0]);
    expect(counts[1]).toBeLessThanOrEqual(5);
  });

  it("asks once which of the agents recorded in a pane are there", () => {
    for (let i = 1; i <= 20; i++) entry(`ended${i}`, { pane: "%1", ...ended });
    processes.clear();
    expect(otherAgentIn("alpha", "%1")).toBeUndefined();
    expect(processes.calls("ps")).toHaveLength(1);
  });
});

describe("nothing is left behind (r-420c)", () => {
  /** The processes of the group that `pid` leads. */
  const group = (pid: number) =>
    spawnSync("ps", ["-A", "-o", "pid=", "-o", "pgid="], { encoding: "utf8" })
      .stdout.split("\n")
      .map((l) => l.trim().split(/\s+/))
      .filter(([, leader]) => Number(leader) === pid);

  it("s-2055: no file and no process, however often it is used", async () => {
    const temporary = join(top, "tmp");
    mkdirSync(temporary);
    write(ws, { "proj/docs/one.md": "[two](two.md)\n" });
    let first: string[] = [];
    for (let time = 1; time <= 5; time++) {
      const child = spawn("node", [bin, "serve"], {
        cwd: ws,
        env: { ...process.env, TMPDIR: temporary },
        stdio: ["ignore", "pipe", "ignore"],
        // It leads a group of its own, in which all it starts stays.
        detached: true,
      });
      const pid = child.pid as number;
      const exited = new Promise((r) => child.once("exit", r));
      try {
        const url = await serveAddress(child);
        // The page itself is 503 where the UI is not built.
        for (const path of [
          "/docs/proj/docs/one.md",
          "/api/documents/file?repo=proj&path=docs/one.md",
          "/api/documents/lookup?repo=proj&path=docs/two.md&name=one",
          "/api/documents/folder?repo=proj&path=docs",
          "/api/documents/files",
          "/api/documents/recent",
        ])
          expect([200, 503], path).toContain((await fetch(url + path)).status);
        if (time === 3) {
          processes.clear();
          processes.hold("--exclude-standard");
          void fetch(`${url}/api/documents/files`).catch(() => {});
          while (processes.calls().length === 0) await new Promise((r) => setTimeout(r, 10));
        }
      } finally {
        child.kill("SIGTERM");
      }
      await exited;
      // The stand-in's own sleep of 20 ms may outlive it; flume's git may not.
      for (let i = 0; i < 20 && group(pid).length > 0; i++)
        await new Promise((r) => setTimeout(r, 25));
      expect(group(pid)).toEqual([]);
      processes.release();
      expect(readdirSync(temporary)).toEqual([]);
      const files = readdirSync(join(ws, ".flume"), { recursive: true }).map(String).sort();
      if (time === 1) first = files;
      expect(files).toEqual(first);
    }
  });
});
