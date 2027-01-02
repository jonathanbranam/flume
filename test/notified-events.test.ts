// What happens to a task tells the agents that have it (4e5c), and the next command says so.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { taskEvents } from "../src/daemon/task-events.ts";
import { place, until } from "./notify-fixture.ts";

const p = place();
const YES = ["--answer", "approved"];
const kinds = (name: string) => p.kept(name).map((n) => [n.kind, n.task, n.by]);
const post = async (path: string, body: unknown, as?: string) => {
  const r = await p.api("POST", path, body, as);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body;
};
/** The commands of an agent, which must succeed. */
const ok = async (as: string | undefined, ...args: string[]) => {
  const r = await p.flume(args, { as });
  expect(r.code, r.err).toBe(0);
  return r;
};

describe("what happens to a task is told", () => {
  it("s-158c a task that comes back reaches its owner", async () => {
    for (const a of ["alpha", "beta"]) p.agent(a);
    await p.start();
    const one = await p.task("One");
    await ok("alpha", "task", "claim", one);
    await ok(
      "alpha",
      "task",
      "ask",
      one,
      "human",
      "--for",
      "decision",
      "--standalone",
      "SECRET QUESTION",
    );
    await ok(undefined, "task", "return", one, "--answer", "comments", "SECRET ANSWER");
    await ok("alpha", "task", "ask", one, "beta", "--for", "help", "SECRET QUESTION");
    await ok("beta", "task", "return", one, "SECRET ANSWER");
    const two = await p.task("Two");
    await ok(undefined, "task", "assign", two, "alpha");
    expect(kinds("alpha")).toEqual([
      ["answered", one, "human"],
      ["returned", one, "beta"],
      ["assigned", two, "human"],
    ]);
    expect(kinds("beta")).toEqual([["asked", one, "alpha"]]);
    const texts = [...p.kept("alpha"), ...p.kept("beta")].map((n) => n.text);
    expect(texts[0]).toContain(
      `${one} "One": human answered: not approved, comments only. See: flume task show ${one} comments`,
    );
    expect(texts.join("\n")).not.toContain("SECRET");
  });

  it("s-85ee returned with the human's words", async () => {
    for (const a of ["alpha", "beta"]) p.agent(a);
    await p.start();
    const ids = [await p.task("One"), await p.task("Two")];
    for (const id of ids) {
      await ok("alpha", "task", "claim", id);
      await ok(
        "alpha",
        "task",
        "ask",
        id,
        "human",
        "--for",
        "decision",
        "--standalone",
        "what now?",
      );
    }
    await ok("beta", "task", "return", ids[0] as string, ...YES, "--consent", "the words");
    await ok("alpha", "task", "return", ids[1] as string, ...YES, "--consent", "the words");
    expect(kinds("alpha")).toEqual([["answered", ids[0], "beta"]]);
  });

  it("s-cbe1 the agent is told which answer it was", async () => {
    for (const a of ["alpha", "beta"]) p.agent(a);
    await p.start();
    const answers: [string, object, string | undefined, string][] = [
      ["decision", { answer: "approved" }, undefined, "human answered: approved"],
      [
        "decision",
        { answer: "approved-with-comments" },
        undefined,
        "human answered: approved with comments",
      ],
      [
        "decision",
        { answer: "comments" },
        undefined,
        "human answered: not approved, comments only",
      ],
      ["input", {}, undefined, "human answered"],
      ["decision", { answer: "approved" }, "beta", "beta recorded the human's answer: approved"],
    ];
    for (const [what, given, who, text] of answers) {
      const before = p.kept("alpha").length;
      const id = await p.task("One", { assignee: "alpha" }, "alpha");
      const ask = {
        actor: "alpha",
        assignee: "human",
        for: what,
        standalone: true,
        details: "Go?",
      };
      await post(`/api/tasks/${id}/ask`, ask, "alpha");
      const words = {
        [who ? "consent" : "result"]: "SECRET",
        ...given,
        ...(who && { actor: who }),
      };
      await post(`/api/tasks/${id}/return`, words, who);
      const kept = p.kept("alpha").slice(before);
      expect(kept.map((n) => [n.kind, n.text])).toEqual([
        ["answered", `${id} "One": ${text}. See: flume task show ${id} comments`],
      ]);
    }
  });

  it("s-2656 a comment by someone else", async () => {
    for (const a of ["alpha", "beta"]) p.agent(a);
    await p.start();
    const id = await p.task("One");
    await ok("alpha", "task", "claim", id);
    await ok("alpha", "task", "ask", id, "beta", "--for", "help", "please");
    const before = p.kept("beta").length;
    await ok(undefined, "task", "comment", id, "--text", "a word");
    await ok("alpha", "task", "comment", id, "--text", "another");
    expect(kinds("alpha")).toEqual([["comment", id, "human"]]);
    expect(kinds("beta").slice(before)).toEqual([
      ["comment", id, "human"],
      ["comment", id, "alpha"],
    ]);
  });

  it("s-11ee a step that is ended", async () => {
    for (const a of ["alpha", "beta"]) p.agent(a);
    const dir = join(p.ws, "flume", "workspace", "workflows", "line");
    mkdirSync(join(dir, "instructions"), { recursive: true });
    writeFileSync(join(dir, "workflow.md"), "---\nname: line\ndescription: x\n---\n\n# line\n");
    writeFileSync(join(dir, "workflow.yaml"), "steps:\n  draft:\n  ship: { needs: [draft] }\n");
    for (const s of ["draft", "ship"])
      writeFileSync(join(dir, "instructions", `${s}.md`), `# ${s}\n\nDo it.\n`);
    await p.start();
    const id = await p.task("One", { workflow: "line" });
    await ok("alpha", "task", "claim", id);
    await ok("alpha", "task", "step", "complete", id, "--comment", "done");
    await ok("beta", "task", "step", "back", id, "draft", "--comment", "not yet");
    expect(kinds("alpha")).toEqual([["comment", id, "beta"]]);
    expect(p.kept("alpha")[0]?.text).toMatch(
      /beta sent it back to the step draft.* It is no longer yours/,
    );
    expect(p.kept("beta")).toEqual([]);
  });

  it("s-d006 no longer blocked", async () => {
    p.agent("alpha");
    await p.start();
    const [a, b, c] = [await p.task("A"), await p.task("B"), await p.task("C")];
    const one = await p.task("One", { blocked_by: [a, b] });
    const two = await p.task("Two", { blocked_by: [c] });
    for (const id of [one, two]) await ok("alpha", "task", "claim", id);
    await post(`/api/tasks/${a}/close`, {});
    expect(p.kept("alpha")).toEqual([]);
    await post(`/api/tasks/${b}/close`, { unblock: true });
    expect(kinds("alpha")).toEqual([["unblocked", one, "human"]]);
    for (const t of [`${one} "One"`, `${b} "B" is resolved`])
      expect(p.kept("alpha")[0]?.text).toContain(t);
    expect((await p.api("PATCH", `/api/tasks/${two}`, { blocked_by: [] })).status).toBe(200);
    expect(p.kept("alpha")[1]?.text).toContain(`${c} "C" does not block it any more`);
  });

  it("s-13e0 one request, one notification", async () => {
    for (const a of ["alpha", "beta"]) p.agent(a);
    await p.start();
    const id = await p.task("One");
    await ok("alpha", "task", "claim", id);
    await ok("alpha", "task", "ask", id, "beta", "--for", "help", "please");
    await ok("beta", "task", "return", id, "here you are");
    expect(p.kept("alpha")).toHaveLength(1);
  });

  it("s-ed7c nobody to tell", async () => {
    p.agent("alpha");
    await p.start();
    for (const who of ["human", "agent-12345678"]) {
      const id = await p.task(who, { assignee: who });
      await post(`/api/tasks/${id}/comments`, { text: "x" });
    }
    const id = await p.task("Own");
    await ok("alpha", "task", "claim", id);
    await ok("alpha", "task", "comment", id, "--text", "x");
    expect(existsSync(join(p.ws, ".flume", "notifications"))).toBe(false);
  });
});

