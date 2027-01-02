// What flume keeps for an agent, and how it is read and seen (4e5c).
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { isUnread, readNotifications, unreadOf } from "../src/core/notifications.ts";
import { createNotify } from "../src/daemon/notify.ts";
import { entryOf, place } from "./notify-fixture.ts";

const p = place();
const DAY = 86_400_000;
const ago = (days: number) => new Date(p.clock.now() - days * DAY).toISOString();
const note = {
  kind: "comment",
  task: "ab12",
  by: "human",
  text: "human commented on ab12",
} as const;

describe("notifications are kept", () => {
  it("s-0e22 the daemon restarts", async () => {
    p.agent("alpha");
    await p.start();
    await p.task("One", { assignee: "alpha" });
    await p.stop();
    await p.start();
    const r = await p.flume(["agent", "notifications", "read"], { as: "alpha" });
    expect([r.code, r.out]).toEqual([0, expect.stringContaining('"One"')]);
  });

  it("s-91c9 one about a session that is over", async () => {
    p.agent("alpha", { last_launch: "2026-01-02T00:00:00.000Z" });
    p.keep("alpha", [
      { text: "your context", launch: "2026-01-02T00:00:00.000Z" },
      { text: "a task" },
    ]);
    await p.start();
    const list = async () => (await p.flume(["agent", "notifications", "list"])).out;
    expect(await list()).toContain("your context");
    p.agent("alpha", { last_launch: "2026-01-03T00:00:00.000Z" });
    expect(await list()).not.toContain("your context");
    expect(await list()).toContain("a task");
  });

  it("s-2468 old ones that were read", () => {
    p.agent("alpha");
    p.keep("alpha", [
      { at: ago(9), read: ago(8), text: "old" },
      { at: ago(9), read: ago(6), text: "newer" },
      { at: ago(8), text: "unread" },
    ]);
    const n = createNotify(p.ws, p.clock);
    n.notify("alpha", note);
    n.close();
    expect(p.kept("alpha").map((k) => [k.id, k.text])).toEqual([
      [2, "newer"],
      [3, "unread"],
      [4, note.text],
    ]);
    expect(readdirSync(join(p.ws, ".flume", "notifications"))).toEqual(["alpha.yaml"]);
  });

  it("s-c6a4 a file that cannot be written", async () => {
    p.agent("alpha");
    writeFileSync(join(p.ws, ".flume", "notifications"), "a file, not a folder");
    await p.start();
    const id = await p.task("One");
    const said = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    const r = await p.flume(["task", "assign", id, "alpha"]);
    const lines = said.mock.calls.map(([x]) => String(x)).join("");
    said.mockRestore();
    expect(r.code).toBe(0);
    expect((await p.api("GET", `/api/tasks/${id}`)).body.assignee).toBe("alpha");
    expect(lines).toContain("alpha was not notified");
  });

  it("s-58a3 an id is given only once", async () => {
    p.agent("alpha");
    await p.start();
    const at = "/api/agents/alpha/notifications";
    const id = await p.task("One", { assignee: "alpha" });
    await p.context("alpha", 210_000, "s1");
    const got = (await p.api("GET", at)).body.notifications;
    const notice = got.find((n: { kind: string }) => n.kind === "context");
    await p.api("POST", `${at}/read`, { ids: [got[0].id] }, "alpha");
    await p.context("alpha", 1000, "s2");
    expect((await p.api("GET", at)).body.notifications).toHaveLength(1);
    await p.stop();
    await p.start();
    expect((await p.flume(["task", "comment", id, "--text", "Look"])).code).toBe(0);
    const marked = await p.api("POST", `${at}/read`, { ids: [notice.id] }, "alpha");
    expect(marked.body.read).toEqual([]);
    const now = (await p.api("GET", at)).body.notifications.at(-1);
    expect([now.kind, now.read, now.id > notice.id]).toEqual(["comment", "", true]);
    const { out } = await p.flume(["agent", "notifications", "list", "--unread"]);
    expect(out).toContain("commented");
    expect(out).not.toContain("Your context");
  });

  it("s-eb91 a file that cannot be read for a moment", async () => {
    p.agent("alpha");
    await p.start();
    const id = await p.task("One");
    const assigned = async () => {
      const said = vi.spyOn(process.stderr, "write").mockReturnValue(true);
      const r = await p.flume(["task", "assign", id, "alpha"]);
      const lines = said.mock.calls.map(([x]) => String(x)).join("");
      said.mockRestore();
      expect(r.code).toBe(0);
      expect(lines).toContain("alpha was not notified");
      expect(lines).toContain(p.file("alpha"));
      await p.flume(["task", "assign", id, "human"]);
    };
    p.keep("alpha", [{ text: "the first" }]);
    chmodSync(p.file("alpha"), 0);
    await assigned();
    chmodSync(p.file("alpha"), 0o600);
    expect(p.kept("alpha").map((n) => n.text)).toEqual(["the first"]);
    for (const text of ["a: 1\n", '- id: 1\n  text: "the fi']) {
      writeFileSync(p.file("alpha"), text);
      await assigned();
      expect(readFileSync(p.file("alpha"), "utf8")).toBe(text);
    }
  });

  it("s-733d remove and prune delete them", async () => {
    for (const name of ["alpha", "beta"]) {
      p.agent(name);
      p.keep(name, [{ read: ago(1) }]);
    }
    await p.start();
    await p.flume(["agent", "remove", "alpha"]);
    expect([existsSync(p.file("alpha")), existsSync(p.file("beta"))]).toEqual([false, true]);
    await p.flume(["agent", "prune"]);
    expect(existsSync(p.file("beta"))).toBe(false);
  });
});

