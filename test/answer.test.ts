// The human's answer to a request (ze2a): taken whole or not at all, and given in the web UI.
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NotPutBack, orPutBack } from "../src/daemon/put-back.ts";
import { askAt } from "./documents-fixture.ts";
import { place } from "./notify-fixture.ts";

const p = place();
const git = (...args: string[]) => execFileSync("git", args, { cwd: p.ws, encoding: "utf8" });
/** Make the test's own folder a git repository, with one commit. */
const inGit = () => {
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  writeFileSync(join(p.ws, ".gitignore"), ".flume/\n");
  git("add", "-A");
  git("commit", "-qm", "fixture");
};
const post = async (path: string, body: unknown, as?: string) => {
  const r = await p.api("POST", path, body, as);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body;
};
/** A task of scout with a design, lent to the human. */
const request = async (more: object = { document: "design" }, what = "decision") => {
  const id = await p.task("One", { assignee: "scout" });
  await p.api("PUT", `/api/tasks/${id}/parts/design`, { text: "# Design\n\n## Risks\n\nSome.\n" });
  const ask = { actor: "scout", assignee: "human", for: what, details: "Go?", ...more };
  return post(`/api/tasks/${id}/ask`, ask, "scout");
};

describe("an answer is taken whole or not at all", () => {
  // Root may read everything.
  const root = process.getuid?.() === 0;

  it("s-7f12 an answer that cannot be recorded leaves nothing", async () => {
    inGit();
    p.agent("scout");
    await p.start();
    const { id, path } = await request();
    const file = (name: string) => join(p.ws, path, name);
    writeFileSync(file("design.md"), "# Design\n\nAn open edit.\n");
    writeFileSync(
      file("comments.md"),
      `${readFileSync(file("comments.md"), "utf8")}\nAn open edit.\n`,
    );
    const names = ["task.yaml", "comments.md", "history.jsonl"];
    const state = () => [
      ...names.map((n) => readFileSync(file(n), "utf8")),
      git("ls-files", "--stage"),
      git("rev-parse", "HEAD"),
    ];
    const before = state();
    const told = p.kept("scout");
    const args = ["task", "return", id, "--answer", "approved", "--consent", "yes"];
    const refused = async (why: RegExp) => {
      const r = await p.flume(args, { as: "scout" });
      expect(r.code, r.err).toBe(1);
      expect(r.err).toContain("the answer was not recorded, nothing was changed: ");
      expect(r.err).toMatch(why);
      expect(state()).toEqual(before);
      expect((await p.api("GET", `/api/tasks/${id}`)).body.asked_for).toBe("decision");
      expect(p.kept("scout")).toEqual(told);
    };
    if (!root) {
      chmodSync(file("design.md"), 0o000);
      await refused(/design\.md.*Permission denied/);
      chmodSync(file("design.md"), 0o644);
    }
    const lock = join(p.ws, ".git", "index.lock");
    writeFileSync(lock, "");
    await refused(/index\.lock/);
    unlinkSync(lock);
    const hook = join(p.ws, ".git", "hooks", "pre-commit");
    mkdirSync(join(hook, ".."), { recursive: true });
    writeFileSync(hook, "#!/bin/sh\necho 'the hook says no' >&2\nexit 1\n", { mode: 0o755 });
    await refused(/the hook says no/);
    unlinkSync(hook);
    const r = await p.flume(args, { as: "scout" });
    expect(r.code, r.err).toBe(0);
    expect(git("rev-list", "--count", `${before.at(-1)?.trim()}..HEAD`).trim()).toBe("1");
    expect(readFileSync(file("comments.md"), "utf8")).toContain("An open edit.\n\n## ");
  });

  it("puts back a file that was not there, and names one that it cannot put back", () => {
    mkdirSync(join(p.ws, "a"));
    writeFileSync(join(p.ws, "a/old"), "old\n");
    const fail = (more = () => {}) =>
      orPutBack(p.ws, ["a/old", "a/new"], () => {
        writeFileSync(join(p.ws, "a/old"), "changed\n");
        writeFileSync(join(p.ws, "a/new"), "new\n");
        more();
        throw new Error("no");
      });
    expect(() => fail()).toThrow(/^no$/);
    expect(readFileSync(join(p.ws, "a/old"), "utf8")).toBe("old\n");
    expect(existsSync(join(p.ws, "a/new"))).toBe(false);
    // A folder of that name cannot be written, whoever runs the test.
    const block = () => {
      rmSync(join(p.ws, "a/old"));
      mkdirSync(join(p.ws, "a/old"));
    };
    let thrown: unknown;
    try {
      fail(block);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(NotPutBack);
    expect([(thrown as NotPutBack).files, (thrown as Error).cause]).toEqual([
      ["a/old"],
      new Error("no"),
    ]);
    expect(orPutBack(p.ws, ["a/new"], () => 5)).toBe(5);
  });

  it("puts back git's index in a merge conflict", () => {
    inGit();
    mkdirSync(join(p.ws, "c"), { recursive: true });
    const write = (name: string, text: string) => writeFileSync(join(p.ws, "c", name), text);
    const commit = (text: string) => {
      write("both", text);
      git("add", "c");
      git("commit", "-qm", text.trim());
    };
    write("other", "other\n");
    commit("base\n");
    git("checkout", "-qb", "side");
    commit("side\n");
    git("checkout", "-q", "main");
    commit("main\n");
    expect(() => execFileSync("git", ["merge", "side"], { cwd: p.ws, stdio: "pipe" })).toThrow();
    const stages = () => git("ls-files", "--stage");
    const before = stages();
    expect(before.match(/ [123]\tc\/both/g)).toHaveLength(3);
    const change = () => {
      write("other", "changed\n");
      write("new", "new\n");
      git("add", "c");
      expect(stages()).toMatch(/ 0\tc\/both/);
      throw new Error("no");
    };
    expect(() => orPutBack(p.ws, ["c/other", "c/new"], change)).toThrow(/^no$/);
    expect(stages()).toBe(before);
    git("fsck");
  });
});

describe("an answer from the page", () => {
  /** The request on the task as the page has it; undefined when none waits. */
  const waits = async (id: string) =>
    (await p.api("GET", "/api/waiting")).body.requests.find((r: any) => r.id === id);
  /** What the page sends for `r`, from its own address. */
  const send = async (
    r: any,
    answer: string,
    comments = "",
    { body = {} as object, headers = {} as Record<string, string> } = {},
  ) => {
    const sent = {
      answer,
      comments,
      key: r.key,
      sha256: r.sha256,
      since: r.request.since,
      ...body,
    };
    const own = { origin: p.url(), "content-type": "application/json" };
    const a = await askAt(p.url(), `/api/waiting/${r.id}/answer`, {
      method: "POST",
      headers: { ...own, ...headers },
      body: JSON.stringify(sent),
    });
    return { status: a.status, body: a.json };
  };
  const files = (path: string) =>
    ["task.yaml", "comments.md", "history.jsonl"].map((f) =>
      readFileSync(join(p.ws, path, f), "utf8"),
    );
  const lastComment = (path: string) => {
    const last = (files(path)[1] as string).split(/^## /m).at(-1) as string;
    return last.slice(last.indexOf("\n")).trim();
  };
  const history = (path: string) =>
    (files(path)[2] as string)
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
  const design = (path: string, text: string) => writeFileSync(join(p.ws, path, "design.md"), text);
  const ABOUT = { document: "design", headings: ["Risks"] };
  const WAS = 'It was lent to the human for decision, about design: "Risks".';
  const BY = "Returned to scout, by the human in the web UI.";

  it("s-1050 approve", async () => {
    inGit();
    p.agent("scout");
    await p.start();
    const { id, path } = await request(ABOUT);
    const head = git("rev-parse", "HEAD").trim();
    const a = await send(await waits(id), "approved");
    expect(a).toEqual({
      status: 200,
      body: { answer: "approved", told: { agent: "scout", state: "not running" } },
    });
    expect(lastComment(path)).toBe(`Approved. ${BY} ${WAS}`);
    const returns = history(path).filter((h) => h.action === "return");
    expect(returns).toEqual([
      {
        time: expect.any(String),
        ...{ by: "human", action: "return", field: "assignee", from: "human", to: "scout" },
        ...{ answer: "approved", via: "ui", ...ABOUT },
      },
    ]);
    expect(git("rev-list", "--count", `${head}..HEAD`).trim()).toBe("1");
    expect(git("status", "--porcelain")).toBe("");
    expect((await p.api("GET", `/api/tasks/${id}`)).body.assignee).toBe("scout");
    expect(await waits(id)).toBeUndefined();
    expect((await p.api("GET", "/api/changes?waiting=1")).body.waiting).toBe(0);
    expect((await p.flume(["task", "requests"])).out).toBe("No request waits on the human.\n");
  });

  it("s-ee25 approve with comments", async () => {
    inGit();
    await p.start();
    const { id, path } = await request(ABOUT);
    design(path, "# Design\n\n## Risks\n\nAnother.\n");
    const a = await send(await waits(id), "approved-with-comments", "Mind the gap.\n\nAnd this.\n");
    expect(a.status).toBe(200);
    expect(lastComment(path)).toBe(
      `Approved with comments. ${BY} ${WAS} The document had changed since it was asked; the human was shown the new text.\n\nMind the gap.\n\nAnd this.`,
    );
  });

  it("s-e8b1 comments only, and asked again", async () => {
    inGit();
    await p.start();
    const { id, path } = await request(ABOUT);
    const first = await waits(id);
    expect((await send(first, "comments", "Not yet.")).status).toBe(200);
    expect(lastComment(path)).toBe(`Not approved, comments only. ${BY} ${WAS}\n\nNot yet.`);
    expect(await waits(id)).toBeUndefined();
    const again = { actor: "scout", assignee: "human", for: "decision", details: "Now?", ...ABOUT };
    await post(`/api/tasks/${id}/ask`, again, "scout");
    const second = await waits(id);
    expect(second.request.question).toBe("Now?");
    expect(second.key).not.toBe(first.key);
  });

  it("s-a201 the text changed", async () => {
    inGit();
    await p.start();
    const { id, path } = await request(ABOUT);
    const shown = await waits(id);
    design(path, "# Design\n\n## Risks\n\nAnother.\n");
    const before = files(path);
    const a = await send(shown, "approved");
    expect(a).toEqual({ status: 409, body: { error: "the text changed", reason: "changed" } });
    expect(files(path)).toEqual(before);
    const now = await waits(id);
    expect([now.key, now.sha256 === shown.sha256]).toEqual([shown.key, false]);
    expect((await send(now, "approved")).status).toBe(200);
  });

  it("s-10c3 answered already, and taken back", async () => {
    inGit();
    await p.start();
    const [one, two, three] = [await request(), await request(), await request()];
    const shown = [await waits(one.id), await waits(two.id), await waits(three.id)];
    const record = (id: string, answer: string) =>
      post(`/api/tasks/${id}/return`, { actor: "scout", consent: "so", answer }, "scout");
    await record(one.id, "approved-with-comments");
    await post(`/api/tasks/${two.id}/assign`, { assignee: "scout", actor: "scout", force: true });
    await record(three.id, "comments");
    const again = { actor: "scout", assignee: "human", for: "decision", details: "Now?" };
    await post(`/api/tasks/${three.id}/ask`, { ...again, standalone: true }, "scout");
    const before = [one, two, three].map((t) => files(t.path));
    const replies = [];
    for (const r of shown) replies.push(await send(r, "approved"));
    expect(replies.map((a) => [a.status, a.body.reason])).toEqual(Array(3).fill([409, "gone"]));
    const of = (answer: string) => ({ by: "scout", at: expect.any(String), answer, via: "" });
    expect(replies.map((a) => a.body.answered)).toEqual([
      of("approved-with-comments"),
      null,
      of("comments"),
    ]);
    expect([one, two, three].map((t) => files(t.path))).toEqual(before);
    // With no time the last return counts.
    const old = await send(shown[0], "approved", "", { body: { since: "" } });
    expect(old.body.answered).toEqual(of("approved-with-comments"));
    // The human's own, as after a reply that was lost.
    await send(await waits(three.id), "approved");
    const own = await send({ ...shown[2], key: "x" }, "approved", "", { body: { since: "" } });
    expect(own.body.answered).toMatchObject({ by: "human", answer: "approved", via: "ui" });
  });

  it("s-4327 an answer that does not fit", async () => {
    inGit();
    await p.start();
    const decision = await request(ABOUT);
    const input = await request({ standalone: true }, "input");
    const gone = await request(ABOUT);
    rmSync(join(p.ws, gone.path, "design.md"));
    const all = [decision, input, gone];
    const before = all.map((t) => files(t.path));
    const [d, i, g] = [await waits(decision.id), await waits(input.id), await waits(gone.id)];
    const cases: [any, string, string, object?][] = [
      [d, "approved-with-comments", ""],
      [d, "approved-with-comments", " \n"],
      [d, "comments", ""],
      [d, "approved", "but"],
      [d, "", "words"],
      [d, "yes", "words"],
      [i, "approved", ""],
      [i, "comments", "words"],
      [i, "", ""],
      [g, "approved", ""],
      [g, "approved-with-comments", "words"],
      [d, "approved", "", { key: 1 }],
      [d, "approved", "", { sha256: undefined }],
    ];
    for (const [r, answer, comments, body] of cases) {
      const a = await send(r, answer, comments, { body });
      expect([a.status, typeof a.body.error], `${answer} ${comments}`).toEqual([400, "string"]);
    }
    const raw = {
      method: "POST",
      headers: { origin: p.url(), "content-type": "application/json" },
    };
    for (const body of ["", "null", "[1]", "{"])
      expect((await askAt(p.url(), `/api/waiting/${d.id}/answer`, { ...raw, body })).status).toBe(
        400,
      );
    expect(all.map((t) => files(t.path))).toEqual(before);
    expect((await send(g, "comments", "Where is it?")).status).toBe(200);
    expect(lastComment(gone.path)).toContain("The document had changed since it was asked.\n\n");
    expect((await send(i, "", "Blue.")).status).toBe(200);
    expect(lastComment(input.path)).toBe(
      "Returned to scout, by the human in the web UI. It was lent to the human for input.\n\nBlue.",
    );
  });

  it("s-15fa a question that only looks", async () => {
    inGit();
    await p.start();
    const [one, two] = [await request(ABOUT), await request({ standalone: true }, "input")];
    const before = [one, two].map((t) => files(t.path));
    for (const comments of ["", " \n\t"]) {
      expect((await send(await waits(one.id), "comments", comments)).status).toBe(400);
      expect((await send(await waits(two.id), "", comments)).status).toBe(400);
    }
    expect([one, two].map((t) => files(t.path))).toEqual(before);
    for (const t of [one, two]) expect(await waits(t.id)).toBeDefined();
  });

  it("s-468a an answer that cannot be recorded", async () => {
    inGit();
    p.agent("scout");
    await p.start();
    const { id, path } = await request(ABOUT);
    const shown = await waits(id);
    const before = files(path);
    const told = p.kept("scout");
    const hook = join(p.ws, ".git", "hooks", "pre-commit");
    mkdirSync(join(hook, ".."), { recursive: true });
    writeFileSync(hook, '#!/bin/sh\necho "no: $PWD/x" >&2\nexit 1\n', { mode: 0o755 });
    const a = await send(shown, "comments", "words");
    expect(a.status).toBe(500);
    expect(a.body.error).toBe("the answer was not recorded, nothing was changed: no: x");
    expect(files(path)).toEqual(before);
    expect((await waits(id)).key).toBe(shown.key);
    expect(p.kept("scout")).toEqual(told);
    unlinkSync(hook);
    expect((await send(shown, "comments", "words")).status).toBe(200);
    expect(p.kept("scout")).toHaveLength(told.length + 1);
  });

  it("s-4874 another web site, on this computer", async () => {
    inGit();
    await p.start();
    const { id, path } = await request(ABOUT);
    const shown = await waits(id);
    const before = files(path);
    const port = Number(new URL(p.url()).port);
    const cases: [Record<string, string>, number][] = [
      [{ origin: "https://evil.example" }, 403],
      [{ origin: `http://127.0.0.1:${port + 1}` }, 403],
      [{ origin: `http://localhost:${port}` }, 403],
      [{ origin: "null" }, 403],
      [{ origin: "" }, 403],
      [{ "content-type": "application/x-www-form-urlencoded" }, 415],
      [{ "content-type": "text/plain" }, 415],
      [{ "content-type": "application/jsonx" }, 415],
    ];
    for (const [headers, status] of cases)
      expect([headers, (await send(shown, "approved", "", { headers })).status]).toEqual([
        headers,
        status,
      ]);
    const bare = { method: "POST", headers: { "content-type": "application/json" }, body: "{}" };
    expect((await askAt(p.url(), `/api/waiting/${id}/answer`, bare)).status).toBe(403);
    expect(files(path)).toEqual(before);
    // An agent's name counts for nothing here.
    const headers = { "x-flume-agent": "scout" };
    expect((await send(shown, "approved", "", { headers })).status).toBe(200);
    expect(history(path).at(-2).by).toBe("human");
  });
});
