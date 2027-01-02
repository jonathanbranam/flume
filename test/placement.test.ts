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
import { dropAllWork, restartAgent } from "../src/daemon/sessions.ts";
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
/** What stands in for claude in a pane, as a shell command. */
const FAKE_CLAUDE = `'${process.execPath}' '${new URL("./fake-claude.ts", import.meta.url).pathname}'`;
/**
 * Run the stand-in for claude in the pane, below a launcher: an empty input line, between turns. Told
 * to end it does, and the pane is back at its shell once the launcher has ended too, which takes it
 * `lingers` seconds. `after`: what the shell runs after it.
 */
const showClaude = async (pane: string, { lingers = 0, after = "" } = {}) => {
  const at = join(dir, `session-${pane.slice(1)}`);
  rmSync(at, { recursive: true, force: true });
  mkdirSync(at);
  const script = [
    `echo $$ > '${at}/launcher'`,
    `${FAKE_CLAUDE} '${at}/claude'`,
    "code=$?",
    `sleep ${lingers}`,
    "exit $code",
  ];
  writeFileSync(join(at, "run"), `${script.join("\n")}\n`);
  tm("send-keys", "-t", pane, `sh '${at}/run'${after && `; ${after}`}`, "Enter");
  const pid = (file: string) => {
    try {
      return Number(readFileSync(join(at, file), "utf8"));
    } catch {
      return 0;
    }
  };
  await until(() => pid("claude") > 0 && text(pane).includes("\u276f"), 20_000);
  const [launcher, claude] = [pid("launcher"), pid("claude")];
  expect(claude, text(pane)).toBeGreaterThan(0);
  claudeState(join(dir, "claude"), claude, "idle");
  return {
    launcher_pid: String(launcher),
    launcher_start: processStart(launcher) as string,
  };
};
/** The agent runs in the pane: see `showClaude`. */
const idle = async (
  name: string,
  pane: string,
  more: Record<string, string> = {},
  how: { lingers?: number; after?: string } = {},
) => {
  tm("set-option", "-p", "-t", pane, "@flume_agent", name);
  entry(name, { pane, folder: ws, ...(await showClaude(pane, how)), ...more });
};
/** The session has ended, and the pane is back at its shell. Nothing was typed there to end it. */
const backAtShell = async (name: string, pane: string) => {
  await until(() => !isRunning(readEntry(name)) && text(pane).trimEnd().endsWith("$"), 10_000);
  expect(isRunning(readEntry(name)), text(pane)).toBe(false);
  expect(typedIn(pane, "/exit")).toBe(false);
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
  // No wait of this test may go on in the next one.
  rmSync(join(dir, "home"), { recursive: true, force: true });
  await dropAllWork();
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
/** Whether the agent has been told to write its handover note. */
const asked = (n: string) => {
  try {
    const file = join(ws, ".flume", "notifications", `${n}.yaml`);
    return readFileSync(file, "utf8").includes("Write your handover note now");
  } catch {
    return false;
  }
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

  it("s-f8a4 with every window full an epic gets a new window", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const w = await epicWindow(epic, 6, 0);
    const asker = tm("list-panes", "-t", "two:", "-F", "#{pane_id}").split("\n")[0] as string;
    for (let i = 1; i < 6; i++) tm("split-window", "-d", "-t", asker, "sleep 600");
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
    await idle("alpha", pane, {}, { lingers: 0.5 });
    entry("beta", { pane, folder: ws });
    // Flume looks once before alpha has ended, and then not for this long: time for beta's start.
    process.env.FLUME_SESSION_POLL_MS = "3000";
    expect(restartAgent("alpha", ws, ws, { noHandover: true }).scheduled).toBe(true);
    await backAtShell("alpha", pane);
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
   * In the panes: the real flume, and a claude that records itself as between turns, is
   * the stand-in from then on.
   */
  beforeEach(() => {
    const scripts = {
      flume: `exec "${process.execPath}" "${bin}" "$@"`,
      claude: `mkdir -p "$CLAUDE_CONFIG_DIR/sessions"
echo "{\\"pid\\":$$,\\"startedAt\\":$(date +%s)000,\\"status\\":\\"idle\\"}" > "$CLAUDE_CONFIG_DIR/sessions/$$.json"
echo "claude runs as $AGENT_NAME"
exec ${FAKE_CLAUDE}`,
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

  /** From now on claude keeps its first prompt, the last argument, in a file: its path. */
  const keepPrompt = () => {
    const claude = join(dir, "bin", "claude");
    const prompt = join(dir, "prompt");
    const script = readFileSync(claude, "utf8").replace(
      "#!/bin/sh\n",
      `#!/bin/sh\nfor a in "$@"; do last="$a"; done; printf '%s' "$last" > "${prompt}"\n`,
    );
    writeFileSync(claude, script);
    return prompt;
  };

  it("s-4e4a back after a restart", async () => {
    const prompt = keepPrompt();
    await startD();
    const pane = await runsIn("alpha", await shell());
    const first = readE("alpha").launcher_pid;
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect([r.code, r.err]).toEqual([0, ""]);
    await sure(() => asked("alpha"));
    expect(readE("alpha").launcher_pid).toBe(first);
    expect((await note("alpha")).status).toBe(200);
    await sure(() => running("alpha") && readE("alpha").launcher_pid !== first);
    await sure(() => readFileSync(prompt, "utf8").includes("where I stopped"));
    expect([readE("alpha").pane, tag(pane)]).toEqual([pane, "alpha"]);
    expect(typedIn(pane, "/exit")).toBe(false);
  }, 60_000);

  it("s-ecc5 it comes back with its note", async () => {
    const prompt = keepPrompt();
    await startD();
    const { task } = await epicAndTask();
    const pane = await shell();
    const stage = ["--flexible", "--workspace", "build it"];
    expect((await flume(["agent", "stage", "--name", "coder", ...stage])).code).toBe(0);
    entry("coder", { ...readE("coder"), pane });
    await started("coder", "--task", task);
    await sure(() => running("coder") && typedIn(pane, "claude runs as coder"));
    expect(readFileSync(prompt, "utf8")).toBe("build it");
    const done = flume(["agent", "done", "--name", "coder", "--handover", "--wait"]);
    await sure(() => asked("coder"));
    expect((await note("coder")).status).toBe(200);
    const r = await done;
    expect([r.code, r.err]).toEqual([0, ""]);
    await api(`/api/tasks/${task}/assign`, "POST", { assignee: "reviewer", force: true });
    const held = async () => (await api(`/api/tasks/${task}`, "GET")).body;
    expect((await held()).assignee).toBe("reviewer");
    const its = await started("coder", "--task", task);
    await sure(() => running("coder"));
    await until(() => readFileSync(prompt, "utf8") !== "build it");
    expect(readFileSync(prompt, "utf8")).toContain("where I stopped");
    expect(its).toBe(pane);
    expect([(await held()).owner, (await held()).assignee]).toEqual(["coder", "coder"]);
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

/** End the agent with `flume agent done`. */
const endDone = async (name: string) => {
  const r = await flume(["agent", "done", "--name", name]);
  expect([r.code, r.err]).toEqual([0, ""]);
  await until(() => readE(name).done === "true", 10_000);
  expect(readE(name).done).toBe("true");
};
const note = (name: string, body = "where I stopped") =>
  api(`/api/agents/${name}/handover`, "PUT", { body });

describe("flexible agents, and windows that hold agents (ypqk)", () => {
  /** A window with beta running in alpha's old pane, and the pane of an agent that has ended. */
  const window = async () => {
    await startD();
    const w = await epicWindow("", 1, 1);
    const [its, free] = [w.busy[0] as string, w.idle[0] as string];
    await live("beta", its);
    tm("set-option", "-p", "-t", its, "@flume_agent", "beta");
    await idle("old", free);
    await endDone("old");
    expect(tag(free)).toBe("");
    return { its, free };
  };

  it("s-b94c a flexible agent takes an empty pane", async () => {
    const { its, free } = await window();
    entry("alpha", { pane: its, folder: ws, flexible: "true" });
    const before = count();
    expect(await started("alpha")).toBe(free);
    await launchedIn("alpha", free);
    expect(count()).toEqual(before);
    expect(tag(its)).toBe("beta");
  }, 20_000);

  it("s-96b1 a new flexible agent too", async () => {
    const { free } = await window();
    entry("gamma", { flexible: "true" });
    const before = count();
    expect(await started("gamma")).toBe(free);
    await launchedIn("gamma", free);
    expect(count()).toEqual(before);
  }, 20_000);

  it("s-d4e3 no empty pane", async () => {
    await startD();
    const w = await epicWindow("", 5, 0);
    entry("alpha", { flexible: "true" });
    const wins = windows().length;
    const pane = await started("alpha");
    expect([winOf(pane), panesOf(w.window).length]).toEqual([w.window, 6]);
    await launchedIn("alpha", pane);
    expect(windows().length).toBe(wins);
  });

  it("s-132b every window is full, for a flexible agent", async () => {
    await startD();
    await epicWindow("", 6, 0);
    await epicWindow("e1", 6, 0);
    entry("alpha", { flexible: "true" });
    const [panes, wins] = count() as [number, number];
    const pane = await started("alpha");
    expect(count()).toEqual([panes + 1, wins + 1]);
    expect(panesOf(winOf(pane))).toEqual([pane]);
    await launchedIn("alpha", pane);
  });

  it("s-9a1d a full epic", async () => {
    await startD();
    const { epic } = await epicAndTask();
    const full = await epicWindow(epic, 6, 0);
    const w = await epicWindow("", 1, 1);
    entry("alpha", { flexible: "true" });
    entry("beta", { flexible: "true" });
    const wins = windows().length;
    expect(await started("alpha", "--epic", epic)).toBe(w.idle[0]);
    await launchedIn("alpha", w.idle[0] as string);
    const beta = await started("beta", "--epic", epic);
    expect(winOf(beta)).toBe(w.window);
    await launchedIn("beta", beta);
    expect(panesOf(full.window).length).toBe(6);
    expect([windows().length, panesOf(w.window).length]).toEqual([wins, 3]);
  });

  for (const what of ["stop", "done", "restart"])
    it(`s-6fe5 nothing is typed: ${what}`, async () => {
      await startD();
      const pane = await ready(allPanes()[0] as string);
      // Long enough to see the shell before anything follows.
      process.env.FLUME_SESSION_POLL_MS = "1000";
      await idle("alpha", pane);
      const args = what === "restart" ? ["--no-handover"] : [];
      expect((await flume(["agent", what, "--name", "alpha", ...args])).code).toBe(0);
      await backAtShell("alpha", pane);
      if (what === "done") await until(() => readE("alpha").done === "true", 10_000);
      if (what === "restart") {
        await until(() => typedIn(pane, "fake flume agent --name alpha"), 10_000);
        await launchedIn("alpha", pane);
        await live("alpha", pane);
      }
      expect(readE("alpha").done).toBe(what === "done" ? "true" : undefined);
      expect(typedIn(pane, "/exit")).toBe(false);
    }, 30_000);

  it("s-702e an agent that keeps its place does not move", async () => {
    await startD();
    const w = await epicWindow("", 0, 1);
    const pane = await ready(allPanes()[0] as string);
    await idle("gamma", pane);
    const before = count();
    expect((await flume(["agent", "restart", "--name", "gamma", "--no-handover"])).code).toBe(0);
    await until(() => typedIn(pane, "fake flume agent --name gamma"), 10_000);
    await launchedIn("gamma", pane);
    expect(readE("gamma").pane).toBe(pane);
    expect(text(w.idle[0] as string)).not.toContain("fake flume");
    expect(count()).toEqual(before);
    await live("gamma", pane);
    await nap(200);
  }, 20_000);

  it("s-2098 whose pane another agent may have", async () => {
    await startD();
    const w = await epicWindow("", 0, 2);
    const [first, second] = w.idle as [string, string];
    for (const [name, pane] of [
      ["kept", first],
      ["loose", second],
    ] as const) {
      entry(name, { pane, folder: ws, ...(name === "loose" ? { flexible: "true" } : {}) });
      tm("set-option", "-p", "-t", pane, "@flume_agent", name);
    }
    entry("alpha");
    const before = count();
    expect(await started("alpha")).toBe(second);
    await launchedIn("alpha", second);
    expect(tag(first)).toBe("kept");
    expect(text(first)).not.toContain("fake flume");
    expect(count()).toEqual(before);
  });

  it("s-6a26 the pane of a flexible agent that is being ended", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    // Flume looks for a free pane in this window also when no agent runs in it.
    tm("set-option", "-w", "-t", pane, "@flume_agents", "1");
    await idle("alpha", pane, { flexible: "true" }, { lingers: 0.5 });
    entry("beta");
    // Once alpha is told to end flume looks once, and then not for this long.
    process.env.FLUME_SESSION_POLL_MS = "3000";
    const r = await api("/api/agents/alpha/done", "POST", {});
    expect(r.status).toBe(200);
    await backAtShell("alpha", pane);
    const its = await started("beta");
    expect(its).not.toBe(pane);
    expect([readE("alpha").done, tag(pane)]).toEqual([undefined, "alpha"]);
    await until(() => readE("alpha").done === "true", 10_000);
    expect([readE("alpha").done, tag(pane)]).toEqual(["true", ""]);
    await launchedIn("beta", its);
  }, 30_000);

  it("s-5bc2 a flexible agent does not take a pane that is kept for another", async () => {
    await startD();
    const w = await epicWindow("", 0, 1);
    const pane = w.idle[0] as string;
    entry("kept", { pane, folder: ws });
    tm("set-option", "-p", "-t", pane, "@flume_agent", "kept");
    entry("alpha", { pane, folder: ws, flexible: "true" });
    const its = await started("alpha");
    expect(its).not.toBe(pane);
    await launchedIn("alpha", its);
    expect([tag(pane), winOf(its)]).toEqual(["kept", w.window]);
    expect(text(pane)).not.toContain("fake flume");
  });

  it("s-528f a window whose agents have all ended", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    await idle("alpha", pane);
    expect(winOpt(pane, "@flume_agents")).toBe("");
    await endDone("alpha");
    expect([tag(pane), winOpt(pane, "@flume_agents")]).toEqual(["", "1"]);
    entry("beta");
    const before = count();
    expect(await started("beta")).toBe(pane);
    await launchedIn("beta", pane);
    expect(count()).toEqual(before);
  }, 20_000);

  it("s-8f07 another agent started right after done", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    // Something still runs in the pane for a moment after the session.
    await idle("alpha", pane, {}, { after: "sleep 0.4" });
    entry("beta");
    const before = count();
    await endDone("alpha");
    const r = await api("/api/agents/beta/start", "POST", {});
    expect([r.status, r.body.pane]).toEqual([200, pane]);
    expect(count()).toEqual(before);
  }, 20_000);
});

describe("the limit on agents that run", () => {
  const max = (n: number) =>
    writeFileSync(join(ws, ".flume", "config.yaml"), `agents: managed\nagents_max: ${n}\n`);

  it("s-f8b2 past the limit nothing starts", async () => {
    max(2);
    await startD();
    await live("a", GONE);
    const b = await live("b", GONE);
    entry("b", { ...readE("b"), flexible: "true" });
    entry("c", { workspace: ws });
    const before = [count(), allPanes().map(text)];
    let r = await flume(["agent", "start", "--name", "c"]);
    expect([r.code, r.err]).toEqual([
      1,
      "flume: this workspace's limit of 2 running agents (agents_max in .flume/config.yaml) is reached: a, b (flexible) run. Nothing was started. Free a place by ending a flexible agent that has finished or only waits: flume agent done --name NAME, with --handover when its work may come back to it. An agent not marked flexible keeps its place: do not end it to make room\n",
    ]);
    expect([count(), allPanes().map(text)]).toEqual(before);
    r = await flume(["agent", "restart", "--name", "a"]);
    expect(r.err).not.toContain("limit");
    killFake(b.launcher);
    await gone(b.launcher);
    r = await flume(["agent", "start", "--name", "c"]);
    expect([r.code, r.err]).toEqual([0, ""]);
  });

  it("s-80bc a restart at the limit", async () => {
    max(1);
    await startD();
    const pane = await ready(allPanes()[0] as string);
    await idle("a", pane);
    entry("b", { folder: ws });
    const before = [count(), allPanes().map(text)];
    const r = await flume(["agent", "restart", "--name", "b"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("limit of 1 running agents");
    expect(r.err).toContain("is reached: a runs. Nothing was started.");
    expect([count(), allPanes().map(text)]).toEqual(before);
    // More agents run than the limit allows: a has its place all the same.
    await live("c", GONE);
    const own = await flume(["agent", "restart", "--name", "a", "--no-handover"]);
    expect([own.code, own.err]).toEqual([0, ""]);
  });

  it("s-f8b3 the default limit is 12", async () => {
    await startD();
    for (let i = 0; i < 12; i++) await live(`a${i}`, GONE);
    entry("last", { workspace: ws });
    const r = await flume(["agent", "start", "--name", "last"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("limit of 12 running agents");
    expect(windows().length).toBe(2);
  });

  it("s-e37c an agent that is not running holds no place", async () => {
    max(2);
    await startD();
    await live("a", GONE);
    entry("b", { folder: ws });
    entry("c", { workspace: ws });
    await started("c");
    expect(readE("b")).not.toHaveProperty("done");
  });

  it("s-6b9f agents that run hold theirs", async () => {
    max(2);
    await startD();
    for (const [name, state] of [
      ["a", "idle"],
      ["b", "busy"],
    ] as const)
      claudeState(join(dir, "claude"), (await live(name, GONE)).claude, state);
    entry("c", { workspace: ws });
    const r = await flume(["agent", "start", "--name", "c"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("limit of 2 running agents");
    expect(r.err).toContain("flume agent done --name NAME");
  });

  it("s-7df0 two starts at once with one place left", async () => {
    max(1);
    await startD();
    for (const n of ["a", "b"]) entry(n, { workspace: ws });
    const rs = await Promise.all(["a", "b"].map((n) => flume(["agent", "start", "--name", n])));
    expect(rs.map((r) => r.code).sort()).toEqual([0, 1]);
    expect(rs.map((r) => r.err).join("")).toContain("limit of 1 running agents");
    await nap(300);
    const runs = allPanes().flatMap((p) => text(p).match(/fake flume agent/g) ?? []);
    expect(runs).toHaveLength(1);
  });

  it("s-b424 an agent that cannot be checked counts", async () => {
    max(1);
    await startD();
    entry("a", { folder: ws, launcher_pid: "2147483000", launcher_start: "x" });
    entry("b", { workspace: ws });
    writeFileSync(join(dir, "bin", "ps"), "#!/bin/sh\necho broken >&2\nexit 2\n");
    chmodSync(join(dir, "bin", "ps"), 0o755);
    const before = count();
    const r = await flume(["agent", "start", "--name", "b"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("is reached: a runs.");
    expect(count()).toEqual(before);
  });

  it("s-7ee4 the review starts though every place was taken", async () => {
    max(2);
    await startD();
    const w = await epicWindow("", 0, 2);
    const [first, second] = w.idle as [string, string];
    await idle("advisor", first);
    await idle("coder", second, { flexible: "true" });
    entry("reviewer", { workspace: ws, flexible: "true" });
    expect((await flume(["agent", "start", "--name", "reviewer"])).code).toBe(1);
    const done = flume(["agent", "done", "--name", "coder", "--handover", "--wait"]);
    await until(() => asked("coder"), 10_000);
    await note("coder");
    const r = await done;
    expect([r.code, r.err]).toEqual([0, ""]);
    const pane = await started("reviewer");
    expect(pane).toBe(second);
    await until(() => typedIn(pane, "fake flume agent --name reviewer"));
    expect((await api("/api/agents/coder/handover", "GET")).body.note.read).toBe("");
    expect(readFileSync(join(ws, ".flume", "config.yaml"), "utf8")).toContain("agents_max: 2");
  }, 30_000);
});

describe("done", () => {
  it("s-f8c2 done ends the session and frees the pane", async () => {
    await startD();
    const pane = await ready(allPanes()[0] as string);
    await idle("alpha", pane);
    const r = await flume(["agent", "done", "--name", "alpha"]);
    expect(r.code).toBe(0);
    await backAtShell("alpha", pane);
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
    await idle("beta", pane, {}, { lingers: 1 });
    const w = restartAgent("beta", ws, ws, { noHandover: true });
    expect(w.scheduled).toBe(true);
    await nap(200);
    entry("beta", { ...readE("beta"), done: "true" });
    await backAtShell("beta", pane);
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
    expect((await api("/api/agents/alpha/done", "POST", { handover: "yes" })).status).toBe(400);
    expect((await api("/api/agents/Bad/done", "POST", {})).status).toBe(400);
    expect((await api("/api/agents/alpha/done", "GET")).status).toBe(405);
    expect((await api("/api/agents/nobody/done", "POST", {})).status).toBe(404);
  });

  it("s-f8e2 the help names start placement and done", async () => {
    const start = await flume(["agent", "start", "--help"]);
    for (const w of ["--task", "--epic", "agents_max", "flume agent done"])
      expect(start.out).toContain(w);
    const done = await flume(["agent", "done", "--help"]);
    expect(done.out).toContain("stays open");
    for (const w of ["place", "--handover", "--wait"]) expect(done.out).toContain(w);
    expect(start.out).not.toContain("prune");
    const group = await flume(["agent", "--help"]);
    expect(group.out).toContain("done");
    expect([start.code, done.code, group.code]).toEqual([0, 0, 0]);
  });
});
