// Waking an idle agent (4e5c). "Idle" here is an open wait, or an inbox, that has got nothing.
import type { ChildProcess } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { type AddressInfo, createServer, type Server } from "node:net";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeLauncher, killFake } from "./fake-process.ts";
import { entryOf, place, until } from "./notify-fixture.ts";

const p = place();
const MIN = 60_000;
const LINE =
  /^flume: a notification waits for alpha \(\d\d:\d\d:\d\d\)\. Read it: flume agent notifications read\n$/;

interface Waiting {
  child: ChildProcess;
  out: string;
  /** undefined while it waits. */
  code?: number | null;
  ended: Promise<void>;
}

/** Start the wait of an agent; with `open`, until the daemon holds it. */
async function wait(name = "alpha", session = "s1", open = true): Promise<Waiting> {
  const held = () => p.api("GET", `/api/agents/${name}/notifications`);
  const child = p.spawn(["agent", "notifications", "wait"], { as: name, session });
  const w: Waiting = { child, out: "", ended: Promise.resolve() };
  for (const s of [child.stdout, child.stderr])
    s?.on("data", (d) => {
      w.out += d;
    });
  w.ended = new Promise((done) =>
    child.on("close", (code) => {
      w.code = code ?? -1;
      done();
    }),
  );
  if (open) expect(await until(async () => (await held()).body.start_wait === false)).toBe(true);
  return w;
}
const assign = (title: string) => p.task(title, { assignee: "alpha" });
const read = () => p.flume(["agent", "notifications", "read"], { as: "alpha", session: "s1" });
/** Time for an ended answer to reach the command. */
const settle = () => new Promise((r) => setTimeout(r, 300));

describe("an idle agent is woken only when there is news", () => {
  it("s-1814 waking is not reading", async () => {
    p.agent("alpha");
    await p.start();
    const w = await wait();
    const id = await assign("One");
    p.clock.move(3000);
    await w.ended;
    expect([w.code, w.out]).toEqual([0, expect.stringMatching(LINE)]);
    expect(w.out).not.toContain(id);
    expect(p.kept("alpha").map((n) => n.read)).toEqual([""]);
  });

  it("s-3bdd a quiet night", async () => {
    p.agent("alpha");
    p.agent("beta");
    await p.start();
    const w = await wait();
    p.clock.move(5 * 60 * MIN);
    await p.task("Not its own", { assignee: "beta" });
    p.clock.move(5 * 60 * MIN);
    await settle();
    expect(w.code).toBeUndefined();
    await assign("One");
    p.clock.move(2900);
    await settle();
    expect(w.code).toBeUndefined();
    p.clock.move(100);
    await w.ended;
    expect(w.out).toMatch(LINE);
  });

  it("s-c90b several at once", async () => {
    p.agent("alpha");
    await p.start();
    const w = await wait();
    for (const t of ["One", "Two", "Three"]) {
      await assign(t);
      p.clock.move(1000);
    }
    await w.ended;
    expect(w.out).toMatch(LINE);
    const r = await read();
    for (const t of ["One", "Two", "Three"]) expect(r.out).toContain(`"${t}"`);
    const again = await wait();
    p.clock.move(20 * MIN);
    await settle();
    expect(again.code).toBeUndefined();
  });

  it("s-7b33 read before the wake", async () => {
    p.agent("alpha");
    await p.start();
    const w = await wait();
    await assign("One");
    p.clock.move(2000);
    await read();
    p.clock.move(20 * MIN);
    await settle();
    expect(w.code).toBeUndefined();
  });

  it("s-53d0 no second wake until it has read", async () => {
    p.agent("alpha");
    await p.start();
    const woken = async (w: Waiting) => {
      p.clock.move(3000);
      await settle();
      return w.code === 0;
    };
    const first = await wait();
    await assign("One");
    expect(await woken(first)).toBe(true);
    const second = await wait();
    expect(await woken(second)).toBe(false);
    p.clock.move(5 * MIN);
    await assign("Two");
    expect(await woken(second)).toBe(false);
    p.clock.move(6 * MIN);
    await assign("Three");
    expect(await woken(second)).toBe(true);
    const third = await wait();
    await read();
    await assign("Four");
    expect(await woken(third)).toBe(true);
  });

  it("s-32f5 what it was woken for is taken back", async () => {
    p.agent("alpha");
    await p.start();
    for (const assignedFirst of [false, true]) {
      const [before, after] = assignedFirst ? ["s3", "s4"] : ["s1", "s2"];
      const first = await wait();
      await p.context("alpha", 210_000, before);
      p.clock.move(3000);
      await first.ended;
      const second = await wait();
      if (assignedFirst) await assign("One");
      else await p.context("alpha", 1000, after);
      p.clock.move(MIN);
      await settle();
      expect(second.code).toBeUndefined();
      if (assignedFirst) await p.context("alpha", 1000, after);
      else await assign("One");
      p.clock.move(3000);
      await second.ended;
      expect(second.out).toMatch(LINE);
      await read();
    }
  });

  it("s-89a7 after a restart of the daemon", async () => {
    p.agent("alpha");
    await p.start();
    const first = await wait();
    await assign("One");
    p.clock.move(3000);
    await first.ended;
    const second = await wait();
    await p.stop();
    await p.start();
    await until(
      async () => !(await p.api("GET", "/api/agents/alpha/notifications")).body.start_wait,
    );
    p.clock.move(3000);
    await second.ended;
    expect(second.out).toMatch(LINE);
    const third = await wait();
    p.clock.move(20 * MIN);
    await settle();
    expect(third.code).toBeUndefined();
  });
});

