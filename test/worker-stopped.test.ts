// Whoever started an agent hears when it did not start, has ended or has stopped (4e5c).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Entry, writeEntry } from "../src/core/agents.ts";
import { dropAllWork, restartAgent } from "../src/daemon/sessions.ts";
import {
  claudeScreen,
  claudeState,
  fakeLauncher,
  fakeProcess,
  gone,
  killFake,
} from "./fake-process.ts";
import { installTmux, noteIn, setIn, typedIn } from "./fake-tmux.ts";
import { entryOf, place, until } from "./notify-fixture.ts";

const p = place();
const MINUTE = 60_000;
const savedPath = process.env.PATH;
const st = (file: string, text?: string) => setIn(join(p.dir, "st"), file, text);
const typed = () => typedIn(join(p.dir, "st"));
/** A time on the test's clock. */
const ago = (minutes: number) => new Date(p.clock.now() - minutes * MINUTE).toISOString();
/** What lead was told: the kind and the task of each, oldest first. */
const told = () => p.kept("lead").map((n) => [n.kind, n.task]);
const texts = () => p.kept("lead").map((n) => n.text);

beforeEach(() => {
  for (const d of ["bin", "st"]) mkdirSync(join(p.dir, d));
  installTmux(join(p.dir, "bin"), join(p.dir, "st"));
  process.env.PATH = `${join(p.dir, "bin")}:${savedPath}`;
  process.env.FLUME_SESSION_POLL_MS = "20";
  st("panes", "");
  p.agent("lead");
  const dir = join(p.ws, "flume", "workspace", "workflows", "line");
  mkdirSync(join(dir, "instructions"), { recursive: true });
  writeFileSync(join(dir, "workflow.md"), "---\nname: line\ndescription: x\n---\n\n# line\n");
  writeFileSync(join(dir, "workflow.yaml"), "steps:\n  draft:\n  ship: { needs: [draft] }\n");
  for (const s of ["draft", "ship"])
    writeFileSync(join(dir, "instructions", `${s}.md`), `# ${s}\n\nDo it.\n`);
});
afterEach(async () => {
  vi.useRealTimers();
  await dropAllWork();
  process.env.PATH = savedPath;
  delete process.env.FLUME_SESSION_POLL_MS;
});

/** An agent that lead started 6 minutes ago and that was launched 5 minutes ago, with a task at a step. */
async function worker(name: string, over: Partial<Entry> = {}): Promise<string> {
  p.agent(name, { started_by: "lead", started_at: ago(6), last_launch: ago(5), ...over });
  return p.task(`Work of ${name}`, { workflow: "line", assignee: name });
}
/** The same with a session that goes on: a launcher and its Claude Code. */
async function runningWorker(name: string, over: Partial<Entry> = {}) {
  const fake = await fakeLauncher({ note: noteIn(join(p.dir, "st"), name) });
  const id = await worker(name, {
    ...p.running(fake.launcher),
    claude_pid: String(fake.claude),
    ...over,
  });
  return { id, ...fake };
}
const state = (claude: number, status: string, since?: number) =>
  claudeState(join(p.dir, "claude"), claude, status, Date.now(), since);
const step = async (id: string, what: "complete" | "back", as: string, to?: string) => {
  const args = ["task", "step", what, id, ...(to ? [to] : []), "--comment", "x"];
  const r = await p.flume(args, { as });
  expect(r.code, r.err).toBe(0);
};
const patch = (name: string, more: Partial<Entry>) => writeEntry({ ...entryOf(name), ...more });
const command = (what: string, name: string, as?: string, body: unknown = {}) =>
  p.api("POST", `/api/agents/${name}/${what}`, body, as);

