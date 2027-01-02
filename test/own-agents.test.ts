// A workspace's daemon acts only on its own agents (jvx5, i-6163): two workspaces, one and two, each
// with its own daemon, share one home folder, one made-up tmux and so one agent registry.
import { spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parse, stringify } from "yaml";
import { processStart } from "../src/core/agents.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { dropAllWork } from "../src/daemon/sessions.ts";
import {
  claudeScreen,
  claudeState,
  fakeLauncher,
  fakeProcess,
  killAllFakes,
  killFake,
} from "./fake-process.ts";
import { installTmux, noteIn, typedIn } from "./fake-tmux.ts";
import { currentForm, register } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const KEYS = ["PATH", "HOME", "CLAUDE_CONFIG_DIR", "FLUME_SESSION_POLL_MS"] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));
let dir: string;
let one: string;
let two: string;
/** The running daemons, by workspace folder. */
const daemons = new Map<string, Daemon>();
let growing: NodeJS.Timeout | undefined;
let stderr: string[];

beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "flume-own-")));
  for (const d of ["bin", "st", "home/.flume/agents", "claude/projects/p"])
    mkdirSync(join(dir, d), { recursive: true });
  [one, two] = ["one", "two"].map((n) => {
    const ws = join(dir, n);
    mkdirSync(join(ws, ".flume"), { recursive: true });
    currentForm(ws);
    return ws;
  }) as [string, string];
  installTmux(join(dir, "bin"), join(dir, "st"));
  writeFileSync(join(dir, "st", "panes"), "");
  // An empty input line of claude, and a shell's prompt below it.
  screen(IDLE);
  process.env.PATH = `${join(dir, "bin")}:${saved.PATH}`;
  process.env.HOME = join(dir, "home");
  process.env.CLAUDE_CONFIG_DIR = join(dir, "claude");
  process.env.FLUME_SESSION_POLL_MS = "20";
  stderr = [];
  vi.spyOn(process.stderr, "write").mockImplementation((x) => {
    stderr.push(String(x));
    return true;
  });
});
afterEach(async () => {
  clearInterval(growing);
  growing = undefined;
  for (const d of daemons.values()) await d.close();
  daemons.clear();
  killAllFakes();
  // What flume still does for this test's agents outlives the daemons, and the next test has an alpha
  // too. With no agent left, nothing more is typed (g7ry).
  rmSync(join(dir, "home"), { recursive: true, force: true });
  await dropAllWork();
  vi.restoreAllMocks();
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
  rmSync(dir, { recursive: true, force: true });
});

const IDLE = `${claudeScreen("empty")}$ \n`;
const screen = (text: string) => writeFileSync(join(dir, "st", "screen"), text);
/** Alpha was told to end. */
const EXIT = "SIGTERM alpha";
/** The lines typed (without the Enter after each), the windows opened, and who was told to end. */
const typed = () => typedIn(join(dir, "st"));
const nap = (ms: number) => new Promise((x) => setTimeout(x, ms));
const until = async (f: () => boolean, ms = 10_000) => {
  for (const end = Date.now() + ms; Date.now() < end && !f(); ) await nap(10);
};
/** A workspace's config: thresholds of 1000 and 2000 tokens, `minutes` before the restart, and `max` agents. */
const config = (ws: string, managed: boolean, minutes = 0.005, max?: number) =>
  writeFileSync(
    join(ws, ".flume", "config.yaml"),
    stringify({
      root: ".",
      ...(managed ? { agents: "managed" } : {}),
      context_notice_tokens: "1000",
      context_final_tokens: "2000",
      context_restart_minutes: String(minutes),
      ...(max === undefined ? {} : { agents_max: String(max) }),
    }),
  );
/** Start a workspace's daemon. The two read transcripts at different paces, so neither is always first. */
const serve = async (ws: string, contextPollMs: number, workspace = ws) => {
  daemons.set(ws, await startDaemon({ root: ws, workspace, contextPollMs }));
};
const serveBoth = async () => {
  await serve(one, 70);
  await serve(two, 30);
};

const entryPath = (name: string) => join(dir, "home", ".flume", "agents", `${name}.yaml`);
const entryText = (name: string) => readFileSync(entryPath(name), "utf8");
const entry = (name: string): Record<string, string> => parse(entryText(name));
const agentEntry = (name: string, more: Record<string, string> = {}) =>
  writeFileSync(
    entryPath(name),
    stringify({
      name,
      project: "",
      role: "",
      pane: "",
      created: "x",
      last_launch: "x",
      ...more,
    }),
  );
