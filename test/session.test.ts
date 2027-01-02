import { spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse, stringify } from "yaml";
import { processStart, setLauncher } from "../src/core/agents.ts";
import type { Notification } from "../src/core/notifications.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { dropAllWork } from "../src/daemon/sessions.ts";
import {
  claudeScreen,
  claudeState,
  fakeLauncher,
  fakeProcess,
  gone,
  killAllFakes,
  killFake,
} from "./fake-process.ts";
import { installTmux, keysIn, lineIn, sentIn, setIn, typedIn } from "./fake-tmux.ts";
import { currentForm, register } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const saved = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  POLL: process.env.FLUME_SESSION_POLL_MS,
  CONFIG: process.env.CLAUDE_CONFIG_DIR,
};
/** How often flume looks at an agent here, in milliseconds. */
const POLL_MS = 20;
let dir: string;
let ws: string;
let d: Daemon | undefined;

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-session-")));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "st"));
  mkdirSync(join(dir, "home"));
  ws = join(dir, "ws");
  mkdirSync(join(ws, ".flume"), { recursive: true });
  currentForm(ws);
  installTmux(join(dir, "bin"), join(dir, "st"));
  process.env.PATH = `${join(dir, "bin")}:${saved.PATH}`;
  process.env.HOME = join(dir, "home");
  process.env.FLUME_SESSION_POLL_MS = String(POLL_MS);
  delete process.env.CLAUDE_CONFIG_DIR;
});
afterEach(async () => {
  killAllFakes();
  await d?.close();
  d = undefined;
  // What flume still does for this test's agents outlives the daemon: after typing to alpha it holds
  // back the next message for alpha, for up to 2 s, and the next test has an alpha too (g7ry). With no
  // agent left, each such wait ends at its next look. The fake tmux stays until then.
  rmSync(join(dir, "home"), { recursive: true, force: true });
  writeFileSync(join(dir, "st", "panes"), "");
  await dropAllWork();
  process.env.PATH = saved.PATH;
  process.env.HOME = saved.HOME;
  if (saved.POLL === undefined) delete process.env.FLUME_SESSION_POLL_MS;
  else process.env.FLUME_SESSION_POLL_MS = saved.POLL;
  if (saved.CONFIG !== undefined) process.env.CLAUDE_CONFIG_DIR = saved.CONFIG;
  vi.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

const managed = (on: boolean) =>
  writeFileSync(join(ws, ".flume", "config.yaml"), on ? "agents: managed\n" : "root: .\n");
const panes = (...lines: string[]) =>
  writeFileSync(join(dir, "st", "panes"), lines.map((l) => `${l}\n`).join(""));
const screen = (text: string) => writeFileSync(join(dir, "st", "screen"), text);
const keys = () => keysIn(join(dir, "st"));
const typed = () => typedIn(join(dir, "st"));
const sent = () => sentIn(join(dir, "st"));
const line = () => lineIn(join(dir, "st"));
const set = (file: string, text?: string) => setIn(join(dir, "st"), file, text);
/** What flume has told alpha that it has not read yet. */
const unheard = (): string[] => {
  const file = join(ws, ".flume", "notifications", "alpha.yaml");
  const list = existsSync(file) ? (parse(readFileSync(file, "utf8")) as Notification[]) : [];
  return list.filter((n) => n.read === "" && !n.dropped).map((n) => n.text);
};
const until = async (f: () => boolean, ms = 2000) => {
  for (let t = 0; t < ms && !f(); t += 10) await new Promise((x) => setTimeout(x, 10));
};
const nap = (ms: number) => new Promise((x) => setTimeout(x, ms));
/** An agent entry; with `launcher` a pid, it is recorded as the live launcher (pid and start time). */
const agentEntry = (name: string, pane: string, launcher?: number, folder = ws) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(dir, "home", ".flume", "agents", `${name}.yaml`),
    stringify({
      name,
      project: "",
      role: "",
      pane,
      folder,
      created: "x",
      last_launch: "x",
      ...(launcher
        ? { launcher_pid: String(launcher), launcher_start: processStart(launcher) }
        : {}),
    }),
  );
};
/** What Claude Code records for the session of process `claude`. */
const state = (claude: number, status: unknown, startedAt?: number) =>
  claudeState(join(dir, "home", ".claude"), claude, status, startedAt);
/** Claude Code takes a typed line: a short turn. */
const turn = async (claude: number) => {
  state(claude, "busy");
  await nap(100);
  state(claude, "idle");
};
/** A running agent between turns: a live fake launcher recorded in its entry, in `pane`, and its claude. */
const running = async (name: string, pane: string, folder?: string) => {
  const fake = await fakeLauncher();
  agentEntry(name, pane, fake.launcher, folder);
  state(fake.claude, "idle");
  return fake;
};
/** The lines the daemon writes on standard error from now on. */
const stderr = (): string[] => {
  const out: string[] = [];
  vi.spyOn(process.stderr, "write").mockImplementation((x) => {
    out.push(String(x));
    return true;
  });
  return out;
};
const EMPTY = claudeScreen("empty");
const SHELL = "user@host $ \n";
const opened = () => keys().filter((k) => k === "new-window");
const start = async () => {
  d = await startDaemon({ root: ws, workspace: ws });
};

