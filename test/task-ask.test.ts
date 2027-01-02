import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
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
import { afterAll, describe, expect, it } from "vitest";
import { register } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

// fl-jde4: a task has an owner and an assignee; ask lends it and return gives it back.
// Each test has its own repository and daemon, and all share one temporary HOME.

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const home = realpathSync(mkdtempSync(join(tmpdir(), "flume-jde4-home-")));
const env = {
  ...process.env,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const dirs: string[] = [home];
const pids: number[] = [];
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

const flume = (cwd: string, args: string[], extra: NodeJS.ProcessEnv = {}) =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env: { ...env, ...extra } });
const as = (name: string): NodeJS.ProcessEnv => ({ AGENT_NAME: name });

async function project(): Promise<{ repo: string; url: string }> {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-jde4-")));
  dirs.push(d);
  const git = (...a: string[]) => execFileSync("git", a, { cwd: d, env });
  git("init", "-q", "-b", "main");
  writeFileSync(join(d, "README.md"), "x\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  spawnSync("node", [bin, "init"], { cwd: d, env });
  register(d, "web");
  const child = spawn("node", [bin, "serve"], { cwd: d, env });
  if (child.pid) pids.push(child.pid);
  const url = await serveAddress(child);
  return { repo: d, url };
}

const commits = (repo: string): number =>
  Number(execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: repo, env }).toString());
const show = (repo: string, id: string) =>
  JSON.parse(flume(repo, ["task", "show", id, "--json"]).stdout);
const files = (repo: string, id: string) => {
  const dir = join(repo, show(repo, id).path);
  const read = (f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : "");
  return { yaml: read("task.yaml"), comments: read("comments.md"), history: read("history.jsonl") };
};
const history = (repo: string, id: string) =>
  files(repo, id)
    .history.split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l));
/** Everything a refused command must leave alone: the tasks' files and the commit count. */
const snap = (repo: string, ids: string[]) =>
  JSON.stringify([commits(repo), ...ids.map((i) => files(repo, i))]);
/** A task held (owner and assignee) by `who`, made by the human. */
const owned = (repo: string, who: string, title = "Work") =>
  flume(repo, ["task", "new", "--area", "misc", title, "--assignee", who]).stdout.trim();
/** What an agent that asks the human has to say, in its shortest form. */
const STANDALONE = ["--standalone", "Go?"];
/** scout lends the task. */
const lend = (repo: string, id: string, to: string, what = "review") =>
  flume(
    repo,
    ["task", "ask", id, to, "--for", what, ...(to === "human" ? STANDALONE : [])],
    as("scout"),
  );
