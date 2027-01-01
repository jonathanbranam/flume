// Placement, cap and done for agents (fl-g8xa). Every tmux command here goes to a private tmux
// server of its own: its socket lives under a temporary TMUX_TMPDIR, TMUX and TMUX_PANE are
// removed, and HOME is temporary. The panes run sh with a fake flume first on the path.
import { spawn, spawnSync } from "node:child_process";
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
import { parse, stringify } from "yaml";
import { isRunning, processStart, readEntry } from "../src/core/agents.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { restartAgent } from "../src/daemon/sessions.ts";
import { claudeState, fakeLauncher, gone, killAllFakes, killFake } from "./fake-process.ts";
import { currentForm } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const names = [
  "PATH",
  "HOME",
  "SHELL",
  "CLAUDE_CONFIG_DIR",
  "TMUX",
  "TMUX_PANE",
  "TMUX_TMPDIR",
  "FLUME_SESSION_POLL_MS",
];
const saved: Record<string, string | undefined> = {};
let dir: string;
let ws: string;
let d: Daemon | undefined;

const nap = (ms: number) => new Promise((x) => setTimeout(x, ms));
const until = async (f: () => boolean, ms = 4000) => {
  for (let t = 0; t < ms && !f(); t += 20) await nap(20);
};
/** tmux on the private server only (the environment of this process was made private in beforeEach). */
const tm = (...args: string[]): string => {
  if (!process.env.TMUX_TMPDIR?.startsWith(dir) || process.env.TMUX)
    throw new Error("refusing to run tmux outside the private server");
  return spawnSync("tmux", args, { encoding: "utf8", env: process.env }).stdout.trim();
};
const text = (pane: string) => tm("capture-pane", "-p", "-t", pane);
const panesOf = (win: string) => tm("list-panes", "-t", win, "-F", "#{pane_id}").split("\n");
const allPanes = () => tm("list-panes", "-a", "-F", "#{pane_id}").split("\n");
const windows = () => tm("list-windows", "-a", "-F", "#{window_id}").split("\n");
const tag = (pane: string) => tm("show-options", "-p", "-q", "-v", "-t", pane, "@flume_agent");
const winOpt = (pane: string, o: string) => tm("show-options", "-w", "-q", "-v", "-t", pane, o);
const winOf = (pane: string) => tm("display", "-p", "-t", pane, "#{window_id}");
const typedIn = (pane: string, w: string) => text(pane).includes(w);
/** A pane at a shell prompt, ready. */
const ready = async (pane: string) => {
  await until(() => text(pane).trimEnd().endsWith("$"));
  return pane;
};
/** Show claude's empty input line in the pane; the shell's prompt stands below it. */
const showClaude = async (pane: string) => {
  const file = new URL("./screens/empty.txt", import.meta.url).pathname;
  tm("send-keys", "-t", pane, `clear; cat '${file}'`, "Enter");
  await until(() => text(pane).includes("\u276f") && text(pane).trimEnd().endsWith("$"));
};
/** A new window of the epic (or epic-less with ""), with `busy` panes running sleep and `idle` at a prompt. */
async function epicWindow(epic: string, busy: number, idle: number, session = "main") {
  const first = tm("new-window", "-d", "-P", "-F", "#{pane_id}", "-t", `${session}:`, "-n", "w");
  tm("set-option", "-w", "-t", first, "@flume_agents", "1");
  if (epic) tm("set-option", "-w", "-t", first, "@flume_epic", epic);
  const ids = [first];
  for (let i = 1; i < busy + idle; i++)
    ids.push(tm("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", first));
  for (const id of ids) await ready(id);
  for (const id of ids.slice(0, busy)) tm("send-keys", "-t", id, "sleep 600", "Enter");
  await nap(300);
  return { busy: ids.slice(0, busy), idle: ids.slice(busy), window: winOf(first) };
}

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-place-")));
  for (const n of names) saved[n] = process.env[n];
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "home"));
  mkdirSync(join(dir, "tmux"));
  ws = join(dir, "ws");
  mkdirSync(join(ws, ".flume"), { recursive: true });
  currentForm(ws);
  writeFileSync(join(dir, "bin", "flume"), '#!/bin/sh\necho "fake flume $*"\n');
  chmodSync(join(dir, "bin", "flume"), 0o755);
  process.env.PATH = `${join(dir, "bin")}:/usr/bin:/bin`;
  process.env.HOME = join(dir, "home");
  process.env.SHELL = "/bin/sh";
  process.env.CLAUDE_CONFIG_DIR = join(dir, "claude");
  process.env.TMUX_TMPDIR = join(dir, "tmux");
  process.env.FLUME_SESSION_POLL_MS = "20";
  delete process.env.TMUX;
  delete process.env.TMUX_PANE;
  tm("-f", "/dev/null", "new-session", "-d", "-s", "main", "-x", "200", "-y", "50", "-n", "base");
  tm("set-option", "-g", "default-shell", "/bin/sh");
  tm("new-session", "-d", "-s", "two", "-x", "200", "-y", "50");
  writeFileSync(join(ws, ".flume", "config.yaml"), "agents: managed\n");
});
afterEach(async () => {
  try {
    tm("kill-server");
  } catch {}
  killAllFakes();
  await d?.close();
  d = undefined;
  for (const n of names)
    if (saved[n] === undefined) delete process.env[n];
    else process.env[n] = saved[n];
  rmSync(dir, { recursive: true, force: true });
});

