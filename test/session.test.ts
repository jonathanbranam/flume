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
import { processStart } from "../src/core/agents.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import {
  claudeScreen,
  claudeState,
  fakeLauncher,
  fakeProcess,
  gone,
  killAllFakes,
  killFake,
} from "./fake-process.ts";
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

const tmuxScript = (st: string) => `#!/bin/sh
case "$1" in
  list-panes) cat "${st}/panes" ;;
  capture-pane)
    # Without -e, tmux leaves the styling out.
    esc=$(printf '\\033')
    case " $* " in
      *" -e "*) cat "${st}/screen" 2>/dev/null ;;
      *) sed "s/$esc\\[[0-9;]*m//g" "${st}/screen" 2>/dev/null ;;
    esac ;;
  send-keys)
    # With a file "refuse", no launch can be typed.
    case "$*" in *"flume agent --name"*) [ -e "${st}/refuse" ] && exit 1 ;; esac
    echo "$*" >> "${st}/keys" ;;
  new-window) echo new-window >> "${st}/keys"; echo "$*" >> "${st}/windows"; echo %9 ;;
  set-option) echo "$*" >> "${st}/opts" ;;
  show-options)
    while [ $# -gt 1 ] && [ "$1" != -t ]; do shift; done
    while read -r id _ label; do [ "$id" != "$2" ] || echo "$label"; done < "${st}/panes" ;;
esac
exit 0
`;

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-session-")));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "st"));
  mkdirSync(join(dir, "home"));
  ws = join(dir, "ws");
  mkdirSync(join(ws, ".flume"), { recursive: true });
  currentForm(ws);
  writeFileSync(join(dir, "bin", "tmux"), tmuxScript(join(dir, "st")));
  chmodSync(join(dir, "bin", "tmux"), 0o755);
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
  // agent left, each such wait ends at its next look, so give them time for one. The fake tmux stays
  // until then.
  rmSync(join(dir, "home"), { recursive: true, force: true });
  writeFileSync(join(dir, "st", "panes"), "");
  await nap(2 * POLL_MS);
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
const keys = (): string[] => {
  try {
    return readFileSync(join(dir, "st", "keys"), "utf8")
      .split("\n")
      .filter(Boolean);
  } catch {
    return [];
  }
};
const typed = () => keys().filter((k) => k.includes(" -l ") || k === "new-window");
const until = async (f: () => boolean, ms = 2000) => {
  for (let t = 0; t < ms && !f(); t += 10) await new Promise((x) => setTimeout(x, 10));
};
const nap = (ms: number) => new Promise((x) => setTimeout(x, ms));
/** An agent entry; with `launcher` a pid, it is recorded as the live launcher (pid and start time). */
const agentEntry = (name: string, pane: string, launcher?: number, folder?: string) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(
    join(dir, "home", ".flume", "agents", `${name}.yaml`),
    stringify({
      name,
      project: "",
      role: "",
      pane,
      ...(folder ? { folder } : {}),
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
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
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
      "send-keys -t %1 -l /exit",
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
    await until(() => typed().includes("send-keys -t %1 -l /exit"));
    expect(typed()).toContain("send-keys -t %1 -l /exit");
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
  /** NOTE of alpha in the list, and restart_failed in the JSON of list and show. */
  const note = async () => {
    const line = (await flume(["agent", "list"])).out
      .split("\n")
      .find((l) => l.startsWith("alpha"));
    const list = JSON.parse((await flume(["agent", "list", "--json"])).out);
    const show = JSON.parse((await flume(["agent", "show", "alpha", "--json"])).out);
    expect(list[0].restart_failed).toBe(show.restart_failed);
    const text = show.restart_failed === null ? "-" : `restart failed: ${show.restart_failed}`;
    expect(line?.endsWith(` ${text}`), line).toBe(true);
    return show.restart_failed;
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
    expect(typed()).toEqual(Array(2).fill("send-keys -t %1 -l /exit"));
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
    const alpha = await alphaRuns({ role: "tester" });
    expect((await flume(["agent", "restart", "--name", "alpha"])).code).toBe(0);
    await until(() => typed().length > 0);
    await turn(alpha.claude);
    rmSync(roleFile());
    await writeNote();
    expect(await failed()).toBe(NO_ROLE);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(REQ);
    expect(await note()).toBe(NO_ROLE);
    expect((await flume(["agent", "list"])).out).toMatch(/alpha .* yes /);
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
    await until(() => typed().length > 0);
    expect(typed()[0]).toContain(REQ);
    await turn(alpha.claude);
    return alpha;
  };

  it("s-e6a4 a session that ended by itself is not said to run", async () => {
    try {
      const { launcher } = await askedForNote();
      killFake(launcher);
      expect(await failed()).toContain("in time and its session has ended");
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
        expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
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
      expect(typed()).toEqual(["send-keys -t %2 -l /exit"]);
    },
  );

  it("s-401f a name given wins over AGENT_NAME and the label", async () => {
    await three();
    expect((await flume(["agent", "stop", "--name", "gamma"], alphaInBetas)).code).toBe(0);
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["send-keys -t %3 -l /exit"]);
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
  const REQ = "send-keys -t %1 -l Write your handover note now";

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
    await until(() => typed().length > 0);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(REQ);
    await turn(alpha.claude);
    await nap(150);
    expect(typed()).toHaveLength(1);
    await writeNote();
    await until(() => typed().length > 1);
    expect(typed()[1]).toBe("send-keys -t %1 -l /exit");
    killFake(alpha.launcher);
    screen(SHELL);
    await until(() => typed().length > 2);
    expect(typed()[2]).toBe("send-keys -t %1 -l flume agent --name alpha --workspace");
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
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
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
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
    await settle(launcher);
  });

  it("s-5e24 no note in time means no restart", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "200";
    managed(true);
    await start();
    const alpha = await running("alpha", "%1");
    panes("%1 1 alpha");
    screen(EMPTY);
    const err = stderr();
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    await until(() => typed().length > 0);
    await turn(alpha.claude);
    await until(() => err.length > 0);
    // Time for a wrong /exit to be typed.
    await nap(100);
    delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    expect(r.code).toBe(0);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(REQ);
    expect(err).toHaveLength(1);
    expect(err[0]).toContain("it wrote no handover note in time");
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
  const context = (tokens: number) =>
    fetch(`${d?.url}/api/agents/alpha/context`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ tokens, session: "s1" }),
    });
  const EXIT = "send-keys -t %1 -l /exit";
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

  it("s-d28f a hint is not typed text", async () => {
    const { err } = await guarded(claudeScreen("hint"));
    await context(210_000);
    await until(() => typed().length > 0);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(NOTICE);
    expect(err).toEqual([]);
  });

  for (const [id, what, name] of [
    ["s-5e31", "typed text holds flume back", "half-a-sentence"],
    ["s-fdf9", "typed text that reads like a hint", "hint-words-typed"],
    ["s-7831", "typed text on the second line only", "second-line"],
  ] as const)
    it(`${id} ${what}`, async () => {
      const { err } = await guarded(claudeScreen(name));
      await refuses(err, TEXT);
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
    await context(210_000);
    await nap(200);
    expect(typed()).toEqual([]);
    state(claude, "idle");
    await until(() => typed().length > 0);
    await nap(100);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(NOTICE);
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

  it("s-e7d5 two messages wait for one agent", async () => {
    const { claude, err } = await guarded();
    state(claude, "busy");
    await context(210_000);
    await context(260_000);
    await nap(100);
    expect(typed()).toEqual([]);
    state(claude, "idle");
    await until(() => typed().length > 0);
    // Claude Code needs a moment before it says that it is busy.
    await nap(15);
    state(claude, "busy");
    await nap(300);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(NOTICE);
    state(claude, "idle");
    await until(() => typed().length > 1);
    await nap(100);
    expect(typed()).toHaveLength(2);
    expect(typed()[1]).toContain(FINAL);
    expect(err).toEqual([]);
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
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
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

  it("s-0056 a queued context notice is dropped", async () => {
    managed(true);
    await start();
    const alpha = await running("alpha", "%1", ws);
    panes("%1 1 alpha");
    screen(EMPTY);
    state(alpha.claude, "busy");
    const err = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      const r = await fetch(`${d?.url}/api/agents/alpha/context`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tokens: 210_000, session: "s1" }),
      });
      expect(r.status).toBe(200);
      await nap(150);
      managed(false);
      state(alpha.claude, "idle");
      await until(() => err.mock.calls.length > 0);
      expect(typed()).toEqual([]);
      const lines = err.mock.calls.map((c) => String(c[0]));
      expect(lines).toHaveLength(1);
      expect(lines[0]).toContain("agent management is off");
      expect(lines[0]).toContain("may be time to write a handover note");
      expect(lines[0]?.indexOf("\n")).toBe((lines[0]?.length ?? 0) - 1);
      expect((await flume(["agent", "list"])).err).not.toContain("handover");
    } finally {
      err.mockRestore();
    }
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
