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

describe("start places a staged agent", () => {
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

describe("a launch labels only the pane it runs in (8ess)", () => {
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
  const betaRuns = async () => {
    const pane = await shell();
    type(pane, "flume agent --name beta --workspace");
    await sure(() => running("beta") && typedIn(pane, "claude runs as beta"));
    expect(tag(pane)).toBe("beta");
    return pane;
  };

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