const entryPath = (n: string) => join(dir, "home", ".flume", "agents", `${n}.yaml`);
const entry = (n: string, extra: Record<string, string> = {}) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(
    entryPath(n),
    stringify({
      name: n,
      project: "",
      role: "",
      pane: "",
      created: "x",
      last_launch: "x",
      ...extra,
    }),
  );
};
const readE = (n: string) => parse(readFileSync(entryPath(n), "utf8"));
const startD = async () => {
  d = await startDaemon({ root: ws, workspace: ws });
};
const api = async (path: string, method: string, body?: object) => {
  const r = await fetch(`${d?.url}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: r.status, body: (await r.json()) as Record<string, any> };
};
/** An epic and one task under it; their ids. */
async function epicAndTask() {
  const epic = (await api("/api/tasks", "POST", { area: "misc", title: "an epic", kind: "epic" }))
    .body;
  const task = (
    await api("/api/tasks", "POST", {
      area: "misc",
      title: "a task",
      kind: "feature",
      parent: epic.id,
    })
  ).body;
  return { epic: epic.id as string, task: task.id as string };
}
function flume(
  args: string[],
  pane?: string,
): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((res) => {
    const c = spawn(process.execPath, [bin, ...args], {
      cwd: ws,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        FLUME_URL: d?.url ?? "",
        ...(pane ? { TMUX_PANE: pane } : {}),
      },
    });
    let out = "";
    let err = "";
    c.stdout.on("data", (x) => {
      out += x;
    });
    c.stderr.on("data", (x) => {
      err += x;
    });
    c.on("close", (code) => res({ out, err, code }));
  });
}

describe("start places an agent that has no pane", () => {
  it("s-f8a2 an idle shell pane in the epic's window is reused", async () => {
    await startD();
    const { epic, task } = await epicAndTask();
    const w = await epicWindow(epic, 1, 1);
    entry("alpha");
    const panes = allPanes().length;
    const wins = windows().length;
    const r = await flume(["agent", "start", "--name", "alpha", "--task", task]);
    expect(r.code).toBe(0);
    await until(() => typedIn(w.idle[0] as string, "fake flume agent --name alpha"));
    expect(tag(w.idle[0] as string)).toBe("alpha");
    expect(allPanes().length).toBe(panes);
    expect(windows().length).toBe(wins);
  });

  it("s-f8a3 a window of the epic with room is split", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const w = await epicWindow(epic, 1, 0);
    entry("alpha");
    const wins = windows().length;
    const r = await flume(["agent", "start", "--name", "alpha", "--epic", epic]);
    expect(r.code).toBe(0);
    const now = panesOf(w.window);
    expect(now.length).toBe(2);
    const added = now.find((p) => p !== w.busy[0]) as string;
    expect(tag(added)).toBe("alpha");
    await until(() => typedIn(added, "fake flume agent --name alpha"));
    expect(windows().length).toBe(wins);
  });

  it("s-f8a9 an epic's window in another session is used before a new window", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const w = await epicWindow(epic, 1, 1, "main");
    const asker = tm("list-panes", "-t", "two:", "-F", "#{pane_id}").split("\n")[0] as string;
    entry("alpha");
    const panes = allPanes().length;
    const wins = windows().length;
    const r = await flume(["agent", "start", "--name", "alpha", "--epic", epic], asker);
    expect(r.code).toBe(0);
    await until(() => typedIn(w.idle[0] as string, "fake flume agent --name alpha"));
    expect(tag(w.idle[0] as string)).toBe("alpha");
    expect(allPanes().length).toBe(panes);
    expect(windows().length).toBe(wins);
  });

  it("s-f8a4 a full window gets a new window for the epic", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const w = await epicWindow(epic, 6, 0);
    const asker = tm("list-panes", "-t", "two:", "-F", "#{pane_id}").split("\n")[0] as string;
    entry("alpha");
    const wins = windows();
    const r = await flume(["agent", "start", "--name", "alpha", "--epic", epic], asker);
    expect(r.code).toBe(0);
    const added = windows().filter((x) => !wins.includes(x));
    expect(added.length).toBe(1);
    const pane = panesOf(added[0] as string)[0] as string;
    expect(tm("display", "-p", "-t", pane, "#{session_name} #{window_name}")).toBe(`two ${epic}`);
    expect(winOpt(pane, "@flume_epic")).toBe(epic);
    expect(winOpt(pane, "@flume_agents")).toBe("1");
    expect(tag(pane)).toBe("alpha");
    await until(() => typedIn(pane, "fake flume agent --name alpha"));
    expect(panesOf(w.window).length).toBe(6);
  });

  it("s-f8a5 no epic uses the asking agent's window, then a new agents window", async () => {
    await startD();
    const w = await epicWindow("", 1, 0);
    const coord = w.busy[0] as string;
    tm("set-option", "-p", "-t", coord, "@flume_agent", "coord");
    entry("alpha");
    entry("beta");
    let r = await flume(["agent", "start", "--name", "alpha"], coord);
    expect(r.code).toBe(0);
    expect(panesOf(w.window).length).toBe(2);
    const alpha = panesOf(w.window).find((p) => tag(p) === "alpha");
    expect(alpha).toBeTruthy();
    for (let i = 0; i < 4; i++) {
      const p = tm("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", coord);
      tm("set-option", "-p", "-t", p, "@flume_agent", `x${i}`);
      entry(`x${i}`, { pane: p });
    }
    expect(panesOf(w.window).length).toBe(6);
    const wins = windows();
    r = await flume(["agent", "start", "--name", "beta"], coord);
    expect(r.code).toBe(0);
    const added = windows().filter((x) => !wins.includes(x));
    expect(added.length).toBe(1);
    const pane = panesOf(added[0] as string)[0] as string;
    expect(tm("display", "-p", "-t", pane, "#{session_name} #{window_name}")).toBe("main agents");
    expect(winOpt(pane, "@flume_epic")).toBe("");
    expect(tag(pane)).toBe("beta");
  });

  it("s-f8a6 two starts at once choose different panes", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const w = await epicWindow(epic, 1, 1);
    entry("alpha");
    entry("beta");
    const rs = await Promise.all([
      flume(["agent", "start", "--name", "alpha", "--epic", epic]),
      flume(["agent", "start", "--name", "beta", "--epic", epic]),
    ]);
    expect(rs.map((r) => r.code)).toEqual([0, 0]);
    const a = allPanes().find((p) => tag(p) === "alpha");
    const b = allPanes().find((p) => tag(p) === "beta");
    expect(a && b && a !== b).toBe(true);
    await until(
      () => typedIn(a as string, "agent --name alpha") && typedIn(b as string, "agent --name beta"),
    );
    expect(text(a as string).match(/fake flume agent --name/g)?.length).toBe(1);
    expect(text(b as string).match(/fake flume agent --name/g)?.length).toBe(1);
    expect(panesOf(w.window).length).toBe(3);
  });

  it("s-f8a7 a refused start leaves nothing behind", async () => {
    await startD();
    const { task } = await epicAndTask();
    entry("alpha");
    const panes = allPanes();
    const wins = windows();
    const bad = [
      ["--task", "nope"],
      ["--epic", task],
    ];
    for (const o of bad) {
      const r = await flume(["agent", "start", "--name", "alpha", ...o]);
      expect(r.code).toBe(1);
      expect(r.err).toContain("flume:");
    }
    const both = await flume(["agent", "start", "--name", "alpha", "--task", task, "--epic", task]);
    expect(both.code).toBe(2);
    expect(allPanes()).toEqual(panes);
    expect(windows()).toEqual(wins);
    for (const p of panes) expect(text(p)).not.toContain("fake flume");
  });

  it("s-f8a8 an agent with a pane keeps it", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const pane = await ready(allPanes()[0] as string);
    entry("beta", { pane, folder: ws });
    const panes = allPanes().length;
    const wins = windows().length;
    const r = await flume(["agent", "start", "--name", "beta", "--epic", epic]);
    expect(r.code).toBe(0);
    await until(() => typedIn(pane, "fake flume agent --name beta"));
    expect(tag(pane)).toBe("beta");
    expect(allPanes().length).toBe(panes);
    expect(windows().length).toBe(wins);
  });
});

/** A pane ID of no pane. */
const GONE = "%9999";
/** How many panes and windows there are. */
const count = () => [allPanes().length, windows().length];
/** Start an agent, which must succeed; the pane it was given. */
const started = async (name: string, ...args: string[]) => {
  const r = await flume(["agent", "start", "--name", name, ...args]);
  expect([r.code, r.err]).toEqual([0, ""]);
  return readE(name).pane as string;
};
/** The made-up flume was launched for `name` in `pane`, which has its label. */
const launchedIn = async (name: string, pane: string) => {
  expect(tag(pane)).toBe(name);
  await until(() => typedIn(pane, `fake flume agent --name ${name}`));
  expect(typedIn(pane, `fake flume agent --name ${name}`), text(pane)).toBe(true);
};
/** An entry saying that the agent runs in `pane`, launched in `folder`. */
const live = async (name: string, pane: string, folder = ws) => {
  const fake = await fakeLauncher();
  entry(name, {
    pane,
    folder,
    launcher_pid: String(fake.launcher),
    launcher_start: processStart(fake.launcher) as string,
  });
  return fake;
};
/** A program runs in the pane. */
const occupy = async (pane: string) => {
  await ready(pane);
  tm("send-keys", "-t", pane, "sleep 600", "Enter");
  await nap(300);
};

describe("an agent whose own pane cannot be used gets another (jbzp)", () => {
  it("s-e821 a busy or missing pane sends the agent to another pane", async () => {
    await startD();
    const w = await epicWindow("", 1, 0);
    const old = w.busy[0] as string;
    entry("beta", { pane: old, folder: ws });
    entry("gamma", { pane: GONE, folder: ws });
    const before = text(old);
    const wins = windows().length;
    const beta = await started("beta");
    const gamma = await started("gamma");
    expect(new Set([old, beta, gamma]).size).toBe(3);
    expect(panesOf(w.window).sort()).toEqual([old, beta, gamma].sort());
    await launchedIn("beta", beta);
    await launchedIn("gamma", gamma);
    expect(text(old)).toBe(before);
    expect(windows().length).toBe(wins);
    tm("kill-pane", "-t", gamma);
    const again = await started("gamma", "--new-window");
    expect(windows().length).toBe(wins + 1);
    expect(panesOf(winOf(again))).toEqual([again]);
    await launchedIn("gamma", again);
  });

  it("s-7920 an editor in the agent's pane is left alone", async () => {
    await startD();
    const old = allPanes()[0] as string;
    await occupy(old);
    tm("set-option", "-p", "-t", old, "@flume_agent", "alpha");
    const fake = await live("alpha", old);
    killFake(fake.launcher);
    await gone(fake.launcher);
    const before = text(old);
    const [panes, wins] = count() as [number, number];
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect(r.code, r.err).toBe(0);
    const pane = readE("alpha").pane;
    expect(pane).not.toBe(old);
    expect(winOf(pane)).toBe(winOf(old));
    await launchedIn("alpha", pane);
    expect(text(old)).toBe(before);
    expect(tag(old)).toBe("");
    expect(count()).toEqual([panes + 1, wins]);
  });

  it("s-79b8 the pane an agent leaves loses its label", async () => {
    await startD();
    const old = allPanes()[0] as string;
    await occupy(old);
    tm("set-option", "-p", "-t", old, "@flume_agent", "alpha");
    entry("alpha", { pane: old, folder: ws });
    const r = await api("/api/agents/alpha/start", "POST", {});
    expect(r.status).toBe(200);
    expect(r.body.pane).not.toBe(old);
    expect([tag(old), tag(r.body.pane), readE("alpha").pane]).toEqual(["", "alpha", r.body.pane]);
  });

  it("s-9bd3 text at the prompt of the agent's own pane", async () => {
    await startD();
    const old = await ready(allPanes()[0] as string);
    tm("send-keys", "-t", old, "-l", "echo half a command");
    await until(() => typedIn(old, "half a command"));
    entry("alpha", { pane: old, folder: ws });
    const before = text(old);
    const pane = await started("alpha");
    expect(pane).not.toBe(old);
    expect(winOf(pane)).toBe(winOf(old));
    await launchedIn("alpha", pane);
    expect(text(old)).toBe(before);
  });

  it("s-9caa a restarting agent keeps its pane", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    const fake = await live("alpha", pane);
    claudeState(join(dir, "claude"), fake.claude, "idle");
    await showClaude(pane);
    entry("beta", { pane, folder: ws });
    // Alpha's end is looked at only now and then, so that there is time for beta's start.
    process.env.FLUME_SESSION_POLL_MS = "3000";
    expect(restartAgent("alpha", ws, ws, { noHandover: true }).scheduled).toBe(true);
    await until(() => typedIn(pane, "/exit"));
    killFake(fake.launcher);
    await gone(fake.launcher);
    await ready(pane);
    const r = await api("/api/agents/beta/start", "POST", {});
    expect(r.status).toBe(200);
    process.env.FLUME_SESSION_POLL_MS = "20";
    expect(r.body.pane).not.toBe(pane);
    expect(typedIn(pane, "fake flume")).toBe(false);
    await until(() => typedIn(pane, "fake flume agent --name alpha"), 8000);
    await launchedIn("alpha", pane);
    await launchedIn("beta", r.body.pane);
    expect(readE("alpha").pane).toBe(pane);
    // The restart ends once alpha runs.
    await live("alpha", pane);
    await nap(200);
  });

  it("s-858d no free pane", async () => {
    await startD();
    const w = await epicWindow("", 1, 0);
    entry("alpha", { pane: GONE, folder: ws });
    const [panes, wins] = count() as [number, number];
    const pane = await started("alpha");
    expect(winOf(pane)).toBe(w.window);
    await launchedIn("alpha", pane);
    expect(count()).toEqual([panes + 1, wins]);
  });

  it("s-b46f an agent with no saved pane", async () => {
    await startD();
    const w = await epicWindow("", 1, 1);
    entry("alpha", { folder: ws });
    const before = count();
    expect(await started("alpha")).toBe(w.idle[0]);
    await launchedIn("alpha", w.idle[0] as string);
    expect(count()).toEqual(before);
  });

  for (const args of [[], ["--new-window"]])
    it(`s-37c7 a second start while the shell of a new pane is starting ${args}`, async () => {
      await startD();
      const w = await epicWindow("", 1, 0);
      await live("beta", w.busy[0] as string);
      entry("alpha", { folder: ws });
      // Nothing runs in the pane while this shell starts, and it shows no prompt.
      tm("set-option", "-g", "default-command", `exec perl -e 'sleep 2; exec "/bin/sh"'`);
      const pane = await started("alpha", ...args);
      const before = count();
      const r = await flume(["agent", "start", "--name", "alpha"]);
      expect(r.code).toBe(1);
      expect(r.err).toContain(`agent 'alpha' is just being started in pane ${pane}`);
      await launchedIn("alpha", pane);
      expect(count()).toEqual(before);
      expect(readE("alpha").pane).toBe(pane);
      const runs = allPanes().flatMap((p) => text(p).match(/fake flume agent/g) ?? []);
      expect(runs).toHaveLength(1);
    });

  it("s-32cb every window is full", async () => {
    await startD();
    await epicWindow("", 6, 0);
    await epicWindow("e1", 6, 0);
    entry("alpha", { pane: GONE, folder: ws });
    const [panes, wins] = count() as [number, number];
    const pane = await started("alpha");
    expect(count()).toEqual([panes + 1, wins + 1]);
    expect(panesOf(winOf(pane))).toEqual([pane]);
    expect(tm("display", "-p", "-t", pane, "#{window_name}")).toBe("agents");
    expect([winOpt(pane, "@flume_agents"), winOpt(pane, "@flume_epic")]).toEqual(["1", ""]);
    await launchedIn("alpha", pane);
  });

  it("s-a7dd room only in a window flume did not open", async () => {
    await startD();
    await epicWindow("", 6, 0);
    const its = await ready(allPanes()[0] as string);
    await live("beta", its);
    entry("alpha", { pane: GONE, folder: ws });
    const [panes, wins] = count() as [number, number];
    const pane = await started("alpha");
    expect(pane).not.toBe(its);
    expect(winOf(pane)).toBe(winOf(its));
    await launchedIn("alpha", pane);
    expect(count()).toEqual([panes + 1, wins]);
  });

  it("s-1a2d room only in an epic's window", async () => {
    await startD();
    await epicWindow("", 6, 0);
    const w = await epicWindow("e1", 1, 0);
    entry("alpha", { pane: GONE, folder: ws });
    const [panes, wins] = count() as [number, number];
    const pane = await started("alpha");
    expect(winOf(pane)).toBe(w.window);
    await launchedIn("alpha", pane);
    expect(count()).toEqual([panes + 1, wins]);
  });

  it("s-adb5 a window of another workspace's agents is not used", async () => {
    await startD();
    const other = join(dir, "other");
    mkdirSync(join(other, ".flume"), { recursive: true });
    currentForm(other);
    writeFileSync(join(other, ".flume", "config.yaml"), "agents: managed\n");
    const w = await epicWindow("", 1, 0);
    await live("stranger", w.busy[0] as string, other);
    entry("alpha", { pane: GONE, folder: ws });
    const wins = windows().length;
    const pane = await started("alpha");
    expect(panesOf(w.window)).toEqual(w.busy);
    expect(windows().length).toBe(wins + 1);
    await launchedIn("alpha", pane);
  });

  it("s-548a a window asked for by hand is the epic's", async () => {
    await startD();
    const { epic } = await epicAndTask();
    entry("alpha");
    entry("beta");
    const wins = windows().length;
    const alpha = await started("alpha", "--new-window", "--epic", epic);
    expect(windows().length).toBe(wins + 1);
    expect(tm("display", "-p", "-t", alpha, "#{window_name}")).toBe(epic);
    expect([winOpt(alpha, "@flume_agents"), winOpt(alpha, "@flume_epic")]).toEqual(["1", epic]);
    await launchedIn("alpha", alpha);
    const beta = await started("beta", "--epic", epic);
    expect(winOf(beta)).toBe(winOf(alpha));
    expect(panesOf(winOf(alpha)).length).toBe(2);
    await launchedIn("beta", beta);
    expect(windows().length).toBe(wins + 1);
  });

  it("s-2e04 tmux cannot split a window", async () => {
    await startD();
    const small = await epicWindow("", 1, 0);
    tm("resize-window", "-t", small.window, "-x", "2", "-y", "1");
    const w = await epicWindow("", 1, 0);
    entry("alpha", { pane: GONE, folder: ws });
    const wins = windows().length;
    const pane = await started("alpha");
    expect(winOf(pane)).toBe(w.window);
    await launchedIn("alpha", pane);
    expect(panesOf(small.window)).toEqual(small.busy);
    expect(windows().length).toBe(wins);
  });

  it("s-8bef a free pane in another folder", async () => {
    writeFileSync(join(dir, "bin", "flume"), '#!/bin/sh\necho "fake flume $* in $(pwd)"\n');
    await startD();
    const folder = join(ws, "my repo");
    mkdirSync(folder);
    const [first, second] = (await epicWindow("", 0, 2)).idle as [string, string];
    tm("send-keys", "-t", second, `cd '${folder}'; clear`, "Enter");
    const at = () => tm("display", "-p", "-t", second, "#{pane_current_path}");
    await until(() => at() === folder);
    await ready(second);
    entry("alpha", { pane: GONE, folder });
    entry("beta", { pane: GONE, folder });
    expect([await started("alpha"), await started("beta")]).toEqual([first, second]);
    await launchedIn("alpha", first);
    await launchedIn("beta", second);
    for (const p of [first, second]) expect(text(p)).toContain(`--workspace in ${folder}`);
    expect(text(first)).toContain("cd '");
    expect(text(second)).not.toContain("cd ");
  });

  it("s-8fc0 a start that cannot work is refused", async () => {
    await startD();
    const { task } = await epicAndTask();
    entry("alpha", { role: "tester" });
    const before = [count(), allPanes().map(text)];
    const r = await flume(["agent", "start", "--name", "alpha", "--task", task]);
    expect(r.code).toBe(1);
    expect(r.err).toBe(
      "flume: agent 'alpha' was not started: no role tester (flume agent roles lists the roles). Restore the role, or launch it once by hand with another --role.\n",
    );
    expect([count(), allPanes().map(text)]).toEqual(before);
    const t = (await api(`/api/tasks/${task}`, "GET")).body;
    expect(JSON.stringify(t)).not.toContain("alpha");
  });
});

/** The tests of this name run the real flume in the panes, with a made-up claude. */
describe("a launch labels only the pane it runs in (8ess), and an agent comes back there (jbzp)", () => {
  /**
   * In the panes: the real flume, and a claude that records itself as between turns, shows its empty
   * input line and runs each line it reads, away from the terminal, until /exit.
   */
  beforeEach(() => {
    const scripts = {
      flume: `exec "${process.execPath}" "${bin}" "$@"`,
      claude: `mkdir -p "$CLAUDE_CONFIG_DIR/sessions"
echo "{\\"pid\\":$$,\\"startedAt\\":$(date +%s)000,\\"status\\":\\"idle\\"}" > "$CLAUDE_CONFIG_DIR/sessions/$$.json"
cat "${new URL("./screens/empty.txt", import.meta.url).pathname}"
echo "claude runs as $AGENT_NAME"
while printf '> ' && IFS= read -r line; do
  [ "$line" = /exit ] && exit 0
  sh -c "$line" </dev/null
done`,
    };
    for (const [n, s] of Object.entries(scripts)) {
      writeFileSync(join(dir, "bin", n), `#!/bin/sh\n${s}\n`);
      chmodSync(join(dir, "bin", n), 0o755);
    }
    // A restart gives the launch 120 polls: time enough on a busy computer.
    process.env.FLUME_SESSION_POLL_MS = "100";
  });
  const LEFT = "left the label of pane";
  const type = (pane: string, line: string) => {
    tm("send-keys", "-t", pane, "-l", line);
    tm("send-keys", "-t", pane, "Enter");
  };
  const sure = async (f: () => boolean) => {
    await until(f, 20_000);
    expect(f(), allPanes().map(text).join("\n----\n")).toBe(true);
  };
  const running = (n: string) => isRunning(readEntry(n));
  /** A pane at its shell, in the workspace, where flume finds the test's daemon. */
  const shell = async () => {
    const pane = await ready(allPanes()[0] as string);
    type(pane, `cd ${ws}; export FLUME_URL=${d?.url ?? ""}`);
    return pane;
  };
  const runsIn = async (name: string, pane: string) => {
    type(pane, `clear; flume agent --name ${name} --workspace`);
    await sure(() => running(name) && typedIn(pane, `claude runs as ${name}`));
    expect(tag(pane)).toBe(name);
    return pane;
  };
  const betaRuns = async () => runsIn("beta", await shell());
  const label = (pane: string, name: string) =>
    tm("set-option", "-p", "-t", pane, "@flume_agent", name);

  it("s-d6b0 a launch in a pane labels it", async () => {
    const pane = await shell();
    type(pane, "flume agent --name alpha");
    await sure(() => typedIn(pane, "claude runs as alpha"));
    expect(tag(pane)).toBe("alpha");
    expect(readE("alpha").pane).toBe(pane);
    expect(text(pane)).not.toContain(LEFT);
  });

  it("s-8b9f a launch from a script leaves the label alone", async () => {
    const pane = await shell();
    tm("set-option", "-p", "-t", pane, "@flume_agent", "beta");
    type(pane, "echo | flume agent --name alpha; echo ended $?");
    await sure(() => typedIn(pane, "ended 0"));
    expect(typedIn(pane, "claude runs as alpha")).toBe(true);
    expect(tag(pane)).toBe("beta");
    expect(readE("alpha").pane).toBe("");
    expect(text(pane)).toContain(
      `flume: ${LEFT} ${pane} alone: this launch does not run at that pane's terminal`,
    );
  });

  it("s-6c41 a launch from inside a running agent's session", async () => {
    await startD();
    const pane = await betaRuns();
    type(pane, "flume agent --name alpha --workspace; echo ended $?");
    await sure(() => typedIn(pane, "ended 0"));
    expect(typedIn(pane, "claude runs as alpha")).toBe(true);
    expect(tag(pane)).toBe("beta");
    expect(readE("beta").pane).toBe(pane);
    expect(readE("alpha").pane).toBe("");
    const first = readE("beta").launcher_pid;
    const r = await flume(["agent", "restart", "--name", "beta", "--no-handover"]);
    expect(r.code, r.err).toBe(0);
    await sure(() => running("beta") && readE("beta").launcher_pid !== first);
    expect(readE("beta").pane).toBe(pane);
    expect(tag(pane)).toBe("beta");
  }, 60_000);

  it("s-f40d a pane with another running agent is not relabelled by force", async () => {
    const pane = await betaRuns();
    const tty = tm("display", "-p", "-t", pane, "#{pane_tty}");
    type(pane, `flume agent --name alpha --force --workspace <${tty}`);
    await sure(() => typedIn(pane, "claude runs as alpha"));
    expect(tag(pane)).toBe("beta");
    expect(readE("alpha").pane).toBe("");
    expect(readE("beta").pane).toBe(pane);
    expect(text(pane)).toContain(`flume: ${LEFT} ${pane} alone: agent beta is running in it`);
  }, 60_000);

  it("s-de8c flume starting an agent labels its pane, not the asking agent's", async () => {
    await startD();
    const pane = await betaRuns();
    entry("alpha");
    type(pane, "flume agent start --name alpha");
    await sure(() => running("alpha"));
    const its = readE("alpha").pane;
    expect(allPanes()).toContain(its);
    expect(its).not.toBe(pane);
    expect(tag(its)).toBe("alpha");
    expect(tag(pane)).toBe("beta");
    expect(text(its)).not.toContain(LEFT);
  }, 60_000);

  it("s-41bb a wrong label does not stop a restart", async () => {
    await startD();
    const pane = await runsIn("alpha", await shell());
    label(pane, "beta");
    const before = count();
    const first = readE("alpha").launcher_pid;
    const r = await flume(["agent", "restart", "--name", "alpha", "--no-handover"]);
    expect(r.code, r.err).toBe(0);
    await sure(() => running("alpha") && readE("alpha").launcher_pid !== first);
    expect([readE("alpha").pane, tag(pane)]).toEqual([pane, "alpha"]);
    expect(count()).toEqual(before);
  }, 60_000);

  it("s-6372 a wrong label does not stop a start", async () => {
    await startD();
    const pane = await runsIn("alpha", await shell());
    type(pane, "/exit");
    await sure(() => !running("alpha") && text(pane).trimEnd().endsWith("$"));
    label(pane, "beta");
    const before = count();
    await started("alpha");
    await sure(() => running("alpha"));
    expect([readE("alpha").pane, tag(pane)]).toEqual([pane, "alpha"]);
    expect(count()).toEqual(before);
  }, 60_000);

  it("s-7c5c a pane in use by another agent is left to it", async () => {
    await startD();
    const pane = await betaRuns();
    const free = tm("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", pane);
    await ready(free);
    entry("alpha", { pane, folder: ws });
    const before = count();
    const shown = text(pane);
    expect(await started("alpha")).toBe(free);
    await sure(() => running("alpha") && typedIn(free, "claude runs as alpha"));
    expect([readE("alpha").pane, tag(free)]).toEqual([free, "alpha"]);
    expect([readE("beta").pane, tag(pane), text(pane)]).toEqual([pane, "beta", shown]);
    expect(count()).toEqual(before);
  }, 60_000);

  it("s-8b25 a done agent comes back while another has its pane", async () => {
    await startD();
    const pane = await runsIn("coder", await shell());
    expect((await flume(["agent", "done", "--name", "coder"])).code).toBe(0);
    await sure(() => readE("coder").done === "true" && text(pane).trimEnd().endsWith("$"));
    await runsIn("reviewer", pane);
    const its = await started("coder");
    expect(its).not.toBe(pane);
    expect(winOf(its)).toBe(winOf(pane));
    await sure(() => running("coder"));
    expect([readE("coder").done, tag(its)]).toEqual([undefined, "coder"]);
    expect([readE("reviewer").pane, tag(pane)]).toEqual([pane, "reviewer"]);
    // The split made the reviewer's pane smaller, so its screen is not the same.
    expect(text(pane)).not.toContain("--name coder");
  }, 60_000);

  it("s-432d a failed restart goes away when the agent runs", async () => {
    await startD();
    const note = async (name: string) => {
      const list = await flume(["agent", "list", "--all-projects"]);
      const json = JSON.parse((await flume(["agent", "list", "--all-projects", "--json"])).out);
      const line = list.out.split("\n").find((l) => l.startsWith(name)) ?? "";
      return [
        / (restart failed: .*|-)$/.exec(line)?.[1],
        json.find((e: { name: string }) => e.name === name).restart_failed,
      ];
    };
    const pane = await shell();
    for (const name of ["alpha", "beta"])
      entry(name, { pane: name === "alpha" ? pane : "", folder: ws, restart_failed: "no luck" });
    for (const name of ["alpha", "beta"])
      expect(await note(name)).toEqual(["restart failed: no luck", "no luck"]);
    await runsIn("alpha", pane);
    await started("beta");
    await sure(() => running("beta"));
    for (const name of ["alpha", "beta"]) expect(await note(name)).toEqual(["-", null]);
  }, 60_000);
});