let alphaClaude: number;
/** Whether alpha is in a turn, as Claude Code records it. */
const working = (on: boolean) =>
  claudeState(join(dir, "claude"), alphaClaude, on ? "busy" : "idle");
/** Alpha running in pane %1, between turns, last launched in `folder` (absent: its workspace is not known). */
const runningAlpha = async (folder?: string) => {
  const { launcher: pid, claude } = await fakeLauncher({ note: noteIn(join(dir, "st"), "alpha") });
  alphaClaude = claude;
  working(false);
  const shell = await fakeProcess();
  writeFileSync(join(dir, "st", "panes"), `%1 ${shell} alpha\n`);
  agentEntry("alpha", {
    pane: "%1",
    ...(folder ? { folder } : {}),
    claude_session: "sess-1",
    launcher_pid: String(pid),
    launcher_start: processStart(pid) as string,
  });
  return pid;
};
/** Alpha has been launched again, in `folder`; its processes here are the same. */
const launched = (folder: string) =>
  writeFileSync(
    entryPath("alpha"),
    stringify({ ...entry("alpha"), folder, last_launch: String(Math.random()) }),
  );
const transcript = (tokens: number) =>
  writeFileSync(
    join(dir, "claude", "projects", "p", "sess-1.jsonl"),
    `${JSON.stringify({ type: "assistant", message: { usage: { input_tokens: tokens } } })}\n`,
  );
/** Alpha's context grows from `tokens` by one token every 15 ms, as a working agent's does. */
const grow = (tokens: number) => {
  clearInterval(growing);
  let n = tokens;
  transcript(n);
  growing = setInterval(() => transcript(++n), 15);
};