describe("the waiter", () => {
  it("s-7b4d the daemon goes away and comes back", async () => {
    p.agent("alpha", p.running());
    const before = (await p.start()).url;
    const w = await wait();
    await p.stop();
    await settle();
    expect((await p.start()).url).not.toBe(before);
    await until(
      async () => !(await p.api("GET", "/api/agents/alpha/notifications")).body.start_wait,
    );
    p.clock.move(2 * MIN);
    await assign("One");
    p.clock.move(3000);
    await w.ended;
    expect([w.code, w.out]).toEqual([0, expect.stringMatching(LINE)]);
    expect(entryOf("alpha").waits_lost).toBeUndefined();
  });

  it("s-f80a the line of the wake does not arrive", async () => {
    p.agent("alpha");
    await p.start();
    const ask = async () => {
      const r = await fetch(`${p.url()}/api/agents/alpha/notifications/wait?id=a1&started=5`, {
        headers: { "x-flume-agent": "alpha" },
      });
      return r.text();
    };
    const held = () =>
      until(async () => !(await p.api("GET", "/api/agents/alpha/notifications")).body.start_wait);
    await assign("One");
    for (let i = 0; i < 2; i++) {
      const line = ask();
      expect(await held()).toBe(true);
      p.clock.move(3000);
      expect(await line).toMatch(LINE);
    }
  });

  it("s-9a3c a second wait", async () => {
    p.agent("alpha", p.running());
    await p.start();
    const first = await wait();
    const second = await wait("alpha", "s1", false);
    await second.ended;
    expect([second.code, second.out]).toEqual([0, expect.stringContaining("runs already")]);
    expect(first.code).toBeUndefined();
    const third = await wait("alpha", "s2", false);
    await first.ended;
    expect([first.code, first.out]).toEqual([0, expect.stringContaining("a newer session")]);
    expect(third.code).toBeUndefined();
    p.clock.move(2 * MIN);
    expect(entryOf("alpha").waits_lost).toBeUndefined();
  });

  it("s-a3f1 a wait that is stopped", async () => {
    const { launcher } = await fakeLauncher();
    p.agent("alpha", p.running());
    p.agent("beta", p.running(launcher));
    await p.start();
    const waits = [await wait("alpha"), await wait("beta")];
    killFake(launcher);
    for (const w of waits) w.child.kill("SIGKILL");
    for (const name of ["alpha", "beta"])
      await until(
        async () => (await p.api("GET", `/api/agents/${name}/notifications`)).body.start_wait,
      );
    p.clock.move(MIN);
    expect([entryOf("alpha").waits_lost, entryOf("beta").waits_lost]).toEqual(["1", undefined]);
    await wait("alpha");
    const lines = (await p.flume(["agent", "list"])).out.split("\n");
    expect(lines.find((l) => l.startsWith("alpha"))).toMatch(
      /its wait ended without a notification once, \d{4}-\d\d-\d\d \d\d:\d\d$/,
    );
    expect(lines.find((l) => l.startsWith("beta"))).toMatch(/ -$/);
    const json = JSON.parse((await p.flume(["agent", "show", "alpha", "--json"])).out);
    expect(json).toMatchObject({ waits_lost: 1, started_by: null });
    expect(json.wait_lost_at).toMatch(/Z$/);
  });

  it("s-5115 starting the wait again", async () => {
    p.agent("alpha");
    p.keep("alpha", [{}]);
    await p.start();
    const again = "Start the wait again in the background: flume agent notifications wait\n";
    expect((await read()).out.endsWith(again)).toBe(true);
    await wait();
    expect((await read()).out).not.toContain(again);
  });

  it("s-29e8 who cannot wait", async () => {
    await p.start();
    const human = await p.flume(["agent", "notifications", "wait"]);
    expect([human.code, human.err]).toEqual([1, expect.stringContaining("only an agent can")]);
    const outside = await p.flume(["agent", "notifications", "wait"], { as: "alpha", cwd: p.dir });
    expect([outside.code, outside.err]).toEqual([1, expect.stringContaining("no flume workspace")]);
  });

  it("s-fd0c a wait over HTTP", async () => {
    p.agent("alpha");
    await p.start();
    const ask = (q: string, as: string, method = "GET") =>
      fetch(`${p.url()}/api/agents/alpha/notifications/wait${q}`, {
        method,
        headers: { "x-flume-agent": as },
      });
    const good = "?id=a1&started=5";
    const codes = [
      (await ask(good, "beta")).status,
      (await ask("?started=5", "alpha")).status,
      (await ask(good, "alpha", "POST")).status,
    ];
    const open = await ask(good, "alpha");
    expect([...codes, open.status]).toEqual([403, 400, 405, 200]);
    p.clock.move(2 * MIN);
    const text = open.text();
    await settle();
    const before = Date.now();
    await p.stop();
    expect(Date.now() - before).toBeLessThan(2000);
    expect(await text).toBe("\n\n");
  });
});