describe("an agent that did not start or has ended", () => {
  it("s-5f9c a worker that stopped", async () => {
    await p.start();
    const none = await worker("none");
    const completed = await worker("completed");
    await step(completed, "complete", "completed");
    const back = await worker("back");
    await step(back, "complete", "lead");
    await step(back, "back", "back", "draft");
    const earlier = await worker("earlier");
    await step(earlier, "complete", "earlier");
    patch("earlier", { last_launch: ago(-1) });
    const before = told().length;
    p.clock.move(5 * MINUTE);
    const now = told().slice(before);
    expect(now).toHaveLength(2);
    expect(now).toEqual(
      expect.arrayContaining([
        ["ended", none],
        ["ended", earlier],
      ]),
    );
    const text = texts().find((t) => t.includes(none));
    expect(text).toBe(
      `none, which has ${none} "Work of none", has ended, and its step draft is not ended. See: flume task show ${none}`,
    );
  });

  it("s-6864 a worker that did not start", async () => {
    await p.start();
    const id = await worker("alpha", { started_at: ago(0), last_launch: ago(60) });
    await worker("beta", { started_at: ago(0), last_launch: ago(60), done: "true" });
    p.clock.move(MINUTE - 1);
    expect(told()).toEqual([]);
    p.clock.move(MINUTE);
    expect(told()).toEqual([["not-started", id]]);
    expect(texts()[0]).toBe(
      `alpha, which has ${id} "Work of alpha", did not start. See: flume agent list`,
    );
  });

  it("s-e85f told once", async () => {
    await p.start();
    const id = await worker("alpha");
    p.clock.move(5 * MINUTE);
    expect(told()).toEqual([["ended", id]]);
    await p.stop();
    await p.start();
    p.clock.move(5 * MINUTE);
    expect(told()).toHaveLength(1);
    patch("alpha", { last_launch: ago(0) });
    p.clock.move(5 * MINUTE);
    expect(told()).toEqual([
      ["ended", id],
      ["ended", id],
    ]);
  });

  /** A running worker in pane %1, which shows an empty input line. */
  const inPane = async (name: string) => {
    const w = await runningWorker(name, { pane: "%1" });
    state(w.claude, "idle", p.clock.now());
    st("panes", `%1 ${await fakeProcess()} ${name}\n`);
    st("screen", claudeScreen("empty"));
    st("keys");
    return w;
  };
  /** It is told to end, and its session ends. */
  const exits = async (name: string, launcher: number) => {
    expect(await until(() => typed().includes(`SIGTERM ${name}`))).toBe(true);
    st("screen", "user@host $ \n");
    killFake(launcher);
    await gone(launcher);
  };

  it("s-05ae ended by the one who started it", async () => {
    p.config({ agents: "managed" });
    await p.start();
    for (const what of ["stop", "done"]) {
      const { launcher } = await inPane(what);
      expect((await command(what, what, "lead")).status).toBe(200);
      await exits(what, launcher);
      const over = () => entryOf(what).end_seen === entryOf(what).last_launch;
      expect(await until(over), what).toBe(true);
    }
    await worker("itself");
    expect((await command("done", "itself", "lead")).status).toBe(200);
    const { id, launcher } = await inPane("human");
    expect((await command("stop", "human")).status).toBe(200);
    await exits("human", launcher);
    await new Promise((r) => setTimeout(r, 200));
    p.clock.move(5 * MINUTE);
    expect(told()).toEqual([["ended", id]]);
  });

  it("s-f7c8 who has started it", async () => {
    p.config({ agents: "managed" });
    await p.start();
    p.agent("alpha", { pane: "%1" });
    st("panes", `%1 ${await fakeProcess()} alpha\n`);
    st("screen", "user@host $ \n");
    st("refuse", "");
    expect((await command("start", "alpha", "lead")).status).toBe(500);
    expect(entryOf("alpha").started_by).toBeUndefined();
    expect(entryOf("alpha").started_at).toBeUndefined();
    st("refuse");

    const before = Date.now();
    expect((await command("start", "alpha", "lead")).status).toBe(200);
    const { started_by, started_at = "" } = entryOf("alpha");
    expect(started_by).toBe("lead");
    expect(Date.parse(started_at)).toBeGreaterThanOrEqual(before);
    await dropAllWork();

    // The automatic restart of an agent that runs, with a fresh note so that it asks for none.
    const fake = await fakeLauncher({ note: noteIn(join(p.dir, "st"), "alpha") });
    patch("alpha", p.running(fake.launcher));
    state(fake.claude, "idle", p.clock.now());
    st("screen", claudeScreen("empty"));
    const r = await p.flume(["agent", "handover", "write"], { as: "alpha", input: "a note\n" });
    expect(r.code, r.err).toBe(0);
    st("keys");
    expect(restartAgent("alpha", p.ws, p.ws, { auto: true }).scheduled).toBe(true);
    await exits("alpha", fake.launcher);
    expect(await until(() => typed().some((k) => k.includes("flume agent --name alpha")))).toBe(
      true,
    );
    expect(entryOf("alpha")).toMatchObject({ started_by, started_at });
    await dropAllWork();

    expect((await command("start", "alpha")).status).toBe(200);
    expect(entryOf("alpha").started_by).toBeUndefined();
    expect(entryOf("alpha").started_at).toBeUndefined();
  });

  it.each(["other", "lead", "flume"])("s-9ed5 a restart by %s that failed", async (who) => {
    p.config({ agents: "managed" });
    await p.start();
    p.agent("other");
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const { id, launcher } = await inPane("alpha");
    st("refuse", "");
    if (who === "flume") {
      // With a fresh note it asks for none.
      const r = await p.flume(["agent", "handover", "write"], { as: "alpha", input: "a note\n" });
      expect(r.code, r.err).toBe(0);
      restartAgent("alpha", p.ws, p.ws, { auto: true });
    } else expect((await command("restart", "alpha", who, { no_handover: true })).status).toBe(200);
    await exits("alpha", launcher);
    expect(await until(() => told().length > 0)).toBe(true);
    await new Promise((r) => setTimeout(r, 100));
    p.clock.move(5 * MINUTE);
    vi.restoreAllMocks();
    expect(told()).toEqual([["not-started", id]]);
    expect(texts()[0]).toContain("was not restarted and does not run: tmux could not type");
    expect(p.kept("other").map((n) => n.kind)).toEqual(who === "other" ? ["not-started"] : []);
    expect(p.kept("alpha").filter((n) => n.kind === "not-started")).toEqual([]);
  });
});