describe("how it stands with the owner", () => {
  it("s-bcc08 return says when the agent does not know yet", async () => {
    p.agent("alpha");
    p.agent("broken");
    await p.start();
    mkdirSync(p.file("broken"), { recursive: true });
    const answer = async (owner: string, ...more: string[]) => {
      const id = await p.task("One", { assignee: owner }, owner);
      const ask = { actor: owner, assignee: "human", for: "decision", standalone: true };
      await post(`/api/tasks/${id}/ask`, { ...ask, details: "Go?" }, owner);
      const r = await ok(undefined, "task", "return", id, ...YES, ...more);
      if (more.length === 0) expect(r.out).toBe("");
      return r;
    };
    expect((await answer("alpha")).err).toBe(
      "flume: alpha is not running. It gets the answer when it is started.\n",
    );
    expect((await answer("nobody-there")).err).toMatch(
      /^flume: there is no agent nobody-there, .*\n$/,
    );
    expect((await answer("broken")).err).toMatch(
      /flume: flume could not notify broken\. Tell it yourself: flume task show \w+ comments\n$/,
    );
    p.agent("alpha", p.running());
    expect((await answer("alpha")).err).toMatch(
      /^flume: alpha runs, but flume cannot wake it\..*: flume agent notifications read\n$/,
    );
    const json = await answer("alpha", "--json");
    expect([json.err, JSON.parse(json.out).told]).toEqual([
      "",
      { agent: "alpha", state: "no way" },
    ]);
    p.spawn(["agent", "notifications", "wait"], { as: "alpha", session: "s1" });
    const held = () => p.api("GET", "/api/agents/alpha/notifications");
    expect(await until(async () => (await held()).body.start_wait === false)).toBe(true);
    expect((await answer("alpha")).err).toBe("");
  });
});