describe("who does not know the answer yet", () => {
  const list = async () => (await p.api("GET", "/api/waiting")).body;
  const untold = async () =>
    (await list()).untold.map((u: any) => [u.agent, u.id, u.state, u.answer]);

  it("s-6291 stays listed until the agent has read", async () => {
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
    p.agent("alpha");
    p.agent("ended");
    p.agent("runs", p.running());
    p.agent("alpha", p.running());
    await p.start();
    const ask = async (id: string, actor: string) => {
      const body = { actor, assignee: "human", for: "decision", standalone: true, details: "Go?" };
      expect((await p.api("POST", `/api/tasks/${id}/ask`, body, actor)).status).toBe(200);
    };
    /** A task of `agent` whose request the human has answered. */
    const answered = async (agent: string, answer: string) => {
      const id = await p.task("One", { assignee: agent }, agent);
      await ask(id, agent);
      const r = await p.api("POST", `/api/tasks/${id}/return`, { answer, result: "words" });
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      p.clock.move(1000);
      return id;
    };
    const w = await wait();
    const one = await answered("ended", "approved");
    const two = await answered("runs", "comments");
    const three = await answered("alpha", "approved-with-comments");
    const taken = await answered("ended", "approved");
    await p.api("POST", `/api/tasks/${taken}/assign`, { assignee: "runs" });
    const A = ["ended", one, "not running", "approved"];
    const B = ["runs", two, "no way", "comments"];
    const C = ["alpha", three, "can be woken", "approved-with-comments"];
    expect(await untold()).toEqual([A, B]);
    const first = (await list()).untold[0];
    expect(first).toMatchObject({ title: "One", at: expect.stringMatching(/Z$/) });
    expect(first.folder).toMatch(new RegExp(`^/docs/ws/.*${one}/$`));
    await p.stop();
    await p.start();
    // Until its wait has connected again, there is no way to alpha.
    expect((await untold()).slice(0, 2)).toEqual([A, B]);
    expect(await until(async () => (await untold()).length === 2)).toBe(true);
    expect(await untold()).toEqual([A, B]);
    // The command connects again to the daemon that is there now, and is woken.
    await until(() => {
      p.clock.move(3000);
      return w.code !== undefined;
    });
    p.clock.move(20 * MIN);
    const versions = [(await list()).version];
    expect(await untold()).toEqual([A, B, C]);
    const gone = async (left: unknown[]) => {
      expect(await untold()).toEqual(left);
      versions.push((await list()).version);
    };
    await p.flume(["agent", "notifications", "read"], { as: "ended" });
    await gone([B, C]);
    await ask(two, "runs");
    await gone([C]);
    await p.api("POST", `/api/tasks/${three}/close`, {});
    await gone([]);
    expect(new Set(versions).size).toBe(4);
  });
});