describe("reading and looking", () => {
  it("s-d948 read by getting the text", async () => {
    p.agent("alpha");
    p.keep("alpha", [{ text: "look at ab12" }]);
    await p.start();
    const read = () => p.flume(["agent", "notifications", "read"], { as: "alpha" });
    const first = await read();
    expect([first.code, first.out]).toEqual([0, expect.stringContaining("look at ab12")]);
    expect(p.kept("alpha")[0]?.read).toMatch(/^\d{4}-.*Z$/);
    expect((await p.flume(["agent", "notifications", "list"])).out).toMatch(/ read \d{4}-.*ab12/);
    const second = await read();
    expect([second.code, second.out]).toEqual([
      0,
      expect.stringContaining("No notification waits"),
    ]);
    expect(second.out).not.toContain("look at ab12");
  });

  it("s-b8c9 a read that breaks off", async () => {
    p.agent("alpha");
    p.keep("alpha", [{ text: "x".repeat(100) }]);
    await p.start();
    const c = p.spawn(["agent", "notifications", "read"], { as: "alpha" });
    c.stdout?.destroy();
    await new Promise((r) => c.on("close", r));
    expect(p.kept("alpha")[0]?.read).toBe("");
  });

  it("s-f64e only an agent reads", async () => {
    p.agent("alpha");
    p.keep("alpha", [{}]);
    await p.start();
    const r = await p.flume(["agent", "notifications", "read"]);
    expect([r.code, r.err]).toEqual([1, expect.stringContaining("only an agent can read")]);
    const unnamed = await p.flume(["agent", "notifications", "read"], { env: { CLAUDECODE: "1" } });
    expect(unnamed.code).toBe(1);
    expect(p.kept("alpha")[0]?.read).toBe("");
  });

  it("s-a15f looking is not reading", async () => {
    p.agent("alpha");
    p.agent("beta");
    p.keep("alpha", [{ text: "look at ab12" }]);
    await p.start();
    const human = await p.flume(["agent", "notifications", "list"]);
    const other = await p.flume(["agent", "notifications", "list", "--name", "alpha"], {
      as: "beta",
    });
    for (const r of [human, other]) expect(r.out).toMatch(/alpha .* unread +look at ab12/);
    expect(p.kept("alpha")[0]?.read).toBe("");
  });

  it("s-2b2c who has read what", async () => {
    p.agent("alpha");
    p.agent("beta");
    const at = "2027-01-01T10:00:00Z";
    p.keep("alpha", [
      { at, read: "2027-01-01T10:05:00Z", task: "ab12", text: "first" },
      { at, text: "second" },
    ]);
    p.keep("beta", [{ at, task: "cd34", text: "third" }]);
    await p.start();
    const list = async (...more: string[]) =>
      (await p.flume(["agent", "notifications", "list", ...more], { env: { TZ: "UTC" } })).out;
    const all = await list();
    expect(all).toMatch(/alpha +2027-01-01 10:00:00 +ab12 +read 2027-01-01 10:05:00 +first/);
    expect(all).toMatch(/alpha +2027-01-01 10:00:00 +- +unread +second/);
    expect(all).toContain("third");
    expect(await list("--name", "alpha")).not.toContain("third");
    const unread = await list("--unread");
    expect(unread).not.toContain("first");
    expect(unread).toContain("second");
    const json = JSON.parse(await list("--json"));
    expect(json[0]).toMatchObject({ agent: "alpha", id: 1, at, read: "2027-01-01T10:05:00Z" });
    expect(json).toHaveLength(3);
    const nobody = await p.flume(["agent", "notifications", "list", "--name", "nobody"]);
    expect([nobody.code, nobody.err]).toEqual([1, expect.stringContaining("no agent 'nobody'")]);
  });

  it("s-04bd notifications over HTTP", async () => {
    p.agent("alpha");
    p.agent("beta");
    p.agent("far", { folder: p.other });
    p.keep("alpha", [{}]);
    await p.start();
    const at = (n: string) => `/api/agents/${n}/notifications`;
    const codes: number[] = [];
    const call = async (method: string, path: string, body?: unknown, as?: string) => {
      const r = await p.api(method, path, body, as);
      codes.push(r.status);
      return r.body;
    };
    const got = await call("GET", at("alpha"));
    expect(got).toMatchObject({ name: "alpha", notifications: [{ id: 1, read: "" }] });
    await call("POST", `${at("alpha")}/read`, { ids: [1] }, "beta");
    await call("POST", `${at("alpha")}/read`, { ids: "x" }, "alpha");
    expect(p.kept("alpha")[0]?.read).toBe("");
    expect(await call("POST", `${at("alpha")}/read`, { ids: [1, 7] }, "alpha")).toMatchObject({
      read: [1],
    });
    expect(p.kept("alpha")[0]?.read).not.toBe("");
    for (const n of ["nobody", "Bad", "far"]) await call("GET", at(n));
    await call("DELETE", at("alpha"));
    expect(codes).toEqual([200, 403, 400, 200, 404, 400, 409, 405]);
  });
});