/** Run flume in a workspace, async, so that its in-process daemon can answer. */
function flume(
  ws: string,
  args: string[],
  o: { as?: string; input?: string } = {},
): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((res) => {
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      FLUME_URL: daemons.get(ws)?.url ?? "",
      ...(o.as ? { AGENT_NAME: o.as } : {}),
    };
    const c = spawn("node", [bin, ...args], { cwd: ws, env });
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
const call = async (ws: string, method: string, path: string, body?: unknown) => {
  const r = await fetch(`${daemons.get(ws)?.url}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: r.status, body: (await r.json()) as any };
};
const writeNote = (ws: string) =>
  call(ws, "PUT", "/api/agents/alpha/handover", { body: "Go on with the work.\n" });

/** What a workspace's daemon has told alpha, read or not. */
const told = (ws: string): string[] => {
  const file = join(ws, ".flume", "notifications", "alpha.yaml");
  return existsSync(file)
    ? (parse(readFileSync(file, "utf8")) as { text: string }[]).map((n) => n.text)
    : [];
};

const NOTICE = "It may be time to write a handover note";
const FINAL = "Write a handover note now";

describe("a daemon's own work reaches only its workspace's agents", () => {
  it("s-c930 one notice", async () => {
    config(one, true);
    config(two, true);
    await serveBoth();
    await runningAlpha(one);
    grow(1200);
    await until(() => told(one).length > 0);
    await nap(500);
    expect(told(one)).toEqual([expect.stringContaining(NOTICE)]);
    expect(told(two)).toEqual([]);
    expect(typed()).toEqual([]);
    expect(stderr).toEqual([]);
  });

  it("s-daf8 one restart", async () => {
    config(one, true);
    config(two, true);
    await serveBoth();
    await writeNote(one);
    const launcher = await runningAlpha(one);
    grow(2200);
    await until(() => typed().some((k) => k === EXIT));
    killFake(launcher);
    await until(() => typed().some((k) => k.includes("flume agent --name alpha")));
    await nap(700);
    expect(told(one)).toEqual([expect.stringContaining(FINAL)]);
    expect(told(two)).toEqual([]);
    expect(typed()).toEqual([EXIT, "send-keys -t %1 -l flume agent --name alpha --workspace"]);
    expect(stderr).toEqual([]);
    // The restart ends once alpha runs.
    await runningAlpha(one);
    await nap(200);
  });

  it("s-31e8 its own workspace's settings", async () => {
    config(one, false);
    config(two, true);
    await serveBoth();
    await runningAlpha(one);
    grow(1200);
    await nap(400);
    grow(2200);
    await nap(900);
    expect(typed()).toEqual([]);
    expect([told(one).length, told(two).length]).toEqual([2, 0]);
    // One's own daemon did see it.
    expect(Number(entry("alpha").context_tokens)).toBeGreaterThanOrEqual(2200);
  });

  it("s-7933 unknown workspace", async () => {
    config(one, true);
    config(two, true);
    await serveBoth();
    await runningAlpha();
    const before = entryText("alpha");
    grow(1200);
    await nap(400);
    grow(2200);
    await nap(900);
    expect(typed()).toEqual([]);
    expect([...told(one), ...told(two)]).toEqual([]);
    expect(entryText("alpha")).toBe(before);
  });

  it("s-cdda a workspace reached through a symbolic link", async () => {
    config(one, true);
    const link = join(dir, "link");
    symlinkSync(one, link);
    await serve(one, 50, link);
    await runningAlpha(one);
    grow(1200);
    await until(() => told(one).length > 0);
    await nap(200);
    expect(told(one)).toEqual([expect.stringContaining(NOTICE)]);
  });

  it("s-a8c5 launched in the other workspace while its restart waits", async () => {
    config(one, true, 0.02);
    config(two, true, 0.02);
    await serveBoth();
    await runningAlpha(one);
    // Only one's daemon is told, and no transcript grows, so two's has nothing to do either way.
    await call(one, "POST", "/api/agents/alpha/context", { tokens: 2200, session: "sess-1" });
    expect(told(one)).toEqual([expect.stringContaining(FINAL)]);
    launched(two);
    await nap(1600);
    expect(typed()).toEqual([]);
    expect(stderr).toEqual([]);
  });

  it("s-080a nothing is written for an agent that has moved", async () => {
    config(one, true);
    config(two, true);
    await serveBoth();
    await runningAlpha(one);
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "400";
    try {
      expect((await flume(one, ["agent", "restart", "--name", "alpha"])).code).toBe(0);
      launched(two);
      await until(() => stderr.some((l) => l.includes("no handover note in time")));
      expect(stderr.join("")).toContain("restart of alpha failed: it wrote no handover note");
      expect(entry("alpha").restart_failed).toBeUndefined();
    } finally {
      delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    }
  });

  it("s-5104 the automatic restart keeps to the same rule", async () => {
    config(one, true);
    await serve(one, 70);
    await runningAlpha(one);
    writeFileSync(entryPath("alpha"), stringify({ ...entry("alpha"), role: "tester" }));
    await call(one, "POST", "/api/agents/alpha/context", { tokens: 2200, session: "sess-1" });
    await until(() => entry("alpha").restart_failed !== undefined);
    await nap(200);
    expect(typed()).toEqual([]);
    const line = (await flume(one, ["agent", "list"])).out.split("\n")[1];
    expect(line).toMatch(/^alpha .* yes .* restart failed: no role tester /);
  });

  it("s-91af the automatic restart of an agent that is being ended", async () => {
    config(one, true);
    await serve(one, 60_000);
    await runningAlpha(one);
    const r = await call(one, "POST", "/api/agents/alpha/done", { handover: true });
    expect(r.body.asked).toBe(true);
    await call(one, "POST", "/api/agents/alpha/context", { tokens: 2200, session: "sess-1" });
    // The restart comes due after 0.3 s.
    await nap(900);
    expect(typed()).toEqual([]);
    // It takes the place of the request, which alpha had not read.
    expect(told(one)).toEqual([expect.stringContaining(FINAL)]);
    expect(entry("alpha")).not.toHaveProperty("restart_failed");
    expect(stderr).toEqual([]);
  });

  const context = (tokens: number, session: string) =>
    call(one, "POST", "/api/agents/alpha/context", { tokens, session });
  /** What one's daemon has told alpha that it has not read and that still holds. */
  const unheard = () =>
    (
      parse(readFileSync(join(one, ".flume", "notifications", "alpha.yaml"), "utf8")) as {
        text: string;
        read: string;
        dropped?: string;
      }[]
    ).filter((n) => n.read === "" && !n.dropped);
  const noteUnread = async () =>
    (await call(one, "GET", "/api/agents/alpha/handover")).body.note.read === "";
  const LAUNCH = "send-keys -t %1 -l flume agent --name alpha --workspace";
  const SMALL = claudeScreen("small-full-empty");
  const REQUEST = "Write your handover note now with";
  const requested = () => until(() => told(one).some((t) => t.startsWith(REQUEST)));
  /** Alpha goes on, or stays away: nothing was typed or told to end, and no failure shows. */
  const leftAlone = async () => {
    await nap(700);
    expect(typed()).toEqual([]);
    const { restart_failed, end_failed, end_held } = entry("alpha");
    expect([restart_failed, end_failed, end_held]).toEqual([undefined, undefined, undefined]);
    expect((await flume(one, ["agent", "list"])).out.split("\n")[1]).toMatch(/ -$/);
    expect(stderr).toEqual([]);
  };

  for (const waits of ["for its turn", "for the note", "for the input line"])
    it(`s-5d99 ended by the human during the automatic restart, which waits ${waits}`, async () => {
      config(one, true);
      await serve(one, 60_000);
      if (waits !== "for the note") await writeNote(one);
      const launcher = await runningAlpha(one);
      if (waits === "for its turn") working(true);
      if (waits === "for the input line") screen(SMALL);
      await context(2200, "sess-1");
      // The restart comes due after 0.3 s.
      if (waits === "for the note") await requested();
      else if (waits === "for its turn") await nap(900);
      else await until(() => entry("alpha").end_held !== undefined);
      screen(IDLE);
      if (waits === "for the input line") screen("$ \n");
      killFake(launcher);
      await leftAlone();
      if (waits !== "for the note") expect(await noteUnread()).toBe(true);
      expect(unheard().filter((n) => n.text.startsWith(REQUEST))).toEqual([]);
    });

  it("s-e377 the agent has ended when its restart comes due", async () => {
    config(one, true, 0.01);
    await serve(one, 60_000);
    await writeNote(one);
    const launcher = await runningAlpha(one);
    await context(2200, "sess-1");
    killFake(launcher);
    // The restart comes due after 0.6 s.
    await nap(700);
    await leftAlone();
    expect(await noteUnread()).toBe(true);
  });

  for (const waits of ["for the input line", "for the note"])
    it(`s-2042 the count starts again during an automatic restart that waits ${waits}`, async () => {
      config(one, true);
      await serve(one, 60_000);
      await runningAlpha(one);
      if (waits === "for the input line") {
        await writeNote(one);
        screen(SMALL);
      }
      await context(2200, "sess-1");
      if (waits === "for the note") await requested();
      else await until(() => entry("alpha").end_held !== undefined);
      await context(100, "sess-2");
      expect(entry("alpha").end_held).toBeUndefined();
      expect(unheard()).toEqual([]);
      screen(IDLE);
      if (waits === "for the note") await writeNote(one);
      await leftAlone();
    });

  it("s-327b the count starts again when the session was told to end", async () => {
    config(one, true);
    await serve(one, 60_000);
    await writeNote(one);
    const launcher = await runningAlpha(one);
    await context(2200, "sess-1");
    await until(() => typed().length > 0);
    await context(100, "sess-2");
    killFake(launcher);
    await until(() => typed().length > 1);
    expect(typed()).toEqual([EXIT, LAUNCH]);
    await runningAlpha(one);
    await nap(200);
  });

  for (const tookOver of [false, true])
    it(`s-f129 the count starts again during a restart that somebody asked for, in place of an automatic one: ${tookOver}`, async () => {
      config(one, true, tookOver ? 0.005 : 10);
      await serve(one, 60_000);
      await runningAlpha(one);
      await context(2200, "sess-1");
      if (tookOver) await requested();
      expect((await flume(one, ["agent", "restart", "--name", "alpha"])).code).toBe(0);
      await requested();
      await context(100, "sess-2");
      await nap(200);
      expect(typed()).toEqual([]);
      await writeNote(one);
      await until(() => typed().length > 0);
      expect(typed()).toEqual([EXIT]);
    });

  it("s-6c18 context of an agent of another workspace", async () => {
    config(one, true);
    config(two, true);
    await serve(two, 30);
    agentEntry("alpha", { folder: one });
    agentEntry("beta");
    for (const name of ["alpha", "beta"]) {
      const before = entryText(name);
      const r = await call(two, "POST", `/api/agents/${name}/context`, {
        tokens: 5,
        session: "s1",
      });
      expect(r.status).toBe(409);
      expect(entryText(name)).toBe(before);
    }
    const r = await flume(two, ["statusline"], {
      as: "alpha",
      input: JSON.stringify({
        session_id: "s1",
        context_window: { current_usage: { input_tokens: 5000 } },
      }),
    });
    expect(r.code).toBe(0);
    expect(r.out).toContain("alpha \u00b7 5k");
    const e = entry("alpha");
    expect([e.context_tokens, e.statusline_session]).toEqual([undefined, undefined]);
  });
});

/** The one line that refuses to act in workspace two on an agent of workspace one. */
const refusal = (name = "alpha") =>
  `agent '${name}' belongs to the workspace ${one}, not to this one (${two}). Nothing was done; run the command there.`;

describe("commands refuse an agent of another workspace", () => {
  it("s-f35c a command from the wrong workspace", async () => {
    config(one, true);
    config(two, true);
    await serveBoth();
    agentEntry("alpha", { pane: "%1", folder: one });
    const before = entryText("alpha");
    const task = (await flume(two, ["task", "new", "--area", "misc", "T"])).out.trim();
    const holder = async () =>
      JSON.parse((await flume(two, ["task", "show", task, "--json"])).out).assignee;
    const unheld = await holder();
    for (const managed of [true, false]) {
      config(two, managed);
      for (const args of [["start"], ["stop"], ["restart"], ["done"], ["start", "--task", task]]) {
        const r = await flume(two, ["agent", ...args, "--name", "alpha"]);
        expect([r.code, r.out, r.err]).toEqual([1, "", `flume: ${refusal()}\n`]);
      }
    }
    expect(typed()).toEqual([]);
    expect(entryText("alpha")).toBe(before);
    expect(unheld).not.toBe("alpha");
    expect(await holder()).toBe(unheld);
  });

  it("s-f66f agent endpoints for an agent of another workspace", async () => {
    await serve(two, 30);
    agentEntry("alpha", { pane: "%1", folder: one });
    const before = entryText("alpha");
    for (const managed of [true, false]) {
      config(two, managed);
      for (const what of ["start", "stop", "restart", "done"]) {
        const r = await call(two, "POST", `/api/agents/alpha/${what}`);
        expect([r.status, r.body.error]).toEqual([409, refusal()]);
      }
    }
    for (const [method, path, body] of [
      ["POST", "/api/agents/alpha/stage", { prompt: "p" }],
      ["DELETE", "/api/agents/alpha", undefined],
      ["DELETE", "/api/agents/alpha?force=1", undefined],
    ] as const) {
      const r = await call(two, method, path, body);
      expect([r.status, r.body.error]).toEqual([409, refusal()]);
    }
    expect(entryText("alpha")).toBe(before);
  });

  it("s-a10d a command under way when the agent has moved", async () => {
    config(one, true);
    await serve(one, 60_000);
    await runningAlpha(one);
    working(true);
    expect((await flume(one, ["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await nap(150);
    launched(two);
    working(false);
    await until(() => stderr.length > 0);
    await nap(150);
    expect(typed()).toEqual([]);
    expect(stderr).toHaveLength(1);
    expect(stderr[0]).toContain(`belongs to the workspace ${two}`);
    expect(stderr[0]).toContain("Dropped: the end of agent 'alpha'");
    expect(stderr[0]?.indexOf("\n")).toBe((stderr[0]?.length ?? 0) - 1);
  });

  /** Alpha's entry comes to name a folder outside any workspace. */
  const leave = () =>
    writeFileSync(entryPath("alpha"), stringify({ ...entry("alpha"), folder: join(dir, "out") }));
  /** One line on standard error: alpha, workspace one and the text that was dropped. */
  const expectDropped = (text: string) => {
    expect(stderr).toHaveLength(1);
    for (const part of ["'alpha'", one, text]) expect(stderr[0]).toContain(part);
    expect(stderr[0]?.indexOf("\n")).toBe((stderr[0]?.length ?? 0) - 1);
  };

  it("s-23bb a notice when the agent's workspace is no longer known", async () => {
    config(one, true);
    await serve(one, 60_000);
    await runningAlpha(one);
    await call(one, "POST", "/api/agents/alpha/context", { tokens: 1200, session: "sess-1" });
    const before = told(one);
    expect(before).toEqual([expect.stringContaining(NOTICE)]);
    launched(join(dir, "out"));
    await call(one, "POST", "/api/agents/alpha/context", { tokens: 2200, session: "sess-1" });
    await nap(600);
    expect(typed()).toEqual([]);
    expect(told(one)).toEqual(before);
    const r = await flume(one, ["agent", "notifications", "read"], { as: "alpha" });
    expect(r.out).not.toContain("handover");
  });

  for (const [step, text] of [
    ["its end", "the end of agent 'alpha'"],
    ["the launch", "flume agent --name alpha"],
  ] as const)
    it(`s-480f an automatic restart when the agent's workspace is no longer known, before ${step}`, async () => {
      config(one, true);
      await serve(one, 60_000);
      await writeNote(one);
      const launcher = await runningAlpha(one);
      await call(one, "POST", "/api/agents/alpha/context", { tokens: 2200, session: "sess-1" });
      if (step === "the launch") {
        await until(() => typed().length > 0);
        leave();
        killFake(launcher);
      } else {
        working(true);
        // The restart comes due during the turn.
        await nap(900);
        leave();
        working(false);
      }
      await until(() => stderr.length > 0);
      await nap(300);
      expect(typed()).toEqual(step === "the launch" ? [EXIT] : []);
      expectDropped(text);
    });

  it("s-18dd a command under way when the agent's workspace is no longer known", async () => {
    config(one, true);
    await serve(one, 60_000);
    const launcher = await runningAlpha(one);
    working(true);
    const r = await flume(one, ["agent", "restart", "--name", "alpha", "--no-handover"]);
    expect([r.code, r.err]).toEqual([0, ""]);
    leave();
    working(false);
    await until(() => typed().length > 0);
    killFake(launcher);
    await until(() => typed().length > 1);
    expect(typed()).toEqual([EXIT, "send-keys -t %1 -l flume agent --name alpha --workspace"]);
    expect(stderr).toEqual([]);
  });

  for (const managed of [false, true])
    it(`s-4f4d an unread notice when the agent has moved, management ${managed ? "on" : "off"}`, async () => {
      config(one, managed);
      await serve(one, 60_000);
      await runningAlpha(one);
      await call(one, "POST", "/api/agents/alpha/context", { tokens: 1200, session: "sess-1" });
      expect(told(one)).toHaveLength(1);
      for (const folder of [two, one]) {
        launched(folder);
        const r = await flume(one, ["task", "list"], { as: "alpha" });
        expect([r.code, r.err]).toEqual([0, ""]);
      }
      const r = await flume(one, ["agent", "notifications", "read"], { as: "alpha" });
      expect(r.out).not.toContain("handover");
      expect(typed()).toEqual([]);
    });

  it("s-b011 a staged agent belongs to the workspace it was staged in", async () => {
    config(one, true);
    config(two, true);
    await serveBoth();
    expect(
      (await flume(one, ["agent", "stage", "--name", "alpha", "--workspace", "go"])).code,
    ).toBe(0);
    expect(entry("alpha").workspace).toBe(one);
    const r = await flume(two, ["agent", "start", "--name", "alpha"]);
    expect([r.code, r.err]).toEqual([1, `flume: ${refusal()}\n`]);
    expect(typed()).toEqual([]);
    expect((await flume(one, ["agent", "start", "--name", "alpha"])).code).toBe(0);
    expect(typed()).toEqual([
      "new-window",
      "send-keys -t %9 -l flume agent --name alpha --workspace",
    ]);
  });

  it("s-9460 stage and remove from the wrong workspace", async () => {
    await serveBoth();
    agentEntry("alpha", { folder: one });
    expect((await writeNote(one)).status).toBe(200);
    const note = async () => (await call(one, "GET", "/api/agents/alpha/handover")).body.note;
    const before = [entryText("alpha"), await note()];
    for (const args of [
      ["stage", "--name", "alpha", "--workspace", "go"],
      ["remove", "alpha"],
      ["remove", "alpha", "--force"],
    ]) {
      const r = await flume(two, ["agent", ...args]);
      expect([r.code, r.err]).toEqual([1, `flume: ${refusal()}\n`]);
    }
    expect([entryText("alpha"), await note()]).toEqual(before);
  });

  it("s-544a stage and remove an agent of unknown workspace", async () => {
    await serveBoth();
    for (const ws of [one, two]) {
      agentEntry("alpha");
      agentEntry("beta");
      const s = await flume(ws, ["agent", "stage", "--name", "alpha", "--workspace", "go"]);
      expect([s.code, s.err]).toEqual([0, ""]);
      expect(entry("alpha").workspace).toBe(ws);
      const r = await flume(ws, ["agent", "remove", "beta"]);
      expect([r.code, r.err]).toEqual([0, ""]);
    }
    // Now that it is known to be two's, one is refused.
    expect((await flume(one, ["agent", "remove", "alpha"])).code).toBe(1);
  });
});

