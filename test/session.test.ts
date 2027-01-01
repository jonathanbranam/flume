import { spawn } from "node:child_process";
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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stringify } from "yaml";
import { processStart } from "../src/core/agents.ts";
import { type Daemon, startDaemon } from "../src/daemon/index.ts";
import { fakeProcess, gone, killAllFakes, killFake } from "./fake-process.ts";
import { currentForm } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const saved = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  POLL: process.env.FLUME_SESSION_POLL_MS,
};
let dir: string;
let ws: string;
let d: Daemon | undefined;

const tmuxScript = (st: string) => `#!/bin/sh
case "$1" in
  list-panes) cat "${st}/panes" ;;
  capture-pane) cat "${st}/screen" 2>/dev/null ;;
  send-keys) echo "$*" >> "${st}/keys" ;;
  new-window) echo new-window >> "${st}/keys"; echo "$*" >> "${st}/windows"; echo %9 ;;
  set-option) echo "$*" >> "${st}/opts" ;;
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
  process.env.FLUME_SESSION_POLL_MS = "20";
});
afterEach(async () => {
  killAllFakes();
  await d?.close();
  d = undefined;
  process.env.PATH = saved.PATH;
  process.env.HOME = saved.HOME;
  if (saved.POLL === undefined) delete process.env.FLUME_SESSION_POLL_MS;
  else process.env.FLUME_SESSION_POLL_MS = saved.POLL;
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
/** A running agent: a live fake launcher recorded in its entry, in `pane`. Returns the launcher pid. */
const running = async (name: string, pane: string, folder?: string) => {
  const pid = await fakeProcess();
  agentEntry(name, pane, pid, folder);
  return pid;
};
const opened = () => keys().filter((k) => k === "new-window");
const start = async () => {
  d = await startDaemon({ root: ws, workspace: ws });
};

/** Run flume async, so the in-process daemon can answer. */
function flume(args: string[]): Promise<{ out: string; err: string; code: number | null }> {
  return new Promise((res) => {
    const c = spawn("node", [bin, ...args], {
      cwd: ws,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, FLUME_URL: d?.url ?? "" },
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
    const launcher = await running("alpha", "%1");
    agentEntry("beta", "%2");
    // alpha's pane process is its shell; whatever it shows (node) plays no part.
    panes(`%1 ${shell} alpha`, `%2 ${shell} beta`);
    screen("some output\n> \n");
    let r = await flume(["agent", "stop", "--name", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toEqual({ name: "alpha", pane: "%1", scheduled: true });
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
    r = await flume(["agent", "start", "--name", "beta"]);
    expect(r.code).toBe(0);
    expect(typed().slice(1)).toEqual(["send-keys -t %2 -l flume agent --name beta --workspace"]);
    expect(readFileSync(join(dir, "st", "opts"), "utf8")).toContain("@flume_agent beta");
    // restart: /exit now; the launcher exits shortly, then the launch is typed in the same pane.
    const before = typed().length;
    const flip = setInterval(() => {
      if (typed().length > before) {
        killFake(launcher);
        screen("user@host $ \n");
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
    screen("> \n");
    expect((await flume(["agent", "start", "--name", "alpha"])).code).toBe(1);
    expect((await flume(["agent", "stop", "--name", "beta"])).code).toBe(1);
    expect(typed()).toEqual([]);
  });

  it("s-e821 a busy or missing pane gets no new window", async () => {
    managed(true);
    await start();
    const editor = await fakeProcess("parent");
    agentEntry("beta", "%2");
    agentEntry("gamma", "%3");
    panes(`%2 ${editor} beta`);
    screen("> \n");
    for (const n of ["beta", "gamma"]) {
      const r = await flume(["agent", "start", "--name", n]);
      expect(r.code).toBe(1);
      expect(r.err).toContain("--new-window");
    }
    expect(keys()).toEqual([]);
    const r = await flume(["agent", "start", "--name", "gamma", "--new-window"]);
    expect(r.code).toBe(0);
    expect(keys().filter((k) => k === "new-window")).toHaveLength(1);
    expect(typed().slice(1)).toEqual(["send-keys -t %9 -l flume agent --name gamma --workspace"]);
  });

  it("s-7920 a pane running an editor after the agent exited", async () => {
    managed(true);
    await start();
    const editor = await fakeProcess("parent");
    const dead = await fakeProcess();
    agentEntry("alpha", "%1", dead);
    killFake(dead);
    await gone(dead);
    panes(`%1 ${editor} alpha`);
    screen("~\n~\n");
    const r = await flume(["agent", "restart", "--name", "alpha"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("busy");
    expect(keys()).toEqual([]);
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(1);
    expect(keys()).toEqual([]);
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
    const launcher = await running("alpha", "%1");
    const shell = await fakeProcess();
    panes(`%1 ${shell} alpha`);
    screen("> \n");
    const r = await flume(["agent", "restart", "--name", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ asked: true, scheduled: true });
    expect(r.err).toBe("");
    await until(() => typed().length > 0);
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(REQ);
    await nap(150);
    expect(typed()).toHaveLength(1);
    await writeNote();
    await until(() => typed().length > 1);
    expect(typed()[1]).toBe("send-keys -t %1 -l /exit");
    killFake(launcher);
    screen("user@host $ \n");
    await until(() => typed().length > 2);
    expect(typed()[2]).toBe("send-keys -t %1 -l flume agent --name alpha --workspace");
  });

  it("s-5e22 restart with an unread note asks for nothing", async () => {
    managed(true);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen("> \n");
    await writeNote();
    const r = await flume(["agent", "restart", "--name", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ asked: false });
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
  });

  it("s-5e23 restart with no handover", async () => {
    managed(true);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen("> \n");
    const r = await flume(["agent", "restart", "--no-handover", "--name", "alpha"]);
    expect(r.code).toBe(0);
    expect(r.err).toBe("");
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
  });

  it("s-5e24 no note in time means no restart", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "200";
    managed(true);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen("> \n");
    expect((await flume(["agent", "restart", "--name", "alpha"])).code).toBe(0);
    await nap(600);
    delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    expect(typed()).toHaveLength(1);
    expect(typed()[0]).toContain(REQ);
  });

  it("s-5e31 permission prompt and typed text", async () => {
    managed(true);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen("Do you want to proceed?\n> 1. Yes\n  2. No\n");
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await nap(150);
    screen("output\n\u2502 > half a sentence \u2502\n");
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await nap(150);
    expect(typed()).toEqual([]);
    // An old prompt far above the bottom of the screen does not refuse.
    screen(`Do you want to?\n${"line\n".repeat(10)}> \n`);
    await flume(["agent", "stop", "--name", "alpha"]);
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
  });

  it("s-5e14 a busy agent is exited after its turn", async () => {
    managed(true);
    await start();
    const launcher = await running("alpha", "%1");
    const shell = await fakeProcess();
    panes(`%1 ${shell} alpha`);
    screen("working\n  esc to interrupt\n> \n");
    const r = await flume(["agent", "restart", "--name", "alpha", "--no-handover"]);
    expect(r.code).toBe(0);
    await nap(150);
    expect(typed()).toEqual([]);
    screen("done\n> \n");
    await until(() => typed().length > 0);
    expect(typed()).toEqual(["send-keys -t %1 -l /exit"]);
    killFake(launcher);
    screen("user@host $ \n");
    await until(() => typed().length > 1);
    expect(typed()[1]).toBe("send-keys -t %1 -l flume agent --name alpha --workspace");
  });

  it("s-5e15 a turn that never ends", async () => {
    process.env.FLUME_SESSION_IDLE_TIMEOUT_MS = "200";
    managed(true);
    await start();
    await running("alpha", "%1");
    panes("%1 1 alpha");
    screen("working\n  esc to interrupt\n> \n");
    expect((await flume(["agent", "stop", "--name", "alpha"])).code).toBe(0);
    await nap(500);
    delete process.env.FLUME_SESSION_IDLE_TIMEOUT_MS;
    expect(typed()).toEqual([]);
  });

  it("s-0056 a queued context notice is dropped", async () => {
    managed(true);
    await start();
    await running("alpha", "%1", ws);
    panes("%1 1 alpha");
    screen("working\n  esc to interrupt\n> \n");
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
      screen("done\n> \n");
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
    screen("> \n");
    expect((await post("/api/agents/alpha/stop")).status).toBe(409);
    managed(true);
    expect((await post("/api/agents/alpha/stop")).status).toBe(200);
    await until(() => typed().length > 0);
    expect((await post("/api/agents/Bad/stop")).status).toBe(400);
    expect((await post("/api/agents/alpha/stop", "GET")).status).toBe(405);
  });
});