describe("the file", () => {
  it("counts as empty when it is missing or broken", () => {
    p.agent("alpha");
    expect(readNotifications(p.ws, "alpha")).toEqual([]);
    mkdirSync(join(p.ws, ".flume", "notifications"));
    for (const text of ["", "{", "a: 1", "- 1\n- null\n- id: x\n  text: y\n"]) {
      writeFileSync(p.file("alpha"), text);
      expect(readNotifications(p.ws, "alpha")).toEqual([]);
    }
  });

  it("tells an unread one by its launch", () => {
    p.agent("alpha", { last_launch: "b" });
    const e = entryOf("alpha");
    const n = { id: 1, at: "", kind: "context", by: "flume", text: "t", read: "" } as const;
    expect(isUnread(n, e)).toBe(true);
    expect(isUnread({ ...n, launch: "b" }, e)).toBe(true);
    expect(isUnread({ ...n, launch: "a" }, e)).toBe(false);
    expect(isUnread({ ...n, read: "x" }, e)).toBe(false);
    expect(isUnread({ ...n, dropped: "x" }, e)).toBe(false);
    p.keep("alpha", [{ launch: "a" }, {}]);
    expect(unreadOf(p.ws, e).map((u) => u.id)).toEqual([2]);
  });

  it("gets nothing for the human, for whoever caused it, and for agents of elsewhere", () => {
    p.agent("alpha");
    p.agent("far", { folder: p.other });
    const n = createNotify(p.ws, p.clock);
    for (const name of ["human", "", "nobody", "far", "../x"]) n.notify(name, note);
    n.notify("alpha", { ...note, by: "alpha" });
    expect(existsSync(join(p.ws, ".flume", "notifications"))).toBe(false);
    // Its own session is flume's to speak of, whoever asked for it; a new one replaces the unread.
    n.notify("alpha", { kind: "handover", by: "alpha", text: "one" });
    n.notify("alpha", { kind: "handover", by: "flume", text: "two" });
    expect(p.kept("alpha").map((k) => [k.text, k.launch])).toEqual([
      ["two", entryOf("alpha").last_launch],
    ]);
    n.drop("alpha", "handover");
    expect(unreadOf(p.ws, entryOf("alpha"))).toEqual([]);
    n.close();
    n.notify("alpha", note);
    expect(unreadOf(p.ws, entryOf("alpha"))).toEqual([]);
  });

  it("runs on a clock that a test moves", () => {
    const calls: string[] = [];
    p.clock.every(1000, () => calls.push("every"));
    const cancel = p.clock.after(1500, () => calls.push("never"));
    p.clock.after(2500, () => calls.push("after"));
    cancel();
    p.clock.move(3000);
    expect(calls).toEqual(["every", "every", "after", "every"]);
  });
});