/** The line that refuses a start in a workspace at its limit, where `who` run. */
const atLimit = (max: number, who: string) =>
  `flume: this workspace's limit of ${max} running agents (agents_max in .flume/config.yaml) is reached: ${who}. Nothing was started. Free a place by ending a flexible agent that has finished or only waits: flume agent done --name NAME, with --handover when its work may come back to it. An agent not marked flexible keeps its place: do not end it to make room\n`;
/** An agent last launched in `folder` that runs. */
const runs = async (name: string, folder: string) => {
  const pid = await fakeProcess();
  agentEntry(name, {
    folder,
    launcher_pid: String(pid),
    launcher_start: processStart(pid) as string,
  });
};
const stage = async (ws: string, name: string) =>
  expect((await flume(ws, ["agent", "stage", "--name", name, "--workspace", "go"])).code).toBe(0);
const startIn = (ws: string, name: string) => flume(ws, ["agent", "start", "--name", name]);

describe("the agent limit counts only the workspace's agents", () => {
  it("s-9b24 another workspace's agents do not count", async () => {
    config(one, true, undefined, 2);
    config(two, true);
    await serveBoth();
    await runs("a", one);
    for (const name of ["x", "y", "z"]) await runs(name, two);
    await stage(one, "b");
    const b = await startIn(one, "b");
    expect([b.code, b.err]).toEqual([0, ""]);
    await runs("b", one);
    await stage(one, "c");
    const before = typed();
    expect(before).toHaveLength(2);
    const r = await startIn(one, "c");
    expect([r.code, r.out, r.err]).toEqual([1, "", atLimit(2, "a, b run")]);
    expect(typed()).toEqual(before);
  });

  it("s-1825 an agent staged in another workspace does not count", async () => {
    config(one, true, undefined, 1);
    config(two, true);
    await serveBoth();
    await stage(two, "beta");
    await stage(one, "alpha");
    const r = await startIn(one, "alpha");
    expect([r.code, r.err]).toEqual([0, ""]);
  });

  it("s-9305 starting an agent of no known workspace", async () => {
    config(one, true, undefined, 1);
    await serve(one, 60_000);
    agentEntry("u");
    agentEntry("v");
    const u = await startIn(one, "u");
    expect([u.code, u.err]).toEqual([0, ""]);
    const before = typed();
    const v = await startIn(one, "v");
    expect([v.code, v.out, v.err]).toEqual([1, "", atLimit(1, "u runs")]);
    expect(typed()).toEqual(before);
  });
});