/** Run flume async, so the in-process daemon can answer; `env` is added to its environment. */
function flume(
  args: string[],
  env: Record<string, string> = {},
): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((res) => {
    const c = spawn("node", [bin, ...args], {
      cwd: ws,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, FLUME_URL: d?.url ?? "", ...env },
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
const post = async (path: string, method = "POST") => {
  const r = await fetch(`${d?.url}${path}`, { method });
  return { status: r.status, body: (await r.json()) as any };
};

describe("agent session management specs", () => {
  it("s-5e02 restart with management off", async () => {
    managed(false);
    await start();
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(typed()).toEqual([]);
    expect(r.err).toBe(
      "Sorry, agent session management is not enabled in this workspace.\nPlease ask the human to exit the agent and restart it:\n  /exit   (in the agent's pane)\n  flume agent --name alpha\n",
    );
  });

  it("s-5e03 start and stop with management off", async () => {
    managed(false);
    await start();
    for (const what of ["start", "stop"]) {
      const r = await flume(["agent", what, "--name", "alpha"]);
      expect(r.code).toBe(1);
      expect(r.err.split("\n")[0]).toBe(
        "Sorry, agent session management is not enabled in this workspace.",
      );
    }
    expect(typed()).toEqual([]);
  });

  it("s-5e11 start, stop and restart", async () => {
    managed(true);
    await start();
    const shell = await fakeProcess();
    const alpha = await running("alpha", "%1");
    agentEntry("beta", "%2");
    // alpha's pane process is its shell; whatever it shows (node) plays no part.
    panes(`%1 ${shell} alpha`, `%2 ${shell} beta`);
    screen(EMPTY);
    let r = await flume(["agent", "stop", "--name", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toEqual({ name: "alpha", pane: "%1", scheduled: true });
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["paste %1 /exit"]);
    await turn(alpha.claude);
    // The two panes share the one screen.
    screen(SHELL);
    r = await flume(["agent", "start", "--name", "beta"]);
    expect(r.code).toBe(0);
    expect(typed().slice(1)).toEqual(["send-keys -t %2 -l flume agent --name beta --workspace"]);
    expect(readFileSync(join(dir, "st", "opts"), "utf8")).toContain("@flume_agent beta");
    // restart: /exit now; the launcher exits shortly, then the launch is typed in the same pane.
    screen(EMPTY);
    const before = typed().length;
    const flip = setInterval(() => {
      if (typed().length > before) {
        killFake(alpha.launcher);
        screen(SHELL);
      }
    }, 10);
    r = await flume(["agent", "restart", "--name", "alpha", "--no-handover"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("after the agent's current turn ends");
    await until(() => typed().length >= before + 2);
    clearInterval(flip);
    expect(typed().slice(before)).toEqual([
      "paste %1 /exit",
      "send-keys -t %1 -l flume agent --name alpha --workspace",
    ]);
    expect(opened()).toEqual([]);
    await runsAgain();
  });

  it("s-fea7 a new window opens in the launch folder", async () => {
    managed(true);
    await start();
    panes();
    const repo = join(ws, "repo");
    mkdirSync(repo);
    agentEntry("alpha", "%1", undefined, repo);
    agentEntry("beta", "%2");
    agentEntry("gamma", "%3", undefined, join(ws, "removed"));
    for (const [what, name] of [
      ["start", "alpha"],
      ["restart", "beta"],
      ["start", "gamma"],
    ] as const)
      expect((await flume(["agent", what, "--name", name, "--new-window"])).code).toBe(0);
    const folders = readFileSync(join(dir, "st", "windows"), "utf8")
      .trim()
      .split("\n")
      .map((l) => l.split(" -c ")[1]);
    expect(folders).toEqual([repo, ws, ws]);
  });

  it("s-5e12 start when running, stop when not", async () => {
    managed(true);
    await start();
    await running("alpha", "%1");
    agentEntry("beta", "%2");
    panes("%1 1 alpha", "%2 1 beta");
    screen(EMPTY);
    expect((await flume(["agent", "start", "--name", "alpha"])).code).toBe(1);
    expect((await flume(["agent", "stop", "--name", "beta"])).code).toBe(1);
    expect(typed()).toEqual([]);
  });

  it("s-0c06 running agent without a pane", async () => {
    managed(true);
    await start();
    await running("alpha", "");
    panes();
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("outside tmux");
    expect(keys()).toEqual([]);
  });

  it("s-5e13 unknown agent", async () => {
    managed(true);
    await start();
    panes();
    const r = await flume(["agent", "start", "--name", "nobody"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("no agent 'nobody'");
  });

  const entryPath = (name: string) => join(dir, "home", ".flume", "agents", `${name}.yaml`);
  const readE = (name: string) => parse(readFileSync(entryPath(name), "utf8"));
  const patch = (name: string, more: Record<string, string>) =>
    writeFileSync(entryPath(name), stringify({ ...readE(name), ...more }));
  const roleFile = () => join(ws, "flume", "workspace", "roles", "tester.md");
  /** The role tester is there. */
  const role = () => {
    mkdirSync(join(ws, "flume", "workspace", "roles"), { recursive: true });
    writeFileSync(roleFile(), "# Tester\n");
  };
  const LAUNCH = "send-keys -t %1 -l flume agent --name alpha --workspace";
  const launches = () => typed().filter((k) => k.includes("flume agent --name"));
  /** A daemon with management on, and alpha running in pane %1, between turns; `more` is in its entry. */
  const alphaRuns = async (more: Record<string, string> = {}) => {
    managed(true);
    await start();
    const alpha = await running("alpha", "%1", ws);
    patch("alpha", more);
    panes(`%1 ${await fakeProcess()} alpha`);
    screen(EMPTY);
    return alpha;
  };
  const exits = async () => {
    await until(() => typed().includes("paste %1 /exit"));
    expect(typed()).toContain("paste %1 /exit");
  };
  /** End what still waits for alpha in the daemon: it has become done, and it is gone. */
  const settle = async (launcher: number) => {
    patch("alpha", { done: "true" });
    killFake(launcher);
    await gone(launcher);
    await nap(200);
  };
  /** Alpha's launch has worked: a launcher is recorded, which ends the restart. */
  const runsAgain = async () => {
    await running("alpha", "%1", ws);
    await nap(200);
  };
  const restartNow = async (...args: string[]) => {
    const r = await flume(["agent", "restart", "--name", "alpha", "--no-handover", ...args]);
    expect([r.code, r.err]).toEqual([0, ""]);
  };
  /** NOTE of alpha in the list, and its reason in the JSON of list and show. */
  const note = async () => {
    const line = (await flume(["agent", "list"])).out
      .split("\n")
      .find((l) => l.startsWith("alpha"));
    const list = JSON.parse((await flume(["agent", "list", "--json"])).out);
    const show = JSON.parse((await flume(["agent", "show", "alpha", "--json"])).out);
    expect(list[0].restart_failed).toBe(show.restart_failed);
    expect(list[0].end_failed).toBe(show.end_failed);
    const text = show.end_failed
      ? `not ended: ${show.end_failed}`
      : show.restart_failed
        ? `restart failed: ${show.restart_failed}`
        : "-";
    expect(line?.endsWith(` ${text}`), line).toBe(true);
    return show.end_failed ?? show.restart_failed;
  };
  /** From now on ps gives no answer. */
  const noPs = () => {
    writeFileSync(join(dir, "bin", "ps"), "#!/bin/sh\necho broken >&2\nexit 2\n");
    chmodSync(join(dir, "bin", "ps"), 0o755);
  };
  const failed = async () => {
    await until(() => readE("alpha").restart_failed !== undefined, 20_000);
    return readE("alpha").restart_failed;
  };
  const NO_ROLE =
    "no role tester (flume agent roles lists the roles). Restore the role, or launch it once by hand with another --role";

  it("s-d29b a prompt that comes late", async () => {
    const { launcher } = await alphaRuns();
    await restartNow();
    await exits();
    screen("logout\n");
    killFake(launcher);
    await gone(launcher);
    await nap(200);
    expect(launches()).toEqual([]);
    screen(SHELL);
    await until(() => launches().length > 0);
    await runsAgain();
    expect(launches()).toEqual([LAUNCH]);
    expect(opened()).toEqual([]);
  });

  it("s-718b the process check gives no answer", async () => {
    managed(true);
    await start();
    agentEntry("alpha", "%1", undefined, ws);
    panes(`%1 ${await fakeProcess()} alpha`);
    screen(SHELL);
    noPs();
    const r = await flume(["agent", "start", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("flume cannot tell whether agent 'alpha' is running");
    expect(keys()).toEqual([]);
  });

  it("s-fdbb a stop when the process check gives no answer", async () => {
    await alphaRuns();
    noPs();
    const r = await flume(["agent", "stop", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("flume cannot tell whether agent 'alpha' is running");
    await nap(150);
    expect(keys()).toEqual([]);
  });

  it("s-02d5 a second start right after the first", async () => {
    managed(true);
    await start();
    agentEntry("alpha", "%1", undefined, ws);
    panes(`%1 ${await fakeProcess()} alpha`);
    screen(SHELL);
    expect((await flume(["agent", "start", "--name", "alpha"])).code).toBe(0);
    panes(`%1 ${await fakeProcess("parent")} alpha`);
    const r = await flume(["agent", "start", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("agent 'alpha' is just being started in pane %1");
    expect(typed()).toEqual([LAUNCH]);
  });

  it("s-f0c6 a start after a launch that failed at once", async () => {
    managed(true);
    await start();
    agentEntry("alpha", "%1", undefined, ws);
    panes(`%1 ${await fakeProcess()} alpha`);
    screen(SHELL);
    for (let i = 0; i < 2; i++)
      expect((await flume(["agent", "start", "--name", "alpha"])).code).toBe(0);
    expect(typed()).toEqual([LAUNCH, LAUNCH]);
  });

  it("s-1dd0 a restart that cannot work is refused", async () => {
    await alphaRuns({ role: "tester" });
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toBe(
      `flume: agent 'alpha' was not restarted and is still running: ${NO_ROLE}.\n`,
    );
    await nap(150);
    expect(keys()).toEqual([]);
    expect((await flume(["agent", "list"])).out).toMatch(/alpha .* yes /);
  });

  it("s-e41d shutting an agent down is not refused", async () => {
    const first = await alphaRuns({ role: "tester" });
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await exits();
    killFake(first.launcher);
    const { launcher } = await running("alpha", "%1", ws);
    patch("alpha", { role: "tester" });
    expect((await flume(["agent", "done", "--name", "alpha"])).code).toBe(0);
    await until(() => typed().length > 1, 5000);
    expect(typed()).toEqual(Array(2).fill("paste %1 /exit"));
    killFake(launcher);
    await until(() => readE("alpha").done === "true");
    expect(readE("alpha").done).toBe("true");
  });

  it("s-f770 a project that is no longer in flume.yaml", async () => {
    register(ws, "other");
    await alphaRuns({ project: "web" });
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("is still running: its project web is not in flume.yaml");
    await nap(150);
    expect(keys()).toEqual([]);
  });

  it("s-dd15 a role that goes missing while flume waits for the note", async () => {
    role();
    await alphaRuns({ role: "tester" });
    expect((await flume(["agent", "restart", "--name", "alpha"])).code).toBe(0);
    expect(requests()).toHaveLength(1);
    rmSync(roleFile());
    await writeNote();
    expect(await failed()).toBe(NO_ROLE);
    expect(typed()).toEqual([]);
    expect(await note()).toBe(NO_ROLE);
    expect((await flume(["agent", "list"])).out).toMatch(/alpha .* yes /);
  });

  it("s-9d07 a role that goes missing before /exit is sent", async () => {
    role();
    const alpha = await alphaRuns({ role: "tester" });
    set("paste", "lost");
    await restartNow();
    await exits();
    state(alpha.claude, "busy");
    set("line", "/exit");
    await nap(100);
    rmSync(roleFile());
    expect(keys()).toEqual([EXIT]);
    state(alpha.claude, "idle");
    expect(await failed()).toBe(NO_ROLE);
    expect(keys()).toEqual([EXIT, "send-keys -t %1 C-c"]);
    expect([line(), sent()]).toEqual(["", []]);
    expect(await note()).toBe(NO_ROLE);
    expect((await flume(["agent", "list"])).out).toMatch(/alpha .* yes /);
  });

  for (const [what, file, text] of [
    ["not shown", "paste", "lost"],
    ["not sent", "enter", ""],
  ] as const)
    it(`s-cde8 text that was not sent or taken shows in the list (${what})`, async () => {
      await alphaRuns();
      set(file, text);
      await restartNow();
      await exits();
      expect(await failed()).toBe(NOT_TAKEN);
      expect(await note()).toBe(NOT_TAKEN);
      expect((await flume(["agent", "list"])).out).toMatch(/alpha .* yes /);
      expect(launches()).toEqual([]);
    });

  it("s-d407 a start is refused from the Enter after /exit on", async () => {
    await alphaRuns();
    // Enter does not send: flume looks at the line for 2 s before it gives up.
    set("enter", "");
    await restartNow();
    await until(() => keys().includes("send-keys -t %1 Enter"));
    const start = () => flume(["agent", "start", "--name", "alpha"]);
    expect((await start()).err).toContain("agent 'alpha' is being restarted");
    await failed();
    expect((await start()).err).toContain("agent 'alpha' is already running");
  });

  it("s-d407 start during a restart", async () => {
    const { launcher } = await alphaRuns();
    await restartNow();
    await exits();
    const refused = async () => {
      const r = await flume(["agent", "start", "--name", "alpha"]);
      expect(r.code).toBe(1);
      expect(r.err).toContain("agent 'alpha' is being restarted");
    };
    await refused();
    // Gone, but its pane is not at a prompt yet.
    process.env.FLUME_SESSION_POLL_MS = "100";
    screen("logout\n");
    killFake(launcher);
    await gone(launcher);
    await refused();
    screen(SHELL);
    await until(() => launches().length > 0);
    await runsAgain();
    expect(launches()).toEqual([LAUNCH]);
  });

  it("s-3578 a launch command that never starts the agent", async () => {
    process.env.FLUME_SESSION_POLL_MS = "5";
    const { launcher } = await alphaRuns();
    await restartNow();
    await exits();
    screen(SHELL);
    killFake(launcher);
    expect(await failed()).toBe(
      "the launch command was typed in pane %1, but the agent did not start",
    );
    expect(launches()).toEqual([LAUNCH]);
    expect(await note()).toContain("typed in pane %1");
  });

  it("s-fb2a flume cannot tell whether the agent has ended", async () => {
    process.env.FLUME_SESSION_POLL_MS = "5";
    await alphaRuns();
    await restartNow();
    await exits();
    noPs();
    screen(SHELL);
    expect(await failed()).toBe("flume cannot tell whether the agent has exited");
    expect(launches()).toEqual([]);
    expect(await note()).toContain("cannot tell");
  });

  it("s-b8bb a failed restart shows in the list", async () => {
    const { launcher } = await alphaRuns();
    writeFileSync(join(dir, "st", "refuse"), "");
    await restartNow();
    await exits();
    screen(SHELL);
    killFake(launcher);
    await failed();
    expect(await note()).toBe("tmux could not type into pane %1");
  });

  it("s-d301 no note in time shows in the list", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "200";
    try {
      await alphaRuns();
      expect((await flume(["agent", "restart", "--name", "alpha"])).code).toBe(0);
      expect(await failed()).toContain("it wrote no handover note in time");
      expect(await note()).toContain("is still running");
    } finally {
      delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    }
  });

  /** Alpha is asked for its note, which has to come within 1.5 s, and its turn is over. */
  const askedForNote = async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "1500";
    const alpha = await alphaRuns();
    expect((await post("/api/agents/alpha/restart")).status).toBe(200);
    expect(requests()).toHaveLength(1);
    return alpha;
  };

  it("s-e6a4 a session that ended by itself is not said to run", async () => {
    try {
      const { launcher } = await askedForNote();
      killFake(launcher);
      expect(await failed()).toContain("no handover note and its session has ended");
      expect(await note()).not.toContain("running");
    } finally {
      delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    }
  });

  for (const what of ["done", "stop"])
    it(`s-974b done or stop while flume waits for the note: ${what}`, async () => {
      try {
        const { launcher } = await askedForNote();
        const err = stderr();
        expect((await post(`/api/agents/alpha/${what}`)).status).toBe(200);
        await exits();
        killFake(launcher);
        // Longer than the time for the note.
        await nap(2000);
        expect(readE("alpha").done).toBe(what === "done" ? "true" : undefined);
        expect(await note()).toBe(null);
        expect(err).toEqual([]);
      } finally {
        delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
      }
    });

  it("s-a095 done after the launch command was typed", async () => {
    const { launcher } = await alphaRuns();
    await restartNow();
    await exits();
    screen(SHELL);
    killFake(launcher);
    await until(() => launches().length > 0);
    expect((await post("/api/agents/alpha/done")).status).toBe(200);
    expect(readE("alpha").done).toBe("true");
    // Flume looks 120 times whether alpha runs.
    await until(() => readE("alpha").restart_failed !== undefined, 7000);
    expect(await note()).toBe(null);
    expect(launches()).toEqual([LAUNCH]);
  }, 20_000);

  for (const what of ["restart", "stop", "done"])
    it(`s-03bf a new restart, a stop and done take the note away: ${what}`, async () => {
      const { launcher } = await alphaRuns({ restart_failed: "no luck" });
      expect(await note()).toBe("no luck");
      expect((await flume(["agent", what, "--name", "alpha"])).code).toBe(0);
      expect(readE("alpha").restart_failed).toBeUndefined();
      await writeNote();
      await exits();
      await settle(launcher);
    });

  const entryText = (name: string) =>
    readFileSync(join(dir, "home", ".flume", "agents", `${name}.yaml`), "utf8");
  /** alpha in %1, beta in %2 and gamma in %3, all running, each pane labelled with its own agent. */
  const three = async () => {
    managed(true);
    await start();
    const shell = await fakeProcess();
    const alpha = await running("alpha", "%1");
    await running("beta", "%2");
    await running("gamma", "%3");
    panes(`%1 ${shell} alpha`, `%2 ${shell} beta`, `%3 ${shell} gamma`, `%4 ${shell}`);
    screen(EMPTY);
    return alpha;
  };
  const alphaInBetas = { AGENT_NAME: "alpha", TMUX_PANE: "%2" };

  it.each([["stop"], ["restart", "--no-handover"], ["done"], ["start"]])(
    "s-2c66 an agent in a pane with another agent's label: %s",
    async (what, ...more) => {
      const alpha = await three();
      const beta = entryText("beta");
      const r = await flume(["agent", what, ...more], alphaInBetas);
      if (what === "start") {
        expect(r.code).toBe(1);
        expect(r.err).toContain("'alpha' is already running");
        expect(typed()).toEqual([]);
      } else {
        expect(r.code).toBe(0);
        await until(() => typed().length > 0);
        expect(typed()).toEqual(["paste %1 /exit"]);
        killFake(alpha.launcher);
        screen(SHELL);
        if (what === "restart") {
          await until(() => typed().length > 1);
          expect(typed().slice(1)).toEqual([
            "send-keys -t %1 -l flume agent --name alpha --workspace",
          ]);
        }
        if (what === "done") {
          await until(() => entryText("alpha").includes("done: "));
          expect(entryText("alpha")).toMatch(/^done: /m);
        }
      }
      expect(keys().filter((k) => k.includes("%2"))).toEqual([]);
      const opts = join(dir, "st", "opts");
      expect(existsSync(opts) ? readFileSync(opts, "utf8") : "").not.toContain("%2");
      expect(entryText("beta")).toBe(beta);
    },
  );

  it.each([
    ["not set", { TMUX_PANE: "%2" }],
    ["empty", { TMUX_PANE: "%2", AGENT_NAME: "" }],
  ] as [string, Record<string, string>][])(
    "s-adb2 the pane's label names the agent, AGENT_NAME %s",
    async (_, env) => {
      await three();
      expect((await flume(["agent", "restart", "--no-handover"], env)).code).toBe(0);
      await until(() => typed().length > 0);
      expect(typed()).toEqual(["paste %2 /exit"]);
    },
  );

  it("s-401f a name given wins over AGENT_NAME and the label", async () => {
    await three();
    expect((await flume(["agent", "stop", "--name", "gamma"], alphaInBetas)).code).toBe(0);
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["paste %3 /exit"]);
  });

  it("s-53dc no name to be found", async () => {
    await three();
    for (const what of ["start", "stop", "restart", "done"]) {
      const r = await flume(["agent", what], { TMUX_PANE: "%4" });
      expect(r.code).toBe(2);
      // The first line alone: the usage text after it names them too.
      for (const text of ["--name", "AGENT_NAME", "pane"])
        expect(r.err.split("\n")[0]).toContain(text);
    }
    await nap(100);
    expect(keys()).toEqual([]);
  });

  const writeNote = () =>
    fetch(`${d?.url}/api/agents/alpha/handover`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body: "note" }),
    });
  const REQ = "Write your handover note now";
  const requests = () => unheard().filter((t) => t.startsWith(REQ));

  it("s-5e21 restart without a note asks for one", async () => {
    managed(true);
    await start();
    const alpha = await running("alpha", "%1");
    const shell = await fakeProcess();
    panes(`%1 ${shell} alpha`);
    screen(EMPTY);
    const r = await flume(["agent", "restart", "--name", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ asked: true, scheduled: true });
    expect(r.err).toBe("");
    expect(unheard()).toEqual([
      "Write your handover note now with `flume agent handover write`, then end your turn. You will be restarted.",
    ]);
    await nap(150);
    expect(keys()).toEqual([]);
    await writeNote();
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["paste %1 /exit"]);
    killFake(alpha.launcher);
    screen(SHELL);
    await until(() => typed().length > 1);
    expect(typed()[1]).toBe("send-keys -t %1 -l flume agent --name alpha --workspace");
    await runsAgain();
  });

  it("s-5e22 restart with an unread note asks for nothing", async () => {
    managed(true);
    await start();
    const { launcher } = await running("alpha", "%1");
    panes("%1 1 alpha");
    screen(EMPTY);
    await writeNote();
    const r = await flume(["agent", "restart", "--name", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ asked: false });
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["paste %1 /exit"]);
    await settle(launcher);
  });

  it("s-5e23 restart with no handover", async () => {
    managed(true);
    await start();
    const { launcher } = await running("alpha", "%1");
    panes("%1 1 alpha");
    screen(EMPTY);
    const r = await flume(["agent", "restart", "--no-handover", "--name", "alpha"]);
    expect(r.code).toBe(0);
    expect(r.err).toBe("");
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["paste %1 /exit"]);
    await settle(launcher);
  });

  it("s-5e24 no note in time means no restart", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "200";
    managed(true);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen(EMPTY);
    const err = stderr();
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    await until(() => err.length > 0);
    // Time for a wrong /exit to be typed.
    await nap(100);
    delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    expect(r.code).toBe(0);
    expect(keys()).toEqual([]);
    expect(err).toEqual([
      "flume: restart of alpha failed: it wrote no handover note in time and is still running; it has not read the request (restart --no-handover skips the note)\n",
    ]);
    // And when it has read it.
    err.length = 0;
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "700";
    await post("/api/agents/alpha/restart");
    await flume(["agent", "notifications", "read"], { AGENT_NAME: "alpha" });
    await until(() => err.length > 0);
    delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    expect(err[0]).toMatch(/still running; it read the request at \d\d:\d\d \(/);
  });

  it("s-50c0 an agent that restarts itself", async () => {
    const { claude, launcher } = await alphaRuns();
    state(claude, "busy");
    const as = { AGENT_NAME: "alpha" };
    const r = await flume(["agent", "restart"], as);
    expect(r.code).toBe(0);
    expect(r.err).toContain("1 notification waits for you");
    expect((await flume(["agent", "notifications", "read"], as)).out).toContain(REQ);
    await writeNote();
    await nap(150);
    expect(keys()).toEqual([]);
    state(claude, "idle");
    await exits();
    await settle(launcher);
  });

  it("s-d4b5 an agent that cannot be notified is not restarted", async () => {
    await alphaRuns({ folder: join(dir, "elsewhere") });
    const err = stderr();
    expect((await flume(["agent", "restart", "--name", "alpha"])).code).toBe(0);
    await until(() => err.length > 0);
    expect(err).toEqual([
      "flume: restart of alpha failed: flume cannot notify it, so it was not asked for a handover note (restart --no-handover skips the note)\n",
    ]);
    expect(keys()).toEqual([]);
  });

  describe("a request that no longer holds", () => {
    afterEach(() => {
      delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    });
    for (const [what, act] of [
      ["done", () => post("/api/agents/alpha/done")],
      ["stop", () => post("/api/agents/alpha/stop")],
      ["restart --no-handover", () => restartNow()],
      ["the note is there", () => writeNote()],
      ["its time has passed", () => until(() => readE("alpha").restart_failed !== undefined)],
    ] as const)
      it(`s-5c3e ${what}`, async () => {
        process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = what.startsWith("its") ? "300" : "5000";
        const { launcher } = await alphaRuns();
        stderr();
        await post("/api/agents/alpha/restart");
        expect(requests()).toHaveLength(1);
        await act();
        expect(unheard()).toEqual([]);
        await settle(launcher);
      });

    it("s-5c3e done --handover", async () => {
      const { launcher } = await alphaRuns();
      await post("/api/agents/alpha/restart");
      expect((await done("--handover")).code).toBe(0);
      // The restart has lost its place, and must not take back what done asks.
      await nap(150);
      expect(unheard()).toEqual([expect.stringContaining("Your session will be ended")]);
      await settle(launcher);
    });
  });

  const done = (...args: string[]) => flume(["agent", "done", "--name", "alpha", ...args]);
  const isDone = async () => {
    await until(() => readE("alpha").done === "true", 5000);
    expect(readE("alpha").done).toBe("true");
  };
  /** The session of alpha ends, and its pane is back at its prompt. */
  const sessionEnds = async (launcher: number) => {
    screen(SHELL);
    killFake(launcher);
    await gone(launcher);
  };
  const unread = async () =>
    (await (await fetch(`${d?.url}/api/agents/alpha/handover`)).json()).note.read === "";
  /** Alpha runs, was asked for its note by `done --handover`, and its turn is over. */
  const askedByDone = async (idleMs = "5000") => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = idleMs;
    const alpha = await alphaRuns();
    const r = await done("--handover", "--json");
    expect([r.code, JSON.parse(r.out).asked]).toEqual([0, true]);
    expect(requests()).toHaveLength(1);
    return alpha;
  };

  describe("ending an agent with its note (ypqk)", () => {
    afterEach(() => {
      delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    });

    it("s-1005e the note comes first", async () => {
      const alpha = await alphaRuns();
      const r = await done("--handover");
      expect([r.code, r.err]).toEqual([0, ""]);
      expect(r.out).toContain("asked for a handover note");
      expect(unheard()).toEqual([
        "Write your handover note now with `flume agent handover write`, then end your turn. Your session will be ended, and you go on from your note when you are started again.",
      ]);
      await nap(150);
      expect(keys()).toEqual([]);
      await writeNote();
      await exits();
      expect(readE("alpha").done).toBeUndefined();
      await sessionEnds(alpha.launcher);
      await isDone();
      expect(await unread()).toBe(true);
      expect(typed()).toEqual([EXIT]);
    });

    it("s-df01 no note in time means the agent goes on", async () => {
      await askedByDone("300");
      await until(() => readE("alpha").end_failed !== undefined, 5000);
      expect(await note()).toBe(
        "it wrote no handover note in time and is still running; it has not read the request (done without --handover skips the note)",
      );
      expect(keys()).toEqual([]);
      expect(readE("alpha").done).toBeUndefined();
    });

    it("s-f291 no note when the work is over", async () => {
      const { launcher } = await alphaRuns();
      const r = await done("--json");
      expect([r.code, JSON.parse(r.out).asked]).toEqual([0, false]);
      await exits();
      await sessionEnds(launcher);
      await isDone();
      expect(typed()).toEqual([EXIT]);
    });

    it("s-6a54 a fresh note is there", async () => {
      const { launcher } = await alphaRuns({ last_launch: "2026-01-01T00:00:00.000Z" });
      await writeNote();
      expect(JSON.parse((await done("--handover", "--json")).out).asked).toBe(false);
      await exits();
      await sessionEnds(launcher);
      await isDone();
      expect(typed()).toEqual([EXIT]);
    });

    for (const what of ["done", "restart"])
      it(`s-41cf a note from before the last launch: ${what}`, async () => {
        const alpha = await alphaRuns();
        await writeNote();
        patch("alpha", { last_launch: new Date(Date.now() + 1000).toISOString() });
        const args = what === "done" ? ["--handover"] : [];
        const r = await flume(["agent", what, "--name", "alpha", "--json", ...args]);
        expect([r.code, JSON.parse(r.out).asked]).toEqual([0, true]);
        expect(requests()).toHaveLength(1);
        await nap(150);
        expect(keys()).toEqual([]);
        await settle(alpha.launcher);
      });

    it("s-d00b the session ends by itself while flume waits for the note", async () => {
      const { launcher } = await askedByDone();
      await sessionEnds(launcher);
      await isDone();
      expect(keys()).toEqual([]);
      expect(await note()).toBe(null);
    });

    it("s-50df done while a done waits for the note", async () => {
      const { launcher } = await askedByDone();
      expect((await done()).code).toBe(0);
      await exits();
      await nap(100);
      await sessionEnds(launcher);
      await isDone();
      await nap(150);
      expect(typed().filter((k) => k === EXIT)).toHaveLength(1);
      expect(await note()).toBe(null);
    });

    it("s-d3d9 done while a restart waits for the note", async () => {
      const alpha = await alphaRuns();
      expect((await post("/api/agents/alpha/restart")).status).toBe(200);
      expect(requests()).toHaveLength(1);
      expect((await done()).code).toBe(0);
      await exits();
      await sessionEnds(alpha.launcher);
      await isDone();
      await nap(300);
      expect(typed()).toEqual([EXIT]);
      expect(await note()).toBe(null);
    });

    it("s-d3d9 done while a restart waits for the turn to end", async () => {
      const alpha = await alphaRuns();
      const err = stderr();
      state(alpha.claude, "busy");
      await restartNow();
      expect((await done()).code).toBe(0);
      await nap(100);
      expect(typed()).toEqual([]);
      state(alpha.claude, "idle");
      await exits();
      await sessionEnds(alpha.launcher);
      await isDone();
      await nap(300);
      expect(typed()).toEqual([EXIT]);
      expect(err).toEqual([]);
      expect(await note()).toBe(null);
    });

    it("s-d3d9 done while the /exit of a restart is in the line, but not sent", async () => {
      const alpha = await alphaRuns();
      const err = stderr();
      set("paste", "lost");
      await restartNow();
      await exits();
      // A turn begins just after the paste.
      state(alpha.claude, "busy");
      set("line", "/exit");
      set("paste");
      expect((await done()).code).toBe(0);
      await nap(100);
      expect(sent()).toEqual([]);
      state(alpha.claude, "idle");
      await until(() => sent().length > 0, 5000);
      await sessionEnds(alpha.launcher);
      await isDone();
      await nap(300);
      expect(sent()).toEqual(["/exit"]);
      expect(launches()).toEqual([]);
      expect(err).toEqual([]);
    });

    it('s-0db7 done when a restart has typed "/exit"', async () => {
      const alpha = await alphaRuns();
      const err = stderr();
      await restartNow();
      await exits();
      // Claude Code is ending: its input line is no longer there.
      state(alpha.claude, "busy");
      screen("logout\n");
      const r = await done("--handover", "--json");
      expect([r.code, JSON.parse(r.out).asked]).toEqual([0, false]);
      await nap(150);
      expect(readE("alpha").done).toBeUndefined();
      await sessionEnds(alpha.launcher);
      await isDone();
      await nap(300);
      expect(typed()).toEqual([EXIT]);
      expect(err).toEqual([]);
      expect(await note()).toBe(null);
    });

    it("s-6601 start and restart of an agent that is being ended", async () => {
      const { launcher } = await alphaRuns();
      const refused = async (what: string) => {
        const r = await flume(["agent", what, "--name", "alpha"]);
        expect(r.code).toBe(1);
        expect(r.err).toContain(
          "agent 'alpha' is being ended. Nothing was done; start it again once it has ended",
        );
      };
      process.env.FLUME_SESSION_POLL_MS = "200";
      expect((await done()).code).toBe(0);
      await exits();
      await refused("start");
      await refused("restart");
      screen("logout\n");
      killFake(launcher);
      await gone(launcher);
      await refused("start");
      await refused("restart");
      screen(SHELL);
      await isDone();
      expect(launches()).toEqual([]);
    });

    for (const seen of [false, true])
      it(`s-5236 launched by hand while flume ends it, the end seen before: ${seen}`, async () => {
        const { launcher } = await alphaRuns();
        expect((await done()).code).toBe(0);
        await exits();
        screen("logout\n");
        killFake(launcher);
        await gone(launcher);
        // No pause is longer than 20 * POLL_MS, and flume waits twice as long for the prompt.
        if (seen) await nap(20 * POLL_MS + 50);
        await running("alpha", "%1", ws);
        // Flume looks for the end for 120 * POLL_MS.
        await nap(120 * POLL_MS + 800);
        expect(readE("alpha").done).toBeUndefined();
        expect(await note()).toBe(null);
      }, 20_000);

    it("s-b3af launched in the moment in which flume marks it done", async () => {
      await alphaRuns();
      const runs = readFileSync(entryPath("alpha"), "utf8");
      agentEntry("alpha", "%1", undefined, ws);
      // As flume takes the label away, the launcher records itself.
      const tmux = join(dir, "bin", "tmux");
      writeFileSync(join(dir, "runs.yaml"), runs);
      writeFileSync(join(dir, "bin", "tmux-made-up"), readFileSync(tmux, "utf8"), { mode: 0o755 });
      writeFileSync(
        tmux,
        `#!/bin/sh\ncase "$*" in "set-option -p -u"*) cp "${join(dir, "runs.yaml")}" "${entryPath("alpha")}" ;; esac\nexec "${join(dir, "bin", "tmux-made-up")}" "$@"\n`,
      );
      const r = await done();
      expect(r.code).toBe(1);
      expect(r.err).toContain("agent 'alpha' was just launched again");
      expect(readFileSync(entryPath("alpha"), "utf8")).toBe(runs);
      const options = readFileSync(join(dir, "st", "opts"), "utf8")
        .trim()
        .split("\n");
      expect(options.filter((o) => o.includes("@flume_agent")).at(-1)).toBe(
        "set-option -p -t %1 @flume_agent alpha",
      );
    });

    it("s-0e51 done right after a start", async () => {
      managed(true);
      await start();
      agentEntry("alpha", "%1", undefined, ws);
      panes(`%1 ${await fakeProcess()} alpha`);
      screen(SHELL);
      expect((await flume(["agent", "start", "--name", "alpha"])).code).toBe(0);
      panes(`%1 ${await fakeProcess("parent")} alpha`);
      const r = await done("--handover", "--wait");
      expect([r.code, r.err]).toEqual([
        1,
        "flume: agent 'alpha' is just being started in pane %1. Nothing was done; try again once it runs\n",
      ]);
      expect(readE("alpha").done).toBeUndefined();
      // The launch has failed.
      panes(`%1 ${await fakeProcess()} alpha`);
      expect((await done("--wait")).code).toBe(0);
      expect(readE("alpha").done).toBe("true");
    });

    for (const how of ["after stop", "by itself"])
      it(`s-bb94 the launcher ends a moment after Claude Code: ${how}`, async () => {
        const { launcher, claude } = await alphaRuns();
        // Flume gives the launcher ten times as long.
        process.env.FLUME_SESSION_POLL_MS = "100";
        if (how === "after stop") {
          expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
          await exits();
        } else state(claude, "busy");
        expect((await done()).code).toBe(0);
        // Claude Code has ended: it has taken its state away.
        rmSync(join(dir, "home", ".claude", "sessions", `${claude}.json`));
        screen("logout\n");
        await nap(400);
        expect(readE("alpha").done).toBeUndefined();
        await sessionEnds(launcher);
        await isDone();
        expect(typed()).toEqual(how === "after stop" ? [EXIT] : []);
        expect(await note()).toBe(null);
      });

    it("s-80b9 text in the input line", async () => {
      await alphaRuns();
      screen(claudeScreen("half-a-sentence"));
      expect((await done()).code).toBe(0);
      await until(() => readE("alpha").end_failed !== undefined, 5000);
      expect(await note()).toBe("its input line has text in it");
      expect(readE("alpha").done).toBeUndefined();
      expect(typed()).toEqual([]);
    });

    for (const what of ["done", "restart", "stop", "a launch"])
      it(`s-f0e0 the reason goes away: ${what}`, async () => {
        const { launcher } = await alphaRuns({ end_failed: "no luck" });
        expect(await note()).toBe("no luck");
        if (what === "a launch") setLauncher("alpha", launcher);
        else expect((await flume(["agent", what, "--name", "alpha"])).code).toBe(0);
        expect(readE("alpha").end_failed).toBeUndefined();
        await settle(launcher);
      });

    const stop = (...args: string[]) => flume(["agent", "stop", "--name", "alpha", ...args]);
    /** Wait until the entry holds why alpha was not ended, and give what list and show say. */
    const notEnded = async () => {
      await until(() => readE("alpha").end_failed !== undefined, 5000);
      expect(readE("alpha").end_failed).toBeDefined();
      return note();
    };

    it("s-94a6 a failed stop shows in the list: text in the input line", async () => {
      await alphaRuns();
      screen(claudeScreen("half-a-sentence"));
      expect((await stop()).code).toBe(0);
      expect(await notEnded()).toBe("its input line has text in it");
      expect(readE("alpha").done).toBeUndefined();
      expect(typed()).toEqual([]);
    });

    it("s-94a6 a failed stop shows in the list: the agent does not exit", async () => {
      process.env.FLUME_SESSION_POLL_MS = "5";
      await alphaRuns();
      expect((await stop()).code).toBe(0);
      await exits();
      expect(await notEnded()).toBe("the agent did not exit");
      expect(readE("alpha").done).toBeUndefined();
      expect(typed()).toEqual([EXIT]);
    });

    it("s-f48b the reason is not shown once the agent has ended", async () => {
      const { launcher } = await alphaRuns();
      screen(claudeScreen("half-a-sentence"));
      expect((await stop()).code).toBe(0);
      expect(await notEnded()).toBe("its input line has text in it");
      await sessionEnds(launcher);
      expect(await note()).toBe(null);
    });

    it("s-247c a new stop that fails shows its own reason", async () => {
      const { claude } = await alphaRuns();
      screen(claudeScreen("half-a-sentence"));
      expect((await stop()).code).toBe(0);
      expect(await notEnded()).toBe("its input line has text in it");
      screen(EMPTY);
      state(claude, "waiting");
      expect((await stop()).code).toBe(0);
      expect(await notEnded()).toBe("it is waiting for an answer");
    });

    for (const when of ["in its turn", "told to exit"])
      it(`s-5200 stop while a restart waits or its session is ending: ${when}`, async () => {
        const alpha = await alphaRuns();
        const err = stderr();
        if (when === "in its turn") state(alpha.claude, "busy");
        await restartNow();
        if (when === "told to exit") {
          await exits();
          // Claude Code is ending: its input line is no longer there.
          state(alpha.claude, "busy");
          screen("logout\n");
        }
        const r = await stop();
        expect([r.code, r.err]).toEqual([0, ""]);
        expect(r.out).toContain("alpha: stop scheduled in pane %1");
        await nap(150);
        if (when === "in its turn") {
          expect(typed()).toEqual([]);
          state(alpha.claude, "idle");
          await exits();
        }
        await sessionEnds(alpha.launcher);
        // Flume looks at least every 20 * POLL_MS.
        await nap(1000);
        expect(typed()).toEqual([EXIT]);
        expect(readE("alpha").done).toBeUndefined();
        expect(err).toEqual([]);
        expect(await note()).toBe(null);
      });

    for (const json of [false, true])
      it(`s-ec6a stop when the old session of a restart has ended${json ? ", --json" : ""}`, async () => {
        const { launcher } = await alphaRuns();
        // Flume waits 40 times as long for the prompt.
        process.env.FLUME_SESSION_POLL_MS = "100";
        await restartNow();
        await exits();
        screen("logout\n");
        killFake(launcher);
        await gone(launcher);
        const r = await stop(...(json ? ["--json"] : []));
        expect([r.code, r.err]).toEqual([0, ""]);
        if (json)
          expect(JSON.parse(r.out)).toEqual({ name: "alpha", pane: "%1", scheduled: false });
        else
          expect(r.out).toBe(
            "alpha: its restart was stopped; it is not running and will not come back\n",
          );
        screen(SHELL);
        // No pause is longer than 20 times the first.
        await nap(2200);
        expect(typed()).toEqual([EXIT]);
        expect(await note()).toBe(null);
      });

    it("s-40c1 stop when a restart has just launched the agent", async () => {
      const { launcher } = await alphaRuns();
      await restartNow();
      await exits();
      await sessionEnds(launcher);
      await until(() => launches().length > 0);
      panes(`%1 ${await fakeProcess("parent")} alpha`);
      const r = await stop();
      expect([r.code, r.err]).toEqual([
        1,
        "flume: agent 'alpha' is just being started in pane %1. Nothing was stopped; try again once it runs\n",
      ]);
      screen(EMPTY);
      const again = await running("alpha", "%1", ws);
      expect((await stop()).code).toBe(0);
      await until(() => typed().length > 2, 5000);
      expect(typed()).toEqual([EXIT, LAUNCH, EXIT]);
      await sessionEnds(again.launcher);
      expect(await note()).toBe(null);
    });

    it("s-3e86 a stop during a restart that fails", async () => {
      const { claude } = await alphaRuns();
      state(claude, "busy");
      await restartNow();
      expect((await stop()).code).toBe(0);
      screen(claudeScreen("half-a-sentence"));
      state(claude, "idle");
      expect(await notEnded()).toBe("its input line has text in it");
      await nap(500);
      expect(typed()).toEqual([]);
      expect((await flume(["agent", "list"])).out).toMatch(/alpha .* yes /);
    });

    it("s-ab75 a restart right after a stop", async () => {
      const { launcher, claude } = await alphaRuns();
      // Flume gives the launcher ten times as long.
      process.env.FLUME_SESSION_POLL_MS = "100";
      expect((await stop()).code).toBe(0);
      await exits();
      // Claude Code has ended: it has taken its state away.
      rmSync(join(dir, "home", ".claude", "sessions", `${claude}.json`));
      screen("logout\n");
      await restartNow();
      await nap(300);
      expect(launches()).toEqual([]);
      await sessionEnds(launcher);
      await until(() => launches().length > 0, 5000);
      await runsAgain();
      expect(typed()).toEqual([EXIT, LAUNCH]);
      expect(await note()).toBe(null);
    });

    it("s-c83c wait until the agent has ended", async () => {
      const { launcher } = await alphaRuns();
      let back = false;
      const r = done("--wait").then((x) => {
        back = true;
        return x;
      });
      await exits();
      await nap(300);
      expect(back).toBe(false);
      await sessionEnds(launcher);
      const { code, err, out } = await r;
      expect([code, err]).toEqual([0, ""]);
      expect(out).toContain("alpha: ended and marked done");
      expect(readE("alpha").done).toBe("true");
    });

    it("s-a596 it ended without the note it was asked for", async () => {
      const alpha = await alphaRuns();
      const r = done("--handover", "--wait");
      await until(() => requests().length > 0, 5000);
      await sessionEnds(alpha.launcher);
      const { code, out } = await r;
      expect(code).toBe(0);
      expect(out).toContain(
        "alpha: ended and marked done; its pane %1 stays open. Its session ended before it wrote a handover note",
      );
    });

    it("s-4743 wait for an agent that is not ended", async () => {
      await alphaRuns();
      screen(claudeScreen("half-a-sentence"));
      const r = await done("--wait");
      expect([r.code, r.err]).toEqual([
        1,
        "flume: alpha was not ended: its input line has text in it\n",
      ]);
    });

    it("s-071b an agent cannot wait for its own end", async () => {
      await alphaRuns();
      for (const args of [[], ["--name", "alpha"]]) {
        const r = await flume(["agent", "done", "--wait", ...args], { AGENT_NAME: "alpha" });
        expect(r.code).toBe(2);
        expect(r.err).toContain("its own end");
      }
      await nap(100);
      expect(keys()).toEqual([]);
    });

    it("s-0b3f the daemon stops meanwhile", async () => {
      const { claude } = await alphaRuns();
      state(claude, "busy");
      // Only the command's own waits are short: the daemon here never comes to an end.
      const short = { FLUME_SESSION_IDLE_TIMEOUT_MS: "100", FLUME_SESSION_POLL_MS: "1" };
      const r = await flume(["agent", "done", "--name", "alpha", "--wait"], short);
      expect(r.code).toBe(1);
      expect(r.err).toContain("alpha was not ended: it has not ended in time");
    }, 60_000);
  });

  /** A daemon and alpha running in pane %1, between turns, showing `shows`; standard error is caught. */
  const guarded = async (shows = EMPTY) => {
    managed(true);
    await start();
    const alpha = await running("alpha", "%1", ws);
    panes("%1 1 alpha");
    screen(shows);
    return { ...alpha, err: stderr() };
  };
  const stopIt = async () => {
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
  };
  const context = (tokens: number, session = "s1") =>
    fetch(`${d?.url}/api/agents/alpha/context`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tokens, session }),
    });
  const EXIT = "paste %1 /exit";
  const NOTICE = "may be time to write a handover note";
  const FINAL = "Write a handover note now";
  /** `flume agent stop` types nothing and the daemon says why, in one more line on standard error. */
  const refuses = async (err: string[], why: string) => {
    const before = err.length;
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await until(() => err.length > before);
    expect(err.slice(before)).toEqual([`flume: not typing for alpha in pane %1: ${why}\n`]);
    expect(typed()).toEqual([]);
  };
  const TEXT = "its input line has text in it";
  const UNKNOWN = "flume cannot tell whether it is working";

  for (const [id, what, name] of [
    ["s-d28f", "a hint is not typed text", "hint"],
    ["s-01e0", "a suggestion under the cursor is not typed text", "suggestion"],
  ] as const)
    it(`${id} ${what}`, async () => {
      const { err } = await guarded(claudeScreen(name));
      await stopIt();
      await until(() => typed().length > 0);
      expect(typed()).toEqual([EXIT]);
      expect(err).toEqual([]);
    });

  for (const [id, what, name] of [
    ["s-5e31", "typed text holds flume back", "half-a-sentence"],
    ["s-4f22", "one typed letter under the cursor", "one-letter"],
    ["s-fdf9", "typed text that reads like a hint", "hint-words-typed"],
    ["s-7831", "typed text on the second line only", "second-line"],
  ] as const)
    it(`${id} ${what}`, async () => {
      const { err } = await guarded(claudeScreen(name));
      await refuses(err, TEXT);
    });

  it("typed text that looks almost like a suggestion holds flume back (qssc)", async () => {
    const { err } = await guarded();
    // What follows the prompt sign and its blank. The first five are as Claude Code 2.1.358 shows them.
    for (const shown of [
      "\u001b[7m/\u001b[0m",
      "\u001b[7m\u6f22\u001b[0m",
      "\u001b[7m/\u001b[0mcomp",
      "\u001b[7m/\u001b[0mcompact \u001b[38;5;248m<optional instructions>\u001b[39m",
      "hi /comp\u001b[7ma\u001b[0;2mct\u001b[0m",
      // A letter before the cursor, no cursor, and text on the second line.
      "O\u001b[7mn\u001b[0;2mce fixed\u001b[0m",
      "O\u001b[2mnce fixed\u001b[0m",
      "\u001b[7mO\u001b[27mn\u001b[2mce fixed\u001b[0m",
      "\u001b[7mO\u001b[0;2mnce fixed\u001b[0m\n  more",
      // The 7 is a colour's own number, not the cursor.
      "\u001b[38;5;7mO\u001b[0;2mnce fixed\u001b[0m",
    ]) {
      screen(claudeScreen("one-letter").replace("\u001b[7mO\u001b[0m", () => shown));
      await refuses(err, TEXT);
    }
  });

  it("s-dd74 an input line flume does not recognize", async () => {
    const { err } = await guarded("some output\n> \n");
    await refuses(err, "flume does not recognize its input line");
    screen(claudeScreen("shell-mode"));
    await refuses(err, "flume does not recognize its input line");
  });

  it("s-2e1b a working agent is left to finish", async () => {
    const { claude, err } = await guarded();
    state(claude, "busy");
    await stopIt();
    await nap(200);
    expect(typed()).toEqual([]);
    state(claude, "idle");
    await until(() => typed().length > 0);
    await nap(100);
    expect(typed()).toEqual([EXIT]);
    expect(err).toEqual([]);
  });

  it("s-464f an agent that waits for an answer", async () => {
    const { claude, err } = await guarded();
    state(claude, "waiting");
    await refuses(err, "it is waiting for an answer");
    state(claude, "idle");
    await nap(150);
    expect(typed()).toEqual([]);
  });

  it("s-6954 a command still runs in the background", async () => {
    // The upper rule of this screen's input box holds the session's name.
    const { claude, err } = await guarded(claudeScreen("named"));
    state(claude, "shell");
    await flume(["agent", "stop", "--name", "alpha"]);
    await until(() => typed().length > 0);
    expect(typed()).toEqual([EXIT]);
    expect(err).toEqual([]);
  });

  it("s-4688 flume cannot tell whether the agent is working", async () => {
    const { claude, err } = await guarded();
    rmSync(join(dir, "home", ".claude"), { recursive: true });
    await refuses(err, UNKNOWN);
    state(claude, "pondering");
    await refuses(err, UNKNOWN);
  });

  it("s-6ff6 a state left over from before the launch", async () => {
    const { claude, err } = await guarded();
    state(claude, "idle", Date.now() - 60_000);
    await refuses(err, UNKNOWN);
  });

  it("s-e7d5 two commands wait for one agent", async () => {
    const { claude, err } = await guarded();
    state(claude, "busy");
    await stopIt();
    expect((await done()).code).toBe(0);
    await nap(100);
    expect(typed()).toEqual([]);
    state(claude, "idle");
    await until(() => typed().length > 0);
    // Claude Code needs a moment before it says that it is busy, and then it ends.
    await nap(15);
    state(claude, "busy");
    await nap(300);
    state(claude, "idle");
    await nap(300);
    expect(typed()).toEqual([EXIT]);
    expect(err).toEqual([]);
  });

  /** How often each key other than text was pressed in alpha's pane. */
  const pressed = (key: string) => keys().filter((k) => k === `send-keys -t %1 ${key}`).length;
  const NOT_TAKEN = "its input line did not take the text";

  for (const [id, what, shows, mode] of [
    ["s-b26f", "restart in NORMAL mode", "empty", "normal"],
    ["s-94b2", "stop in INSERT mode", "insert", undefined],
    ["s-c669", "stop without vim mode", "empty", undefined],
  ] as const)
    it(`${id} ${what}`, async () => {
      const { claude, err } = await guarded(claudeScreen(shows));
      set("mode", mode);
      if (id === "s-b26f") await restartNow();
      else await stopIt();
      await until(() => sent().length > 0);
      await turn(claude);
      expect(sent()).toEqual(["/exit"]);
      expect(pressed("Enter")).toBe(1);
      expect(keys()).toHaveLength(2);
      expect(err).toEqual([]);
    });

  it("s-2df9 stop in NORMAL mode", async () => {
    const { claude, err } = await guarded();
    set("mode", "normal");
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await until(() => sent().length > 0);
    await turn(claude);
    expect(sent()).toEqual(["/exit"]);
    expect(keys()).toHaveLength(2);
    expect(err).toEqual([]);
  });

  for (const shows of ["visual", "visual-line"])
    it(`s-271a stop in VISUAL mode (${shows})`, async () => {
      const { claude, err } = await guarded(claudeScreen(shows));
      set("mode", "visual");
      set("after-escape", EMPTY);
      await stopIt();
      await until(() => sent().length > 0);
      await turn(claude);
      expect(sent()).toEqual(["/exit"]);
      expect(keys()).toEqual(["send-keys -t %1 Escape", EXIT, "send-keys -t %1 Enter"]);
      expect(err).toEqual([]);
    });

  it("s-271a a turn that starts as VISUAL mode ends is waited for", async () => {
    const { claude, err } = await guarded(claudeScreen("visual"));
    set("mode", "visual");
    // Escape does not end the mode at once, so there is time for the turn to start.
    await stopIt();
    await until(() => pressed("Escape") > 0);
    state(claude, "busy");
    screen(EMPTY);
    set("mode");
    await nap(300);
    expect(typed()).toEqual([]);
    state(claude, "idle");
    await until(() => sent().length > 0);
    await turn(claude);
    expect(sent()).toEqual(["/exit"]);
    expect(pressed("Escape")).toBe(1);
    expect(err).toEqual([]);
  });

  it("s-271a VISUAL in the conversation is not the input line's mode", async () => {
    const { claude } = await guarded(`  -- VISUAL -- is what the screen said\n${EMPTY}`);
    await stopIt();
    await until(() => sent().length > 0);
    await turn(claude);
    expect(sent()).toEqual(["/exit"]);
    expect(pressed("Escape")).toBe(0);
  });

  it("s-175e an input line that stays in VISUAL mode", async () => {
    const { err } = await guarded(claudeScreen("visual"));
    set("mode", "visual");
    await refuses(err, "its input line is in VISUAL mode");
    expect(keys()).toEqual(["send-keys -t %1 Escape"]);
  });

  for (const mode of ["normal", "visual"])
    it(`s-7b92 typed text in NORMAL or VISUAL mode (${mode})`, async () => {
      const { claude, err } = await guarded(claudeScreen(mode === "visual" ? "visual" : "empty"));
      set("mode", mode);
      set("line", "half a sentence");
      await refuses(err, TEXT);
      // Nor does Escape end a turn.
      set("line");
      state(claude, "busy");
      await stopIt();
      await nap(150);
      expect(keys()).toEqual([]);
      set("line", "half a sentence");
      state(claude, "idle");
      await until(() => err.length > 1);
      expect(err[1]).toContain(TEXT);
      expect(keys()).toEqual([]);
      expect(line()).toBe("half a sentence");
    });

  for (const shows of ["pasted", "pasted-cut"])
    it(`s-23fd a small pane (${shows})`, async () => {
      const { claude, err } = await guarded();
      // The screen as it was taken, with the other text in its line.
      set("pasted", claudeScreen(shows).replace(/Your context is[^.]*\.[^.]*restart\./, "/exit"));
      await stopIt();
      await until(() => sent().length > 0);
      await turn(claude);
      expect(sent()).toEqual(["/exit"]);
      expect(pressed("Enter")).toBe(1);
      expect(err).toEqual([]);
    });

  /** `flume agent stop` pastes "/exit", and the daemon says why it was not sent or not taken. */
  const notTaken = async (err: string[], meanwhile = async () => {}) => {
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await until(() => typed().length > 0);
    await meanwhile();
    await until(() => err.length > 0, 6000);
    expect(err).toEqual([`flume: not typing for alpha in pane %1: ${NOT_TAKEN}\n`]);
    expect(typed()).toEqual([EXIT]);
    expect(sent()).toEqual([]);
  };

  it("s-9276 the text does not show in the input line", async () => {
    const { err } = await guarded();
    set("paste", "lost");
    await notTaken(err);
    expect(keys()).toEqual([EXIT]);
  });

  it("s-b926 the text is mixed with other text", async () => {
    const { err } = await guarded();
    set("paste", "mixed");
    await notTaken(err);
    expect(keys()).toEqual([EXIT]);
    expect(line()).toBe("hal/exit");
  });

  for (const [what, status, stubborn, times] of [
    ["at once", "idle", undefined, 1],
    ["a command in the background", "shell", undefined, 1],
    ["the second time", "idle", "", 2],
  ] as const)
    it(`s-3882 the text is not taken as a message (${what})`, async () => {
      const { claude, err } = await guarded();
      state(claude, status);
      set("enter", "");
      set("stubborn", stubborn);
      await notTaken(err);
      expect(line()).toBe("");
      expect(pressed("Enter")).toBe(1);
      expect(pressed("C-c")).toBe(times);
    });

  it("s-8b13 the human adds to a text that was not taken", async () => {
    const { err } = await guarded();
    set("enter", "");
    await notTaken(err, async () => {
      await until(() => pressed("Enter") > 0);
      set("line", "/exit wait");
    });
    expect(line()).toBe("/exit wait");
    expect(pressed("C-c")).toBe(0);
  });

  /** `flume agent stop` pastes "/exit", and alpha's state becomes `status` before the text shows. */
  const overtaken = async (status: string) => {
    const alpha = await guarded();
    set("paste", "lost");
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await until(() => typed().length > 0);
    state(alpha.claude, status);
    set("line", "/exit");
    return alpha;
  };

  for (const [id, what, status] of [
    ["s-18e5", "a turn begins before the text is sent", "busy"],
    ["s-27d0", "the agent comes to wait for an answer before the text is sent", "waiting"],
  ] as const)
    it(`${id} ${what}`, async () => {
      const { claude, err } = await overtaken(status);
      await nap(300);
      expect(keys()).toEqual([EXIT]);
      expect(line()).toBe("/exit");
      state(claude, "idle");
      await until(() => sent().length > 0);
      await turn(claude);
      expect(sent()).toEqual(["/exit"]);
      expect(keys()).toEqual([EXIT, "send-keys -t %1 Enter"]);
      expect(err).toEqual([]);
    });

  it("s-18e5 the text is not sent when management is switched off during that turn", async () => {
    const { claude, err } = await overtaken("busy");
    await nap(100);
    managed(false);
    state(claude, "idle");
    await until(() => err.length > 0);
    expect(err[0]).toContain("agent management is off");
    expect(keys()).toEqual([EXIT]);
  });

  it("s-ac40 the human adds to the text during a turn that began", async () => {
    const { claude, err } = await overtaken("busy");
    await nap(100);
    set("line", "/exit wait");
    state(claude, "idle");
    await until(() => err.length > 0, 4000);
    expect(err).toEqual([`flume: not typing for alpha in pane %1: ${NOT_TAKEN}\n`]);
    expect(keys()).toEqual([EXIT]);
    expect(line()).toBe("/exit wait");
  });

  it("s-3615 a turn that began does not end in time", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "500";
    try {
      const { err } = await overtaken("busy");
      await until(() => err.length > 0, 4000);
      expect(err).toEqual([
        "flume: not typing for alpha in pane %1: it stayed busy; the text was not sent\n",
      ]);
      expect(keys()).toEqual([EXIT]);
    } finally {
      delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    }
  });

  it("s-5e14 a busy agent is exited after its turn", async () => {
    managed(true);
    await start();
    const alpha = await running("alpha", "%1");
    const shell = await fakeProcess();
    panes(`%1 ${shell} alpha`);
    screen(EMPTY);
    state(alpha.claude, "busy");
    const r = await flume(["agent", "restart", "--name", "alpha", "--no-handover"]);
    expect(r.code).toBe(0);
    await nap(150);
    expect(typed()).toEqual([]);
    state(alpha.claude, "idle");
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["paste %1 /exit"]);
    killFake(alpha.launcher);
    screen(SHELL);
    await until(() => typed().length > 1);
    expect(typed()[1]).toBe("send-keys -t %1 -l flume agent --name alpha --workspace");
    await runsAgain();
  });

  it("s-5e15 a turn that never ends", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "200";
    managed(true);
    await start();
    const alpha = await running("alpha", "%1");
    panes("%1 1 alpha");
    screen(EMPTY);
    state(alpha.claude, "busy");
    const err = stderr();
    const r = await flume(["agent", "stop", "--name", "alpha"]);
    await until(() => err.length > 0);
    delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    expect(r.code).toBe(0);
    expect(typed()).toEqual([]);
    expect(err).toEqual(["flume: alpha stayed busy; /exit not typed in pane %1\n"]);
  });

  it('s-0056 a queued "/exit" is dropped', async () => {
    const { claude, err } = await guarded();
    state(claude, "busy");
    await stopIt();
    await nap(150);
    managed(false);
    state(claude, "idle");
    await until(() => err.length > 0);
    expect(typed()).toEqual([]);
    expect(err).toHaveLength(1);
    expect(err[0]).toContain("agent management is off");
    expect(err[0]).toContain("/exit");
    expect(err[0]?.indexOf("\n")).toBe((err[0]?.length ?? 0) - 1);
  });

  it("s-15c4 words in the input line of a tiny pane", async () => {
    // The pane shows no input box that flume would know, and the words are in its line.
    await guarded("half a\n");
    set("line", "half a sentence");
    const as = { AGENT_NAME: "alpha", CLAUDE_CODE_SESSION_ID: "s1" };
    const wait = flume(["agent", "notifications", "wait"], as);
    await nap(700);
    await context(210_000);
    expect((await wait).out).toContain("a notification waits for alpha");
    expect((await flume(["agent", "notifications", "read"], as)).out).toContain(NOTICE);
    expect(keys()).toEqual([]);
    expect(line()).toBe("half a sentence");
  });

  for (const [what, tokens, text] of [
    ["first", 210_000, NOTICE],
    ["final", 260_000, FINAL],
  ] as const)
    it(`s-4d3c a notice that no longer holds: the ${what} threshold`, async () => {
      await guarded();
      const told = async (n: number, session?: string) => {
        await context(n, session);
        return unheard();
      };
      const notice = [expect.stringContaining(text)];
      expect(await told(tokens)).toEqual(notice);
      expect(await told(5_000)).toEqual([]);
      expect(await told(tokens)).toEqual(notice);
      expect(await told(5_000, "s2")).toEqual([]);
      expect(await told(tokens, "s2")).toEqual(notice);
      // A request of a command is no notice.
      await post("/api/agents/alpha/restart");
      const left = (await told(5_000, "s2")).join();
      expect(left).toContain(REQ);
      expect(left).not.toContain("Your context");
      patch("alpha", { last_launch: "later" });
      const seen = await flume(["agent", "notifications", "read"], { AGENT_NAME: "alpha" });
      expect(seen.out).not.toMatch(/Your context|Write your/);
    });

  it("s-5e41 session endpoints", async () => {
    managed(false);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen(EMPTY);
    expect((await post("/api/agents/alpha/stop")).status).toBe(409);
    managed(true);
    expect((await post("/api/agents/alpha/stop")).status).toBe(200);
    await until(() => typed().length > 0);
    expect((await post("/api/agents/Bad/stop")).status).toBe(400);
    expect((await post("/api/agents/alpha/stop", "GET")).status).toBe(405);
  });
});