describe("an agent that stopped with its step unfinished", () => {
  it("s-a365 a worker that is idle with its step unfinished", async () => {
    await p.start();
    const { id, claude } = await runningWorker("alpha");
    const first = p.clock.now();
    state(claude, "idle", first);
    p.clock.move(9 * MINUTE);
    expect(told()).toEqual([]);
    p.clock.move(2 * MINUTE);
    expect(told()).toEqual([["idle", id]]);
    const at = new Date(first).toTimeString().slice(0, 5);
    expect(texts()[0]).toBe(
      `alpha, which has ${id} "Work of alpha", has been idle since ${at}: its turn is over, and its step draft is not ended. See: flume task show ${id}`,
    );
    p.clock.move(49 * MINUTE);
    expect(told()).toHaveLength(1);
    state(claude, "busy", p.clock.now());
    p.clock.move(20 * MINUTE);
    expect(told()).toHaveLength(1);
    state(claude, "idle", p.clock.now());
    p.clock.move(11 * MINUTE);
    expect(told()).toEqual([
      ["idle", id],
      ["idle", id],
    ]);
  });

  it("s-08e6 a command still runs in the background", async () => {
    await p.start();
    const { id, claude } = await runningWorker("alpha");
    state(claude, "shell", p.clock.now());
    p.clock.move(29 * MINUTE);
    expect(told()).toEqual([]);
    p.clock.move(2 * MINUTE);
    expect(told()).toEqual([["idle", id]]);
  });

  it("s-5d67 the task waits for somebody else", async () => {
    await p.start();
    p.agent("helper");
    const human = await runningWorker("alpha");
    const other = await runningWorker("beta");
    const ended = await runningWorker("gamma");
    for (const [w, as, to] of [
      [human, "alpha", "human"],
      [other, "beta", "helper"],
    ] as const) {
      const args = ["task", "ask", w.id, to, "--for", "help", "--standalone", "please"];
      const r = await p.flume(args, { as });
      expect(r.code, r.err).toBe(0);
    }
    await step(ended.id, "complete", "gamma");
    for (const w of [human, other, ended]) state(w.claude, "idle", p.clock.now());
    p.clock.move(120 * MINUTE);
    expect(told()).toEqual([]);
    // The daemon writes the history by the computer's time.
    vi.useFakeTimers({ toFake: ["Date"], now: p.clock.now() });
    const r = await p.api("POST", `/api/tasks/${human.id}/return`, {
      result: "here",
      answer: "approved",
    });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    vi.useRealTimers();
    p.clock.move(MINUTE);
    expect(told()).toEqual([]);
    p.clock.move(19 * MINUTE);
    expect(told()).toEqual([["idle", human.id]]);
  });

  it("s-d4e0 no usable session file", async () => {
    await p.start();
    await runningWorker("without");
    const { claude } = await runningWorker("untimed");
    state(claude, "idle");
    const old = await runningWorker("old");
    const hourAgo = Date.now() - 60 * MINUTE;
    claudeState(join(p.dir, "claude"), old.claude, "idle", hourAgo, hourAgo);
    const broken = await runningWorker("broken");
    writeFileSync(join(p.dir, "claude", "sessions", `${broken.claude}.json`), "{");
    p.clock.move(120 * MINUTE);
    expect(told()).toEqual([]);
  });
});