describe("prune removes only the workspace's agents", () => {
  it("s-b6db prune leaves other workspaces alone", async () => {
    await serveBoth();
    agentEntry("alpha", { folder: one });
    agentEntry("beta", { folder: two });
    // Liveness cannot be told: the made-up ps fails for this agent's process.
    agentEntry("gamma", { folder: two, launcher_pid: "1", launcher_start: "x" });
    writeFileSync(join(dir, "bin", "ps"), "#!/bin/sh\nexit 2\n");
    chmodSync(join(dir, "bin", "ps"), 0o755);
    const task = (await flume(two, ["task", "new", "--area", "misc", "T"])).out.trim();
    expect((await flume(two, ["task", "assign", task, "beta"])).code).toBe(0);
    const prune = (...more: string[]) => flume(one, ["agent", "prune", "--all-projects", ...more]);
    const dry = await prune("--dry-run");
    expect([dry.code, dry.out, dry.err]).toEqual([0, "would remove agent alpha\n", ""]);
    const real = await prune("--json");
    expect(JSON.parse(real.out)).toEqual({ dry_run: false, names: ["alpha"], skipped_unknown: [] });
    expect(real.err).toBe("");
    expect(["alpha", "beta", "gamma"].map((n) => existsSync(entryPath(n)))).toEqual([
      false,
      true,
      true,
    ]);
  });
});