/** The author and the text of the last comment. */
const lastComment = (repo: string, id: string) => {
  const last = files(repo, id).comments.split(/^## /m).at(-1) as string;
  const end = last.indexOf("\n");
  return { by: last.slice(0, end).split(", ")[1], text: last.slice(end).trim() };
};
/** The first line flume writes when scout's task is returned with the human's words. */
const CONSENT =
  "Approved. Returned to scout, with the human's consent. It was lent to the human for decision.";
const YES = ["--answer", "approved"];
const unnamed: NodeJS.ProcessEnv = {
  AGENT_NAME: "",
  CLAUDECODE: "1",
  CLAUDE_CODE_SESSION_ID: "12345678-9abc",
};
const stop = (repo: string) => flume(repo, ["serve", "stop"]);

describe("owner, assignee, ask and return (fl-jde4)", () => {
  it("s-d99e assign and claim make the name owner and assignee", async () => {
    const { repo } = await project();
    const id = flume(repo, ["task", "new", "--area", "misc", "Import"]).stdout.trim();
    expect(flume(repo, ["task", "claim", id], as("scout")).status).toBe(0);
    let t = show(repo, id);
    expect([t.owner, t.assignee, t.agent, t.asked_for]).toEqual(["scout", "scout", "scout", ""]);
    expect(flume(repo, ["task", "assign", id, "human"]).status).toBe(0);
    t = show(repo, id);
    expect([t.owner, t.assignee, t.agent, t.asked_for]).toEqual(["human", "human", "scout", ""]);
    stop(repo);
  });

  it("s-a7b8 flume check reports a task in an older form, which has no owner", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    const yaml = join(repo, show(repo, id).path, "task.yaml");
    writeFileSync(
      yaml,
      readFileSync(yaml, "utf8")
        .split("\n")
        .filter((l) => !l.startsWith("owner:"))
        .join("\n"),
    );
    const r = flume(repo, ["check"]);
    expect(r.status).toBe(1);
    expect(r.stdout.trim().split("\n")).toHaveLength(1);
    expect(r.stdout).toContain("has an assignee but no owner");
    expect(show(repo, id).owner).toBe("");
    stop(repo);
  });

  it("s-479f an agent lends a task to another agent and gets it back, one commit each", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    let before = commits(repo);
    const a = flume(
      repo,
      ["task", "ask", id, "rook", "--for", "review", "the plan, please"],
      as("scout"),
    );
    expect(a.status).toBe(0);
    expect(a.stdout).toBe("");
    let t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["rook", "scout", "review"]);
    expect(t.comments).toContain("the plan, please");
    expect(commits(repo) - before).toBe(1);
    before = commits(repo);
    expect(flume(repo, ["task", "return", id, "two findings"], as("rook")).status).toBe(0);
    t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["scout", "scout", ""]);
    expect(t.comments).toContain("two findings");
    expect(commits(repo) - before).toBe(1);
    const h = history(repo, id);
    expect(h.map((x) => x.action)).toEqual([
      "create",
      "assign",
      "ask",
      "comment",
      "return",
      "comment",
    ]);
    expect(h[2]).toMatchObject({
      by: "scout",
      field: "assignee",
      from: "scout",
      to: "rook",
      asked_for: "review",
    });
    expect(h[4]).toMatchObject({ by: "rook", field: "assignee", from: "rook", to: "scout" });
    stop(repo);
  });

  it("s-353a an agent lends a task to the human and the human returns it", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    let before = commits(repo);
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    expect(commits(repo) - before).toBe(1);
    const t = show(repo, id);
    expect([t.assignee, t.owner]).toEqual(["human", "scout"]);
    expect(flume(repo, ["task", "list"]).stdout).toContain("human, for decision");
    before = commits(repo);
    expect(flume(repo, ["task", "return", id, ...YES, "go"]).status).toBe(0);
    expect(show(repo, id).assignee).toBe("scout");
    expect(commits(repo) - before).toBe(1);
    expect(history(repo, id).at(-2)).toMatchObject({ by: "human", action: "return" });
    expect(lastComment(repo, id).text).toBe(
      "Approved. Returned to scout. It was lent to the human for decision.\n\ngo",
    );
    stop(repo);
  });

  it("s-aabd a task with no owner is lent to the human and returned", async () => {
    const { repo } = await project();
    const id = flume(repo, ["task", "new", "--area", "misc", "Needs a go"]).stdout.trim();
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    let t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["human", "", "decision"]);
    expect(flume(repo, ["task", "return", id, ...YES, "go"]).status).toBe(0);
    t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["", "", ""]);
    expect(flume(repo, ["task", "claim", id], as("rook")).status).toBe(0);
    expect(show(repo, id).assignee).toBe("rook");
    stop(repo);
  });

  it("s-0b97 ask refusals change nothing", async () => {
    const { repo } = await project();
    const a = owned(repo, "scout", "Owned");
    const b = owned(repo, "scout", "Lent");
    const c = owned(repo, "rook", "Rooks");
    expect(lend(repo, b, "rook").status).toBe(0);
    const ids = [a, b, c];
    const before = snap(repo, ids);
    const cases: [string, string[], string][] = [
      ["rook", ["task", "ask", a, "human", "--for", "input"], "owned by scout"],
      ["scout", ["task", "ask", a, "scout", "--for", "input"], "flume task claim"],
      ["scout", ["task", "ask", b, "human", "--for", "review"], "flume task return"],
      ["rook", ["task", "ask", b, "human", "--for", "review"], "flume task return"],
      ["scout", ["task", "ask", a, "two words", "--for", "input"], "assignee"],
      ["scout", ["task", "ask", c, "rook", "--for", "input"], "owned by rook"],
      ["rook", ["task", "ask", c, "rook", "--for", "input"], "flume task claim"],
    ];
    for (const [who, args, says] of cases) {
      const r = flume(repo, args, as(who));
      expect(r.status, args.join(" ")).toBe(1);
      expect(r.stderr).toContain(says);
    }
    expect(snap(repo, ids)).toBe(before);
    stop(repo);
  });

  it("s-5c0c the human may lend a lent task again, keeping the owner", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "rook").status).toBe(0);
    expect(flume(repo, ["task", "ask", id, "human", "--for", "decision"]).status).toBe(0);
    const t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["human", "scout", "decision"]);
    stop(repo);
  });

  it("s-efc5 the asked-for text has limits", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    const before = snap(repo, [id]);
    for (const bad of ["x".repeat(41), "", "   ", "two\nlines"]) {
      const r = flume(repo, ["task", "ask", id, "human", "--for", bad, ...STANDALONE], as("scout"));
      expect(r.status, JSON.stringify(bad)).toBe(1);
      expect(r.stderr).toContain("flume:");
    }
    expect(snap(repo, [id])).toBe(before);
    const ok = flume(
      repo,
      ["task", "ask", id, "human", "--for", "x".repeat(40), ...STANDALONE],
      as("scout"),
    );
    expect(ok.status).toBe(0);
    expect(show(repo, id).asked_for).toBe("x".repeat(40));
    stop(repo);
  });

  it("s-32a8 return refusals change nothing", async () => {
    const { repo } = await project();
    const lent = owned(repo, "scout", "Lent");
    const plain = owned(repo, "scout", "Plain");
    expect(lend(repo, lent, "rook").status).toBe(0);
    const before = snap(repo, [lent, plain]);
    const cases: [string, string[], string][] = [
      ["scout", ["task", "return", lent, "mine"], "only rook"],
      ["rook", ["task", "return", lent, "  "], "result"],
      ["", ["task", "return", plain, "x"], "not lent"],
      ["scout", ["task", "return", plain, "x"], "not lent"],
    ];
    for (const [who, args, says] of cases) {
      const r = flume(repo, args, who ? as(who) : {});
      expect(r.status, args.join(" ")).toBe(1);
      expect(r.stderr).toContain(says);
    }
    expect(snap(repo, [lent, plain])).toBe(before);
    stop(repo);
  });

  it("s-5141 the owner returns a task with the human's words", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    const before = commits(repo);
    const r = flume(repo, ["task", "return", id, ...YES, "--consent", "yes, go"], as("scout"));
    expect([r.status, r.stdout, r.stderr]).toEqual([0, "", ""]);
    const t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["scout", "scout", ""]);
    expect(lastComment(repo, id)).toEqual({ by: "scout", text: `${CONSENT}\n\nyes, go` });
    // The question, and the one comment of the return.
    expect(files(repo, id).comments.match(/^## /gm)).toHaveLength(2);
    const h = history(repo, id).slice(-2);
    expect(h[0]).toMatchObject({ by: "scout", action: "return", from: "human", to: "scout" });
    expect(h[1]).toMatchObject({ by: "scout", action: "comment" });
    expect(commits(repo) - before).toBe(1);
    stop(repo);
  });

  it("s-d958 another agent, named or not, returns a task with the human's words", async () => {
    const { repo } = await project();
    const cases: [string, NodeJS.ProcessEnv][] = [
      ["rook", as("rook")],
      ["agent-12345678", unnamed],
    ];
    for (const [who, extra] of cases) {
      const id = owned(repo, "scout");
      expect(lend(repo, id, "human", "decision").status).toBe(0);
      expect(flume(repo, ["task", "return", id, ...YES, "--consent", "yes"], extra).status).toBe(0);
      const t = show(repo, id);
      expect([t.assignee, t.owner, t.agent, t.asked_for]).toEqual(["scout", "scout", "scout", ""]);
      expect(lastComment(repo, id)).toEqual({ by: who, text: `${CONSENT}\n\nyes` });
      expect(
        history(repo, id)
          .slice(-2)
          .map((x) => [x.by, x.action]),
      ).toEqual([
        [who, "return"],
        [who, "comment"],
      ]);
    }
    stop(repo);
  });

  it("s-bd73 a task with no owner is returned with the human's words", async () => {
    const { repo } = await project();
    const id = flume(repo, ["task", "new", "--area", "misc", "Needs a go"]).stdout.trim();
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    expect(flume(repo, ["task", "return", id, ...YES, "--consent", "go"], as("rook")).status).toBe(
      0,
    );
    const t = show(repo, id);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["", "", ""]);
    expect(lastComment(repo, id)).toEqual({
      by: "rook",
      text: "Approved. Returned, with the human's consent. It was lent to the human for decision.\n\ngo",
    });
    stop(repo);
  });

  it("s-6ad4 the human may use --consent, with a text", async () => {
    const { repo } = await project();
    const a = owned(repo, "scout", "One");
    const b = owned(repo, "scout", "Two");
    for (const id of [a, b]) expect(lend(repo, id, "human", "decision").status).toBe(0);
    expect(flume(repo, ["task", "return", a, ...YES, "--consent", "go"]).status).toBe(0);
    expect(show(repo, a).assignee).toBe("scout");
    expect(lastComment(repo, a).text).toBe(`${CONSENT}\n\ngo`);
    expect(history(repo, a).at(-2)).toMatchObject({ by: "human", action: "return" });
    const before = snap(repo, [a, b]);
    const r = flume(repo, ["task", "return", b, ...YES, "--consent", ""]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("must not be empty");
    expect(snap(repo, [a, b])).toBe(before);
    stop(repo);
  });

  it("s-dc0b an agent without the human's words is refused", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    const before = snap(repo, [id]);
    for (const who of ["scout", "rook"])
      for (const args of [["they said yes"], ["--consent", ""], ["--consent", "  \n"]]) {
        const r = flume(repo, ["task", "return", id, ...args], as(who));
        expect(r.status, `${who} ${args}`).toBe(1);
        expect(r.stderr).toContain("is lent to the human for decision");
        expect(r.stderr).toContain(`flume task return ${id} --answer ANSWER --consent "TEXT"`);
        expect(snap(repo, [id])).toBe(before);
      }
    stop(repo);
  });

  it("s-df77 --consent is only for a task lent to the human", async () => {
    const { repo } = await project();
    const lent = owned(repo, "scout", "Lent");
    const plain = owned(repo, "scout", "Plain");
    expect(lend(repo, lent, "rook").status).toBe(0);
    const before = snap(repo, [lent, plain]);
    for (const who of ["scout", "rook", ""]) {
      const extra = who ? as(who) : {};
      const r = flume(repo, ["task", "return", lent, "--consent", "yes"], extra);
      expect(r.status, who).toBe(1);
      expect(r.stderr).toContain("is lent to rook");
      expect(r.stderr).toContain("--consent is only for a task lent to the human");
      expect(r.stderr).toContain(who ? "only rook can return it" : "RESULT");
      const p = flume(repo, ["task", "return", plain, "--consent", "yes"], extra);
      expect(p.status, who).toBe(1);
      expect(p.stderr).toContain("is not lent");
      expect(snap(repo, [lent, plain])).toBe(before);
    }
    stop(repo);
  });

  it("s-1b4b claim, assign and ask on a task lent to the human name --consent", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    const before = snap(repo, [id]);
    const says = `flume task return ${id} --answer ANSWER --consent "TEXT"`;
    for (const args of [
      ["claim", id],
      ["assign", id],
      ["ask", id, "rook", "--for", "review"],
    ]) {
      const r = flume(repo, ["task", ...args], as("scout"));
      expect(r.status, args[0]).toBe(1);
      expect(r.stderr).toContain(says);
      if (args[0] !== "ask")
        expect(r.stderr.indexOf("--force")).toBeGreaterThan(r.stderr.indexOf(says));
      expect(snap(repo, [id])).toBe(before);
    }
    stop(repo);
  });

  it("s-d1d9 claim on a lent task needs force; the human does not", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "rook").status).toBe(0);
    const before = snap(repo, [id]);
    const r = flume(repo, ["task", "claim", id], as("rook"));
    expect(r.status).toBe(1);
    for (const w of ["scout", "rook", "flume task return"]) expect(r.stderr).toContain(w);
    expect(snap(repo, [id])).toBe(before);
    expect(flume(repo, ["task", "claim", id, "--force"], as("rook")).status).toBe(0);
    const t = show(repo, id);
    expect([t.owner, t.assignee, t.asked_for]).toEqual(["rook", "rook", ""]);
    const other = owned(repo, "scout", "Other");
    expect(lend(repo, other, "rook").status).toBe(0);
    expect(flume(repo, ["task", "assign", other, "human"]).status).toBe(0);
    expect(show(repo, other).asked_for).toBe("");
    stop(repo);
  });

  it("s-04d6 closing a lent task ends the loan", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    expect(flume(repo, ["task", "close", id]).status).toBe(0);
    const t = show(repo, id);
    expect([t.state, t.assignee, t.asked_for]).toEqual(["resolved", "scout", ""]);
    stop(repo);
  });

  it("s-010e list and show of a lent task, and the JSON fields", async () => {
    const { repo } = await project();
    const plain = owned(repo, "rook", "Rooks");
    expect(flume(repo, ["task", "list"]).stdout).not.toContain("OWNER");
    const lent = owned(repo, "scout", "Lent one");
    expect(lend(repo, lent, "human", "decision").status).toBe(0);
    const list = flume(repo, ["task", "list"]).stdout.split("\n");
    expect(list[0]).toMatch(/ID +KIND +AREA +PROJECT +STATE +OWNER +ASSIGNEE +TITLE/);
    expect(list.find((l) => l.includes(lent))).toMatch(/scout +human, for decision/);
    expect(list.find((l) => l.includes(plain))).toMatch(/rook +rook /);
    expect(flume(repo, ["task", "show", lent]).stdout).toContain(
      "waiting-on: human, for decision (owner: scout)",
    );
    const json = JSON.parse(flume(repo, ["task", "list", "--json"]).stdout);
    for (const t of json)
      expect(Object.keys(t)).toEqual(expect.arrayContaining(["owner", "asked_for"]));
    expect(json.find((t: { id: string }) => t.id === lent)).toMatchObject({
      owner: "scout",
      assignee: "human",
      asked_for: "decision",
    });
    stop(repo);
  });

  it("s-e58c ask help lists the words; ask without --for is a usage error", async () => {
    const { repo } = await project();
    const h = flume(repo, ["task", "ask", "--help"]).stdout.replace(/\s+/g, " ");
    for (const w of [
      "input",
      "decision",
      "review",
      "validation",
      "action",
      "40",
      "flume task return",
      "--consent",
      "--document",
      "--heading",
      "--standalone",
      "flume task requests",
      "One request is about one document",
      "return the task before you write anything into the document",
      "or a pick between options), decision (a go or no-go)",
      "--answer ANSWER",
      "Approved with comments. Take the comments into account and go on",
      "Not approved, comments only. Deal with the comments and ask again",
      "Never send an answer to the web UI's address",
    ])
      expect(h).toContain(w);
    expect(h.replace(/\s+/g, " ")).toContain("Ask the human once, on the task");
    for (const wrong of [
      [],
      ["--for", "decision", "--heading", "Risks", "Go?"],
      ["--for", "decision", "--document", "design", "--standalone", "Go?"],
    ])
      expect(flume(repo, ["task", "ask", "abcd", "human", ...wrong]).status).toBe(2);
    stop(repo);
  });

  it("s-7898 ask and return print the task as JSON", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    const a = flume(repo, ["task", "ask", id, "rook", "--for", "review", "--json"], as("scout"));
    const t = JSON.parse(a.stdout);
    expect([t.assignee, t.owner, t.asked_for]).toEqual(["rook", "scout", "review"]);
    const r = flume(repo, ["task", "return", id, "ok", "--json"], as("rook"));
    const u = JSON.parse(r.stdout);
    expect([u.assignee, u.asked_for]).toEqual(["scout", ""]);
    stop(repo);
  });

  it("s-e7f9 return takes a result or the human's words", async () => {
    const { repo } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    const before = snap(repo, [id]);
    for (const args of [[], ["yes", "--consent", "yes"]]) {
      const r = flume(repo, ["task", "return", id, ...args], as("scout"));
      expect(r.status, args.join(" ")).toBe(2);
      expect(snap(repo, [id])).toBe(before);
    }
    const help = flume(repo, ["task", "return", "--help"]).stdout.replace(/\s+/g, " ");
    for (const w of [
      "--consent",
      "the human's words",
      "need not know",
      "--answer",
      "approved-with-comments",
      "Not approved",
    ])
      expect(help).toContain(w);
    const r = flume(
      repo,
      ["task", "return", id, ...YES, "--consent", "yes", "--json"],
      as("scout"),
    );
    const t = JSON.parse(r.stdout);
    expect([t.assignee, t.asked_for]).toEqual(["scout", ""]);
    stop(repo);
  });

  it("s-7531 ask and return over the API", async () => {
    const { repo, url } = await project();
    const id = owned(repo, "scout");
    const before = commits(repo);
    const post = async (path: string, body: object) => {
      const r = await fetch(`${url}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      return r.status;
    };
    const p = `/api/tasks/${id}`;
    expect(await post(`${p}/ask`, { actor: "scout", assignee: "rook", for: "review" })).toBe(200);
    expect(await post(`${p}/ask`, { actor: "rook", assignee: "human", for: "review" })).toBe(400);
    expect(await post(`${p}/return`, { actor: "rook" })).toBe(400);
    expect(await post(`${p}/return`, { actor: "rook", result: "done" })).toBe(200);
    expect(await post("/api/tasks/zzzz/ask", { assignee: "rook", for: "review" })).toBe(404);
    const t = show(repo, id);
    expect([t.assignee, t.asked_for]).toEqual(["scout", ""]);
    expect(commits(repo) - before).toBe(2);
    stop(repo);
  });

  it("s-baa3 return with consent over the API", async () => {
    const { repo, url } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    const before = snap(repo, [id]);
    const count = commits(repo);
    const post = (body: object) =>
      fetch(`${url}/api/tasks/${id}/return`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ actor: "scout", ...body }),
      });
    for (const body of [
      {},
      { result: "yes", consent: "yes" },
      { consent: 1 },
      { result: "yes" },
      { consent: "yes" },
    ]) {
      expect((await post(body)).status, JSON.stringify(body)).toBe(400);
      expect(snap(repo, [id])).toBe(before);
    }
    const ok = await post({ consent: "yes", answer: "approved" });
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { assignee: string }).assignee).toBe("scout");
    expect(commits(repo) - count).toBe(1);
    stop(repo);
  });

  it("s-69a1 the human's own answer", async () => {
    const { repo } = await project();
    const ids = ["One", "Two", "Three"].map((t) => owned(repo, "scout", t));
    for (const id of ids) expect(lend(repo, id, "human", "decision").status).toBe(0);
    const [one, two, three] = ids as [string, string, string];
    const line = "Approved. Returned to scout. It was lent to the human for decision.";
    expect(flume(repo, ["task", "return", one, ...YES, "go"]).status).toBe(0);
    expect(lastComment(repo, one).text).toBe(`${line}\n\ngo`);
    expect(flume(repo, ["task", "return", two, ...YES]).status).toBe(0);
    expect(lastComment(repo, two).text).toBe(line);
    for (const id of [one, two]) expect(show(repo, id).assignee).toBe("scout");
    const before = snap(repo, [three]);
    const comments = flume(repo, ["task", "return", three, "--answer", "comments"]);
    expect(comments.status).toBe(2);
    const none = flume(repo, ["task", "return", three, "go"]);
    expect(none.status).toBe(1);
    expect(none.stderr).toContain(`flume task return ${three} --answer approved "RESULT"`);
    const agent = flume(repo, ["task", "return", three, ...YES], as("scout"));
    expect(agent.status).toBe(1);
    expect(agent.stderr).toContain('--consent "TEXT"');
    expect(snap(repo, [three])).toBe(before);
    stop(repo);
  });

  it("s-62b3 an answer where no approval is asked", async () => {
    const { repo } = await project();
    const cases: [string, string, string, string[]][] = [
      ["human", "input", "scout", ["--consent", "blue"]],
      ["human", "action", "", ["done"]],
      ["rook", "review", "rook", ["fine"]],
    ];
    for (const [to, what, who, args] of cases) {
      const id = owned(repo, "scout", what);
      expect(lend(repo, id, to, what).status).toBe(0);
      const before = snap(repo, [id]);
      const extra = who ? as(who) : {};
      const r = flume(repo, ["task", "return", id, ...YES, ...args], extra);
      expect(r.status, what).toBe(1);
      expect(r.stderr).toMatch(/leave (it|out --answer)/);
      expect(snap(repo, [id])).toBe(before);
      expect(flume(repo, ["task", "return", id, ...args], extra).status).toBe(0);
      expect(lastComment(repo, id).text).not.toMatch(/approv/i);
      expect(history(repo, id).at(-2)).not.toHaveProperty("answer");
    }
    stop(repo);
  });

  it("s-b5a1 an answer that is none of the three", async () => {
    const { repo, url } = await project();
    const id = owned(repo, "scout");
    expect(lend(repo, id, "human", "decision").status).toBe(0);
    const before = snap(repo, [id]);
    const r = flume(repo, ["task", "return", id, "--answer", "yes", "go"]);
    expect(r.status).toBe(2);
    const over = await fetch(`${url}/api/tasks/${id}/return`, {
      method: "POST",
      body: JSON.stringify({ answer: "yes", result: "go" }),
    });
    expect(over.status).toBe(400);
    for (const says of [r.stderr, await over.text()])
      expect(says).toContain("approved, approved-with-comments, comments");
    expect(snap(repo, [id])).toBe(before);
    stop(repo);
  });

  it("s-f886 agent remove is refused for an owner who lent its task", async () => {
    const { repo } = await project();
    const id = owned(repo, "alpha");
    expect(
      flume(repo, ["task", "ask", id, "human", "--for", "decision", ...STANDALONE], as("alpha"))
        .status,
    ).toBe(0);
    mkdirSync(join(home, ".flume", "agents"), { recursive: true });
    writeFileSync(
      join(home, ".flume", "agents", "alpha.yaml"),
      "name: alpha\nproject: ''\nrole: ''\npane: ''\ncreated: x\nlast_launch: x\n",
    );
    const r = flume(repo, ["agent", "remove", "alpha"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("holds an open task");
    expect(r.stderr).toContain("--force");
    expect(existsSync(join(home, ".flume", "agents", "alpha.yaml"))).toBe(true);
    stop(repo);
  });
});