describe("the next command says so", () => {
  it("s-e137 an agent that cannot be woken", async () => {
    p.agent("alpha");
    p.keep("alpha", [{}, {}]);
    const line = "flume: 2 notifications wait for you. Read them: flume agent notifications read\n";
    for (const [args, code] of [
      [["agent", "list"], 0],
      [["help"], 0],
      [["task", "show", "zzzz"], 1],
    ] as const) {
      const r = await p.flume([...args], { as: "alpha" });
      expect([r.code, r.err.endsWith(line)]).toEqual([code, true]);
      expect(r.out).not.toContain("notifications wait for you");
    }
    expect((await p.flume(["agent", "list"])).err).not.toContain("for you");
    await p.start();
    const read = await p.flume(["agent", "notifications", "read"], { as: "alpha" });
    expect(read.err).toBe("");
    expect((await p.flume(["agent", "list"], { as: "alpha" })).err).toBe("");
  });

  it("s-c318 an agent in another workspace's folder", async () => {
    p.agent("alpha");
    p.keep("alpha", [{}]);
    const r = await p.flume(["agent", "list"], { as: "alpha", cwd: p.other });
    expect(r.err).toContain("1 notification waits for you. Read it:");
  });
});

describe("the table of events", () => {
  const t = (assignee: string, owner = assignee) => ({ id: "ab12", title: "T", assignee, owner });

  it("gives each agent the first that fits, and nobody what they did themselves", () => {
    const told = (c: Parameters<typeof taskEvents>[0]) =>
      taskEvents(c).map((n) => [n.to, n.kind, n.text.includes("no longer yours")]);
    expect(told({ after: t("a"), by: "human" })).toEqual([["a", "assigned", false]]);
    expect(told({ before: t("a"), after: t("a"), by: "human" })).toEqual([]);
    expect(told({ before: t("a"), after: t("a"), by: "a", commented: "x" })).toEqual([]);
    expect(
      told({ before: t("a"), after: t("human", "b"), by: "c", commented: "x", unblockedBy: [] }),
    ).toEqual([
      ["b", "comment", false],
      ["a", "comment", true],
    ]);
    const gone = [{ id: "cd34", title: "B", resolved: true }];
    expect(
      told({ before: t("a", "b"), after: t("a", "b"), by: "b", commented: "x", unblockedBy: gone }),
    ).toEqual([["a", "comment", false]]);
    expect(told({ before: t("a", "b"), after: t("a", "b"), by: "c", unblockedBy: gone })).toEqual([
      ["a", "unblocked", false],
      ["b", "unblocked", false],
    ]);
  });

  it("keeps a title on one line, and short", () => {
    const [n] = taskEvents({ after: { ...t("a"), title: `a\nb ${"x".repeat(99)}` }, by: "human" });
    expect(n?.text).toMatch(/^ab12 "a b x+ \.\.\.": human assigned it to you\./);
  });
});