describe("the list keeps to the workspace, and shows the whole computer when asked", () => {
  const HEADER = [
    "NAME",
    "PANE",
    "PROJECT",
    "LIVE",
    "LAST-LAUNCH",
    "LAST-SEEN",
    "CONTEXT",
    "PLACE",
    "NOTE",
  ];
  const WIDE = ["NAME", "PANE", "WORKSPACE", ...HEADER.slice(2)];
  /** The table's lines as cells; no cell here holds a space. */
  const table = async (cwd: string, args: string[] = [], as?: string) => {
    const r = await flume(cwd, ["agent", "list", ...args], { as });
    expect([r.code, r.err]).toEqual([0, ""]);
    return r.out
      .trimEnd()
      .split("\n")
      .map((l) => l.split(/ +/));
  };
  const json = async (cwd: string, ...args: string[]) =>
    JSON.parse((await flume(cwd, ["agent", "list", "--json", ...args])).out) as {
      name: string;
      workspace: string | null;
    }[];
  const names = (rows: string[][]) => rows.slice(1).map((r) => r[0]);
  /** Both workspaces have a project app: alpha and lead are one's, beta is two's. */
  const fixture = () => {
    for (const ws of [one, two]) {
      config(ws, true);
      register(ws, "app");
      mkdirSync(join(ws, "app"));
    }
    agentEntry("alpha", { project: "app", folder: join(one, "app") });
    agentEntry("beta", { project: "app", folder: two });
    agentEntry("lead", { folder: one });
    return join(one, "app");
  };

  it("s-4dd9 the list keeps to the workspace", async () => {
    const app = fixture();
    const here = await table(app);
    expect([here[0], names(here)]).toEqual([HEADER, ["alpha"]]);
    const all = await table(app, ["--all-projects"]);
    expect([all[0], names(all)]).toEqual([HEADER, ["alpha", "lead"]]);
    expect((await json(app, "--all-projects")).map((e) => [e.name, e.workspace])).toEqual([
      ["alpha", one],
      ["lead", one],
    ]);
  });

  it("s-e206 the list of the whole computer", async () => {
    const app = fixture();
    const whole = await table(app, ["--all-workspaces"]);
    expect(whole[0]).toEqual(WIDE);
    expect(whole.slice(1).map((r) => [r[0], r[2], r[3]])).toEqual([
      ["alpha", one, "app"],
      ["beta", two, "app"],
      ["lead", one, "-"],
    ]);
    expect(await table(app, ["--all-workspaces"], "alpha")).toEqual(whole);
    expect(await table(dir)).toEqual(whole);
    const rows = await json(app, "--all-workspaces");
    expect(rows.map((e) => [e.name, e.workspace])).toEqual([
      ["alpha", one],
      ["beta", two],
      ["lead", one],
    ]);
    expect(await json(dir)).toEqual(rows);
  });

  it("s-f995 a project in the list of the whole computer", async () => {
    fixture();
    agentEntry("gamma", { project: "web", folder: two });
    const of = async (p: string) => names(await table(one, ["--all-workspaces", "--project", p]));
    expect(await of("app")).toEqual(["alpha", "beta"]);
    expect(await of("web")).toEqual(["gamma"]);
    expect(await of("nope")).toEqual([]);
    const both = ["agent", "list", "--all-workspaces", "--project", "app", "--all-projects"];
    expect((await flume(one, both)).code).toBe(2);
  });

  it("s-9dd1 an agent of no known workspace", async () => {
    config(one, true, undefined, 1);
    await serve(one, 60_000);
    agentEntry("ghost");
    await stage(one, "alpha");
    const r = await startIn(one, "alpha");
    expect([r.code, r.err]).toEqual([0, ""]);
    const pruned = await flume(one, ["agent", "prune", "--all-projects", "--json"]);
    expect(pruned.code).toBe(0);
    expect(pruned.out + pruned.err).not.toContain("ghost");
    expect(existsSync(entryPath("ghost"))).toBe(true);
    expect(names(await table(one, ["--all-projects"]))).not.toContain("ghost");
    const row = (await table(one, ["--all-workspaces"])).find((l) => l[0] === "ghost");
    expect(row?.[2]).toBe("-");
    const e = (await json(one, "--all-workspaces")).find((x) => x.name === "ghost");
    expect(e?.workspace).toBeNull();
  });

  it("s-cb71 show says which workspace", async () => {
    agentEntry("alpha", { folder: two });
    agentEntry("ghost");
    for (const [name, workspace] of [
      ["alpha", two],
      ["ghost", null],
    ]) {
      const args = ["agent", "show", name as string];
      const yaml = await flume(one, args);
      expect([yaml.code, parse(yaml.out).workspace]).toEqual([0, workspace]);
      const j = await flume(one, [...args, "--json"]);
      expect([j.code, JSON.parse(j.out).workspace]).toEqual([0, workspace]);
    }
  });
});