describe("what stays unread", () => {
  const came = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const LATE = "notifications unread for more than";

  it("s-1227 one that stays unread", async () => {
    p.agent("alpha", p.running());
    p.agent("beta");
    p.agent("gamma");
    p.keep("alpha", [{ at: came(16) }]);
    p.keep("beta", [{ at: came(16) }]);
    p.keep("gamma", [{ at: came(14) }]);
    await p.start();
    const [human, list, json, agent] = await Promise.all([
      p.flume(["task", "list"]),
      p.flume(["agent", "list"]),
      p.flume(["agent", "list", "--json"]),
      p.flume(["task", "list"], { as: "alpha" }),
    ]);
    for (const r of [human, list]) {
      expect(r.code).toBe(0);
      expect(r.err).toBe(
        `flume: ${LATE} 15 minutes: alpha (1), beta (1). See: flume agent notifications list --unread\n`,
      );
    }
    const row = (name: string) => list.out.split("\n").find((l) => l.startsWith(name));
    for (const name of ["alpha", "beta"])
      expect(row(name)).toMatch(/ 1 notification unread since \d{4}-\d\d-\d\d \d\d:\d\d$/);
    expect(row("gamma")).toMatch(/ -$/);
    const rows = JSON.parse(json.out) as Record<string, unknown>[];
    expect(rows.map((r) => [r.name, r.unread_notifications, r.oldest_unread])).toEqual(
      ["alpha", "beta", "gamma"].map((name) => [name, 1, p.kept(name)[0]?.at]),
    );
    expect(agent.err).not.toContain(LATE);
  });

  it("s-c879 the time can be set", async () => {
    p.agent("alpha");
    p.keep("alpha", [{ at: came(16) }]);
    await p.start();
    for (const [value, minutes] of [
      ["20", undefined],
      ["5", 5],
      ["soon", 15],
    ] as const) {
      p.config({ notification_overdue_minutes: value });
      const { err } = await p.flume(["task", "list"]);
      if (minutes === undefined) expect(err).not.toContain(LATE);
      else expect(err).toContain(`${LATE} ${minutes} minutes: alpha (1)`);
    }
  });

  it("s-15bd in the pane of flume serve", async () => {
    p.agent("alpha");
    p.agent("beta");
    p.keep("alpha", [{ at: came(20), text: "the first" }]);
    p.keep("beta", [{ text: "the second" }]);
    const said = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    const lines = () => said.mock.calls.map(([x]) => String(x)).splice(0);
    try {
      await p.start();
      p.clock.move(60_000);
      expect(lines()).toEqual([expect.stringMatching(/alpha has not read .*: the first\n$/)]);
      p.clock.move(15 * 60_000);
      expect(lines().slice(1)).toEqual([
        expect.stringMatching(/beta has not read .*: the second\n$/),
      ]);
      await p.stop();
      await p.start();
      p.clock.move(60_000);
      expect(lines().slice(2)).toEqual([
        expect.stringContaining(
          "2 notifications are unread for more than 15 minutes: alpha, beta.",
        ),
      ]);
    } finally {
      said.mockRestore();
    }
  });
});