describe("the cap", () => {
  it("s-f8b2 past the cap nothing starts", async () => {
    writeFileSync(join(ws, ".flume", "config.yaml"), "agents: managed\nagents_max: 2\n");
    await startD();
    entry("a", { workspace: ws });
    entry("b", { workspace: ws });
    entry("c", { workspace: ws });
    const panes = allPanes();
    const wins = windows();
    let r = await flume(["agent", "start", "--name", "c"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("cap of 2");
    expect(r.err).toContain("3 of its agents");
    expect(r.err).toContain("flume agent done");
    expect(r.err).toContain("flume agent prune");
    expect(allPanes()).toEqual(panes);
    expect(windows()).toEqual(wins);
    r = await flume(["agent", "restart", "--name", "a"]);
    expect(r.code).toBe(0);
    r = await flume(["agent", "done", "--name", "a"]);
    expect(r.code).toBe(0);
    r = await flume(["agent", "start", "--name", "c"]);
    expect(r.code).toBe(0);
  });

  it("s-f8b3 the default cap is 12", async () => {
    await startD();
    for (let i = 0; i < 13; i++) entry(`a${i}`, { workspace: ws });
    const r = await flume(["agent", "start", "--name", "a12"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("cap of 12");
    expect(r.err).toContain("13 of its agents");
    expect(windows().length).toBe(2);
  });
});

describe("done", () => {
  it("s-f8c2 done ends the session and frees the pane", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    tm("set-option", "-p", "-t", pane, "@flume_agent", "alpha");
    const { launcher, claude } = await fakeLauncher();
    claudeState(join(dir, "claude"), claude, "idle");
    await showClaude(pane);
    entry("alpha", {
      pane,
      folder: ws,
      launcher_pid: String(launcher),
      launcher_start: processStart(launcher) as string,
    });
    const r = await flume(["agent", "done", "--name", "alpha"]);
    expect(r.code).toBe(0);
    await until(() => typedIn(pane, "/exit"));
    expect(typedIn(pane, "/exit")).toBe(true);
    killFake(launcher);
    await gone(launcher);
    await until(() => readE("alpha").done === "true");
    expect(readE("alpha").done).toBe("true");
    expect(tag(pane)).toBe("");
    expect(allPanes()).toContain(pane);
    const l = await flume(["agent", "list", "--all-projects", "--json"]);
    expect(JSON.parse(l.out)[0]).toMatchObject({ name: "alpha", done: true });
    const t = await flume(["agent", "list", "--all-projects"]);
    expect(t.out).toMatch(/alpha\s.*done/);
  });

  it("s-f8c3 a start makes a done agent not done; a never-launched one is marked at once", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    entry("alpha", { pane, folder: ws, done: "true" });
    entry("beta", { done: "false" });
    const r = await flume(["agent", "start", "--name", "alpha"]);
    expect(r.code).toBe(0);
    expect(readE("alpha").done).toBeUndefined();
    const before = text(pane);
    const x = await flume(["agent", "done", "--name", "beta"]);
    expect(x.code).toBe(0);
    expect(readE("beta").done).toBe("true");
    expect(text(pane)).toBe(before);
  });

  it("s-f8c5 an automatic restart leaves a done agent alone", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    entry("alpha", { pane, folder: ws, done: "true" });
    const r = restartAgent("alpha", ws, ws, { auto: true });
    expect(r.started).toBe(false);
    await nap(300);
    expect(typedIn(pane, "fake flume")).toBe(false);
    expect(readE("alpha").done).toBe("true");
    // A restart already waiting does not launch an agent that became done meanwhile.
    const { launcher, claude } = await fakeLauncher();
    claudeState(join(dir, "claude"), claude, "idle");
    await showClaude(pane);
    entry("beta", {
      pane,
      folder: ws,
      launcher_pid: String(launcher),
      launcher_start: processStart(launcher) as string,
    });
    const w = restartAgent("beta", ws, ws, { noHandover: true });
    expect(w.scheduled).toBe(true);
    await until(() => typedIn(pane, "/exit"));
    expect(typedIn(pane, "/exit")).toBe(true);
    entry("beta", { pane, folder: ws, done: "true" });
    killFake(launcher);
    await gone(launcher);
    await nap(500);
    expect(typedIn(pane, "fake flume")).toBe(false);
  });

  it("s-f8c4 done with management off", async () => {
    writeFileSync(join(ws, ".flume", "config.yaml"), "root: .\n");
    await startD();
    const r = await flume(["agent", "done", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err.split("\n")[0]).toBe(
      "Sorry, agent session management is not enabled in this workspace.",
    );
  });
});

describe("the endpoints and help", () => {
  it("s-f8d2 start and done over HTTP", async () => {
    await startD();
    const { epic, task } = await epicAndTask();
    entry("alpha");
    const s = (b: object) => api("/api/agents/alpha/start", "POST", b);
    expect((await s({ task: "nope" })).status).toBe(404);
    expect((await s({ epic: task })).status).toBe(400);
    expect((await s({ task, epic })).status).toBe(400);
    expect((await api("/api/agents/alpha/done", "POST", {})).status).toBe(200);
    expect((await api("/api/agents/Bad/done", "POST", {})).status).toBe(400);
    expect((await api("/api/agents/alpha/done", "GET")).status).toBe(405);
    expect((await api("/api/agents/nobody/done", "POST", {})).status).toBe(404);
  });

  it("s-f8e2 the help names start placement and done", async () => {
    const start = await flume(["agent", "start", "--help"]);
    for (const w of ["--task", "--epic", "agents_max", "flume agent prune"])
      expect(start.out).toContain(w);
    const done = await flume(["agent", "done", "--help"]);
    expect(done.out).toContain("stays open");
    expect(done.out).toContain("cap");
    const group = await flume(["agent", "--help"]);
    expect(group.out).toContain("done");
    expect([start.code, done.code, group.code]).toEqual([0, 0, 0]);
  });
});
