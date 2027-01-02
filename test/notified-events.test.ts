// What happens to a task tells the agents that have it (4e5c), and the next command says so.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { taskEvents } from "../src/daemon/task-events.ts";
import { place } from "./notify-fixture.ts";

const p = place();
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
    await ok(undefined, "task", "return", one, "SECRET ANSWER");
    await ok("alpha", "task", "ask", one, "beta", "--for", "help", "SECRET QUESTION");
    await ok("beta", "task", "return", one, "SECRET ANSWER");
    const two = await p.task("Two");
    await ok(undefined, "task", "assign", two, "alpha");
    expect(kinds("alpha")).toEqual([
      ["returned", one, "human"],
      ["returned", one, "beta"],
      ["assigned", two, "human"],
    ]);
    expect(kinds("beta")).toEqual([["asked", one, "alpha"]]);
    const texts = [...p.kept("alpha"), ...p.kept("beta")].map((n) => n.text);
    expect(texts[0]).toContain(`${one} "One": human returned it to you`);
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
    await ok("beta", "task", "return", ids[0] as string, "--consent", "the words");
    await ok("alpha", "task", "return", ids[1] as string, "--consent", "the words");
    expect(kinds("alpha")).toEqual([["returned", ids[0], "beta"]]);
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