describe("Claude Code's inbox", () => {
  const servers: Server[] = [];
  afterEach(() => {
    vi.restoreAllMocks();
    for (const s of servers.splice(0)) s.close();
  });

  const addressOf = (name: string) => join(p.dir, `${name} 1.sock`);
  /** An inbox as a session would open it, but of the test; what has arrived in it. */
  async function inbox(name = "alpha"): Promise<{ got: string }> {
    const box = { got: "" };
    const server = createServer((c) => {
      c.on("error", () => {});
      c.on("data", (d) => {
        box.got += d;
      });
    });
    servers.push(server);
    await new Promise<void>((done) => server.listen(addressOf(name), done));
    return box;
  }
  /** A flume command of alpha, in a session that has an inbox. */
  const inSession = (args = ["task", "list"], env: Record<string, string> = {}) =>
    p.flume(args, {
      as: "alpha",
      session: "s1",
      env: { CLAUDE_CODE_MESSAGING_SOCKET: addressOf("alpha"), CLAUDE_PID: "4242", ...env },
    });
  const on = () => p.config({ notify_through_inbox: "true" });
  const AGAIN = "Start the wait again";

  it("s-fe49 off by default", async () => {
    p.agent("alpha", { ...p.running(), claude_inbox: addressOf("alpha") });
    await p.start();
    const box = await inbox();
    for (const value of ["", "yes"]) {
      if (value) p.config({ notify_through_inbox: value });
      await assign("One");
      p.clock.move(3000);
      await settle();
      expect(box.got).toBe("");
      expect((await inSession(["agent", "notifications", "read"])).out).toContain(AGAIN);
    }
    expect(entryOf("alpha").claude_inbox).toBe(addressOf("alpha"));
  });

  it("s-fc2a switched on", async () => {
    on();
    p.agent("alpha", p.running());
    await p.start();
    const box = await inbox();
    await assign("One");
    p.clock.move(MIN);
    await settle();
    expect(box.got).toBe("");
    await inSession();
    expect(entryOf("alpha")).toMatchObject({
      claude_inbox: addressOf("alpha"),
      claude_pid: "4242",
    });
    p.clock.move(3000);
    expect(await until(() => box.got.endsWith("\n"))).toBe(true);
    const { type, message } = JSON.parse(box.got);
    expect([type, message.role, `${message.content}\n`]).toEqual([
      "user",
      "user",
      expect.stringMatching(LINE),
    ]);
    expect(p.kept("alpha").map((n) => n.read)).toEqual([""]);
    const r = await inSession(["agent", "notifications", "read"]);
    expect(r.out).toContain('"One"');
    expect(r.out).not.toContain(AGAIN);
    const shown = await p.flume(["agent", "show", "alpha", "--json"]);
    expect(shown.out).not.toMatch(/claude_inbox|claude_pid|sock/);
  });

  it("s-32f5 what it was woken for is taken back, through the inbox", async () => {
    on();
    p.agent("alpha", { ...p.running(), claude_inbox: addressOf("alpha") });
    await p.start();
    const box = await inbox();
    const lines = () => box.got.split("\n").length - 1;
    await p.context("alpha", 210_000, "s1");
    p.clock.move(3000);
    expect(await until(() => lines() === 1)).toBe(true);
    await p.context("alpha", 1000, "s2");
    p.clock.move(MIN);
    await assign("One");
    p.clock.move(3000);
    expect(await until(() => lines() === 2)).toBe(true);
  });

  it("s-5fca an open wait comes first", async () => {
    p.agent("alpha", { ...p.running(), claude_inbox: addressOf("alpha") });
    await p.start();
    const box = await inbox();
    // Switched on only now: with it start_wait is false before the wait is open.
    const w = await wait();
    on();
    await assign("One");
    p.clock.move(3000);
    await w.ended;
    expect(w.out).toMatch(LINE);
    await settle();
    expect(box.got).toBe("");
  });

  it("s-2dda an inbox that does not answer", async () => {
    on();
    p.agent("alpha", { ...p.running(), claude_inbox: addressOf("alpha") });
    await p.start();
    const said: string[] = [];
    vi.spyOn(process.stderr, "write").mockImplementation((s) => {
      said.push(String(s));
      return true;
    });
    for (const t of ["One", "Two"]) {
      await assign(t);
      p.clock.move(3000);
      await settle();
    }
    const about = said.filter((s) => s.includes("could not be woken through its inbox"));
    expect(about).toEqual([expect.stringContaining("alpha")]);
    expect(about[0]).not.toContain(p.dir);
    expect(p.kept("alpha").map((n) => n.read)).toEqual(["", ""]);
    p.config({});
    const w = await wait();
    on();
    p.clock.move(3000);
    await w.ended;
    expect(w.out).toMatch(LINE);
  });

  it("s-ba3c how it stands with an agent", async () => {
    vi.spyOn(process.stderr, "write").mockReturnValue(true);
    p.agent("alpha");
    await p.start();
    /** What the reply to an answer of the human says, for a task of `owner`. */
    const told = async (owner = "alpha", more: Record<string, unknown> = {}, who?: string) => {
      const id = await p.task("One", owner ? { assignee: owner } : {}, owner || undefined);
      const ask = { actor: "alpha", assignee: "human", for: "decision", standalone: true };
      const asked = { ...ask, actor: owner || "alpha", details: "Go?" };
      expect((await p.api("POST", `/api/tasks/${id}/ask`, asked)).status).toBe(200);
      const given = who ? { consent: "yes", actor: who } : { result: "yes" };
      const body = { answer: "approved", ...given, ...more };
      const r = await p.api("POST", `/api/tasks/${id}/return`, body, who);
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      return r.body.told;
    };
    const state = async () => (await told()).state;
    expect(await told()).toEqual({ agent: "alpha", state: "not running" });
    const { launcher } = await fakeLauncher();
    p.agent("alpha", p.running(launcher));
    expect(await state()).toBe("no way");
    const w = await wait();
    expect(await state()).toBe("can be woken");
    p.clock.move(3000);
    await w.ended;
    expect(await state()).toBe("can be woken");
    await read();
    expect(await state()).toBe("no way");
    await read();
    on();
    p.agent("alpha", { ...p.running(launcher), claude_inbox: addressOf("alpha") });
    expect(await state()).toBe("can be woken");
    p.clock.move(3000);
    await settle();
    // Nobody listens there.
    expect(await state()).toBe("no way");
    const box = await inbox();
    p.clock.move(3000);
    expect(await until(() => box.got.endsWith("\n"))).toBe(true);
    await read();
    expect(await state()).toBe("can be woken");

    expect(await told("")).toEqual({ agent: "", state: "nobody" });
    expect(await told("gone")).toEqual({ agent: "gone", state: "no agent" });
    expect(await told("alpha", {}, "alpha")).toEqual({ agent: "alpha", state: "itself" });
    p.agent("broken", p.running(launcher));
    mkdirSync(p.file("broken"), { recursive: true });
    expect(await told("broken")).toEqual({ agent: "broken", state: "not notified" });
    killFake(launcher);
    expect(await until(async () => (await state()) === "not running")).toBe(true);
  });

  it("s-8acd another workspace's agent, and one that does not run", async () => {
    on();
    p.agent("other", { ...p.running(), folder: p.other });
    p.agent("alpha", { claude_inbox: addressOf("alpha") });
    await p.start();
    const boxes = [await inbox("other"), await inbox("alpha")];
    const r = await fetch(`${p.url()}/api/tasks`, {
      headers: {
        "x-flume-agent": "other",
        "x-flume-inbox": encodeURIComponent(addressOf("other")),
        "x-flume-claude-pid": "4242",
      },
    });
    expect(r.status).toBe(200);
    await p.api("POST", "/api/tasks", { title: "One", area: "misc", assignee: "other" });
    await assign("Two");
    p.clock.move(3000);
    await settle();
    expect(boxes.map((b) => b.got)).toEqual(["", ""]);
    expect(entryOf("other").claude_inbox).toBeUndefined();
    expect(entryOf("other").claude_pid).toBeUndefined();
  });

  it("s-68cb an address that is not one", async () => {
    p.agent("alpha");
    await p.start();
    for (const [box, pid] of [
      ["a.sock", "0"],
      ["%2Ftmp%2Fa%0Ab.sock", "1.5"],
      ["%2Ftmp%2", "-3"],
      ["", "12x"],
    ] as const) {
      const r = await fetch(`${p.url()}/api/tasks`, {
        headers: { "x-flume-agent": "alpha", "x-flume-inbox": box, "x-flume-claude-pid": pid },
      });
      expect(r.status).toBe(200);
    }
    expect(entryOf("alpha").last_seen).toBeDefined();
    expect(entryOf("alpha").claude_inbox).toBeUndefined();
    expect(entryOf("alpha").claude_pid).toBeUndefined();
  });

  it("s-770d3 the message token is left alone", async () => {
    const token = "tok-3f9a-secret";
    const env = { CLAUDE_CODE_MESSAGING_TOKEN: token };
    on();
    p.agent("alpha", p.running());
    await p.start();
    const box = await inbox();
    await inSession(["agent", "notifications", "list"], env);
    await assign("One");
    p.clock.move(3000);
    expect(await until(() => box.got.endsWith("\n"))).toBe(true);
    expect(box.got).not.toContain(token);
    for (const top of [join(p.dir, "home"), join(p.ws, ".flume")])
      for (const f of readdirSync(top, { recursive: true, withFileTypes: true }))
        if (f.isFile())
          expect(readFileSync(join(f.parentPath, f.name), "utf8")).not.toContain(token);
    // What the command sends, seen by a server in the daemon's place.
    let sent = "";
    const server = createHttpServer((req, res) => {
      sent += `${req.url} ${JSON.stringify(req.headers)}`;
      req.on("data", (d) => {
        sent += d;
      });
      req.on("end", () => res.end("{}"));
    });
    servers.push(server);
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await inSession(["task", "list"], { ...env, FLUME_URL: url });
    expect(sent).toContain("x-flume-inbox");
    expect(sent).not.toContain(token);
  });
});
