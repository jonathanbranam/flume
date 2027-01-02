// 64pz: a request to the human says what to look at, and flume shows the whole of it.
import { type ChildProcess, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import {
  commentTime,
  fileHash,
  findHeading,
  headingAnchors,
  requestPath,
  type TaskEntry,
  withoutFields,
} from "../src/core/index.ts";
import { startDaemon } from "../src/daemon/index.ts";
import { builtUi } from "./documents-fixture.ts";
import { bin, documentedWorkspace, git, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const { top, env } = sandbox("flume-requests-");
const checkout = new URL("..", import.meta.url).pathname;
let ws: string;
let root: string;
let url: string;
let daemon: ChildProcess;

const DESIGN = `# Design

## Decisions

Notes below.

### Notes

\`\`\`sh
# not a heading
\`\`\`

## Risks

### Notes
`;
const QUESTION = 'Do you agree: yes?\n\n# this is no heading\n  indented, and "quoted"';

/** Run flume in the workspace folder, or in `at` of it, as the agent `who`, or as the human. */
const flumeIn = (at: string, who: string, ...args: string[]) =>
  run(who ? { ...env, AGENT_NAME: who } : env, join(ws, at), args);
const flume = (who: string, ...args: string[]) => flumeIn(".", who, ...args);
const ok = (who: string, ...args: string[]) => {
  const r = flume(who, ...args);
  expect(r.status, `${args.join(" ")}: ${r.stderr}`).toBe(0);
  return r.stdout;
};
const api = async (method: string, path: string, body?: object) => {
  const r = await fetch(`${url}/api/tasks${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};
const get = async (id: string) => (await api("GET", `/${id}`)).body;
/** A task with a design, owned by scout unless `owner` is another or "". */
const task = async (
  o: { owner?: string; project?: string; title?: string; workflow?: string } = {},
) => {
  const { owner = "scout", project, title = "Work", workflow } = o;
  const made = await api("POST", "", {
    title,
    area: "misc",
    project,
    workflow,
    ...(owner ? { assignee: owner } : {}),
  });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  const id: string = made.body.id;
  await design(id, DESIGN);
  return id;
};
const design = (id: string, text: string) => api("PUT", `/${id}/parts/design`, { text });
/** scout asks over the API. */
const ask = async (id: string, more: object, assignee = "human", what = "decision") => {
  const body = { actor: "scout", assignee, for: what, details: "Go?", ...more };
  const r = await api("POST", `/${id}/ask`, body);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body;
};
const folder = async (id: string) => join(root, (await get(id)).path);
const yaml = async (id: string) =>
  parse(readFileSync(join(await folder(id), "task.yaml"), "utf8"), { schema: "failsafe" });
/** Put fields into task.yaml by hand, as an older flume or an edit left them. */
const byHand = async (id: string, edit: (text: string) => string) => {
  const file = join(await folder(id), "task.yaml");
  writeFileSync(file, edit(readFileSync(file, "utf8")));
};
/** A request as flume recorded it before 64pz. */
const older = async (title = "Older") => {
  const id = await task({ title });
  await byHand(
    id,
    (t) => `${t.replace("assignee: scout", "assignee: human")}asked_for: decision\n`,
  );
  return id;
};
const commits = () => Number(git(root, "rev-list", "--count", "HEAD"));
const snap = async (id: string) => {
  const dir = await folder(id);
  return JSON.stringify([
    commits(),
    ...readdirSync(dir).map((f) => [f, readFileSync(join(dir, f), "utf8")]),
  ]);
};
/** The text of each comment, without its heading. */
const comments = async (id: string): Promise<string[]> =>
  (await get(id)).comments
    .split(/^## .*\n/m)
    .slice(1)
    .map((c: string) => c.trim());
const history = async (id: string) =>
  readFileSync(join(await folder(id), "history.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
const asked = (fields: object) => Object.keys(fields).filter((k) => k.startsWith("asked_"));
const pathOf = (t: { path: string }) => `/docs/raft-flume/${t.path}`;

beforeAll(async () => {
  ws = documentedWorkspace(top, "ws");
  root = join(ws, "raft-flume");
  write(ws, { "raft-flume/flume.yaml": "dir: flume\nprojects:\n  proj: {}\n  other: {}\n" });
  git(root, "commit", "-qam", "two projects");
  repo(join(ws, "other"), {});
  daemon = spawn("node", [bin, "serve"], { cwd: ws, env, stdio: ["ignore", "pipe", "pipe"] });
  url = (await serveAddress(daemon)).replace(/\/$/, "");
});
afterAll(async () => {
  if (daemon.exitCode === null) {
    const gone = new Promise((r) => daemon.once("exit", r));
    daemon.kill("SIGTERM");
    await gone;
  }
  rmSync(top, { recursive: true, force: true });
});
// Nothing may wait on the human when the next test starts.
afterEach(async () => {
  const { body } = await api("GET", "?assignee=human");
  for (const t of body) await api("POST", `/${t.id}/close`, {});
});

describe("asking", () => {
  it("s-d206 a request names a document and headings", async () => {
    const id = await task();
    let before = commits();
    const args = ["--for", "decision", "--document", "design"];
    const two = ["--heading", " decisions ", "--heading", "RISKS"];
    const r = flume("scout", "task", "ask", id, "human", ...args, ...two, QUESTION);
    expect([r.status, r.stdout, r.stderr]).toEqual([0, "", ""]);
    expect(commits() - before).toBe(1);
    const f = await yaml(id);
    expect(f).toMatchObject({
      assignee: "human",
      owner: "scout",
      asked_for: "decision",
      asked_by: "scout",
      asked_question: QUESTION,
      asked_document: "design",
      asked_headings: ["Decisions", "Risks"],
      asked_sha256: createHash("sha256").update(DESIGN).digest("hex"),
    });
    expect(f.asked_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    const line = "Asked human for decision, about design";
    expect((await get(id)).comments).toContain(
      `\n\n${line}: "Decisions" and "Risks".\n\n${QUESTION}\n`,
    );
    const h = (await history(id)).slice(-2);
    expect(h[0]).toMatchObject({
      action: "ask",
      document: "design",
      headings: ["Decisions", "Risks"],
    });
    expect(h[1]).toMatchObject({ action: "comment", by: "scout" });

    const cases: [string[], string][] = [
      [["Risks"], `${line}: "Risks".`],
      [[], `${line}.`],
    ];
    for (const [headings, first] of cases) {
      const other = await task();
      before = commits();
      await ask(other, { document: "design", headings });
      expect(commits() - before).toBe(1);
      expect(await comments(other)).toEqual([`${first}\n\nGo?`]);
      expect((await yaml(other)).asked_headings).toEqual(headings.length ? headings : undefined);
      expect((await history(other)).at(-2).headings).toEqual(
        headings.length ? headings : undefined,
      );
    }
  });

  it("s-8b8b a request that is not clear is refused", async () => {
    const id = await task();
    const before = await snap(id);
    const cases: [string[], string[]][] = [
      [
        ["--document", "intent", "Go?"],
        ["no document 'intent'", "body, design"],
      ],
      [["--document", "comments", "Go?"], ["put what matters in the question"]],
      [
        ["--document", "design", "--heading", "Gone", "Go?"],
        ["no heading 'Gone'", "Decisions", "Risks"],
      ],
      [["--document", "design", "--heading", "not a heading", "Go?"], ["no heading"]],
      [
        ["--document", "design", "--heading", "Notes", "Go?"],
        ["more than once", "above it"],
      ],
      [["Go?"], ["--document NAME", "--standalone"]],
      [["--standalone"], ["needs a question"]],
      [["--document", "design", "  \n"], ["needs a question"]],
    ];
    for (const [args, says] of cases) {
      const r = flume("scout", "task", "ask", id, "human", "--for", "decision", ...args);
      expect(r.status, args.join(" ")).toBe(1);
      for (const s of says) expect(r.stderr).toContain(s);
      expect(await snap(id)).toBe(before);
    }
  });

  it("s-8c6d a question that stands by itself", async () => {
    const id = await task();
    const args = ["--for", "action", "--standalone", "Please run npm login."];
    ok("scout", "task", "ask", id, "human", ...args);
    const f = await yaml(id);
    expect([f.assignee, f.asked_question]).toEqual(["human", "Please run npm login."]);
    expect(f).not.toHaveProperty("asked_document");
    expect(await comments(id)).toEqual(["Please run npm login."]);
  });

  it("s-2c0a the human and agents among themselves need not say what to look at", async () => {
    const [a, b, c] = [await task(), await task(), await task()];
    ok("", "task", "ask", a, "human", "--for", "decision");
    expect((await yaml(a)).asked_by).toBe("human");
    ok("scout", "task", "ask", b, "rook", "--for", "review");
    ok("scout", "task", "ask", c, "rook", "--for", "review", "--document", "design");
    expect(await comments(c)).toEqual(["Asked rook for review, about design."]);
    const r = flume("", "task", "ask", a, "human", "--for", "review", "--document", "gone");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("no document 'gone'");
  });

  it("s-d766 the fields of a request go when the loan ends", async () => {
    const about = { document: "design", headings: ["Risks"] };
    const ends: [string, string[]][] = [
      ["scout", ["return", "ID", "--answer", "approved", "--consent", "yes"]],
      ["", ["assign", "ID", "rook"]],
      ["scout", ["claim", "ID", "--force"]],
      ["", ["close", "ID"]],
    ];
    for (const [who, args] of ends) {
      const id = await task();
      await ask(id, about);
      expect(asked(await yaml(id))).toHaveLength(7);
      ok(who, "task", ...args.map((a) => (a === "ID" ? id : a)));
      expect(asked(await yaml(id)), args[0]).toEqual([]);
    }
    const again = await task();
    await ask(again, about);
    ok("", "task", "ask", again, "human", "--for", "input");
    expect(asked(await yaml(again))).toEqual(["asked_for", "asked_by", "asked_at"]);
  });

  it("s-6698 sending back a task with a request", async () => {
    const about = { document: "design", headings: ["Risks"] };
    for (const to of ["rook", "human"]) {
      const id = await task({ workflow: "light" });
      const first = (await get(id)).step;
      ok("scout", "task", "step", "complete", id, "--comment", "done");
      await ask(id, about, to);
      const was = await yaml(id);
      expect(asked(was)).toHaveLength(7);
      ok("kite", "task", "step", "back", id, first, "--comment", "again");
      const now = await yaml(id);
      expect(now).toMatchObject({ owner: "kite", step: first });
      const request = (f: Record<string, unknown>) => asked(f).map((k) => [k, f[k]]);
      expect(request(now), to).toEqual(to === "human" ? request(was) : []);
      expect(now.asked_by).toBe(to === "human" ? "scout" : undefined);
    }
  });

  it("s-aceb ask about a document over the API", async () => {
    const id = await task();
    const before = await snap(id);
    const post = (body: object) =>
      api("POST", `/${id}/ask`, {
        actor: "scout",
        assignee: "human",
        for: "decision",
        details: "Go?",
        ...body,
      });
    for (const body of [
      {},
      { document: 1 },
      { document: "design", headings: "Risks" },
      { document: "design", headings: [1] },
      { standalone: "yes" },
      { document: "design", standalone: true },
      { standalone: true, headings: ["Risks"] },
    ]) {
      expect((await post(body)).status, JSON.stringify(body)).toBe(400);
      expect(await snap(id)).toBe(before);
    }
    const r = await post({ document: "design", headings: ["Risks"] });
    expect(r.status).toBe(200);
    expect(r.body.request).toMatchObject({ document: "design", headings: ["Risks"] });
  });
});

describe("the request of a task", () => {
  it("s-bd2e a request shows that its document changed", async () => {
    const id = await task();
    const t = await ask(id, { document: "design" });
    const change = async () => (await get(id)).request.change;
    expect(await change()).toBe("");
    await api("PUT", `/${id}/parts/notes`, { text: "other" });
    await api("POST", `/${id}/comments`, { text: "other" });
    expect(await change()).toBe("");
    await design(id, `${DESIGN}more\n`);
    expect(await change()).toBe("changed");
    await design(id, DESIGN);
    expect(await change()).toBe("");
    const file = join(root, t.path, "design.md");
    writeFileSync(file, DESIGN.replaceAll("\n", "\r\n"));
    expect(await change()).toBe("changed");
    rmSync(file);
    const gone = (await get(id)).request;
    expect([gone.change, gone.url]).toEqual(["removed", `${url}${pathOf(t)}/`]);
  });

  it("s-823f a heading is renamed while the request waits", async () => {
    const id = await task();
    const t = await ask(id, { document: "design", headings: ["Decisions", "Risks"] });
    const page = `${url}${pathOf(t)}/design.md`;
    expect(t.request).toMatchObject({ missing_headings: [], url: `${page}#decisions` });
    await design(id, DESIGN.replace("Decisions", "Choices"));
    expect((await get(id)).request).toMatchObject({
      missing_headings: ["Decisions"],
      url: `${page}#risks`,
    });
    await design(id, "# Design\n");
    expect((await get(id)).request).toMatchObject({
      missing_headings: ["Decisions", "Risks"],
      url: page,
    });
  });

  it("s-28ef a request from before is still shown", async () => {
    const t = await get(await older());
    expect(t.request).toEqual({
      asked_for: "decision",
      approval: true,
      by: "",
      since: "",
      question: "",
      document: "",
      headings: [],
      change: "",
      missing_headings: [],
      url: `${url}${pathOf(t)}/`,
    });
  });

  it("s-b077 which requests ask for approval", async () => {
    const approval = async (what: string) => {
      const t = await ask(await task(), { standalone: true }, "human", what);
      return t.request.approval;
    };
    for (const what of ["decision", "review", "validation", "security-review"])
      expect(await approval(what), what).toBe(true);
    for (const what of ["input", "action", "Input"]) expect(await approval(what), what).toBe(false);
    expect((await get(await older())).request.approval).toBe(true);
  });

  it("s-889c the address opens the document at the heading", async () => {
    const id = await task();
    const t = await ask(id, { document: "design", headings: ["Risks"] });
    const list = (await api("GET", "")).body;
    expect(list.find((x: { id: string }) => x.id === id).request).toEqual(t.request);
    const plain = await task();
    expect((await get(plain)).request).toBeNull();
    // A second daemon, with a built UI, reads the same files.
    const ui = builtUi(join(top, "ui"));
    const d = await startDaemon({ root, workspace: ws, uiDir: ui });
    try {
      const own = (await (await fetch(`${d.url}/api/tasks/${id}`)).json()).request.url;
      expect(own).toBe(`${d.url}${t.request.url.slice(url.length)}`);
      expect((await fetch(own)).status).toBe(200);
      const file = `repo=raft-flume&path=${t.path}/design.md`;
      const read = await fetch(`${d.url}/api/documents/file?${file}`);
      expect((await read.json()).text).toBe(DESIGN);
    } finally {
      await d.close();
    }
    expect(new URL(t.request.url).hash).toBe("#risks");
    const config = join(ws, ".flume", "config.yaml");
    const was = readFileSync(config, "utf8");
    try {
      writeFileSync(config, `${was}ui_url: https://box.example:8443\n`);
      const set = (await get(id)).request.url;
      expect(set).toBe(`https://box.example:8443${t.request.url.slice(url.length)}`);
    } finally {
      writeFileSync(config, was);
    }
  });
});

describe("showing requests", () => {
  it("s-83a2 show prints the whole request", async () => {
    const id = await task();
    const t = await ask(id, {
      document: "design",
      headings: ["Decisions", "Risks"],
      details: "One: #1\n\ntwo",
    });
    const since = commentTime(new Date(t.request.since));
    const page = `${url}${pathOf(t)}/design.md`;
    const shown = ok("", "task", "show", id);
    const [above, below] = shown.split("\nparts: ") as [string, string];
    expect(asked(parse(above))).toEqual(["asked_for"]);
    expect(parse(above)).toMatchObject({ id, owner: "scout", assignee: "human" });
    expect(below).toBe(
      [
        "body, design, comments",
        below.split("\n")[1],
        "waiting-on: human, for decision (owner: scout)",
        `asked by: scout, ${since}`,
        'about: design, "Decisions" and "Risks"',
        `open: ${page}#decisions`,
        "",
        "  One: #1",
        "",
        "  two",
        "",
      ].join("\n"),
    );
    await design(id, DESIGN.replace("Decisions", "Choices"));
    const changed = ok("", "task", "show", id);
    expect(changed).toContain('"Risks" (changed since it was asked)\n');
    expect(changed).toContain('\nno longer in design: "Decisions"\n');
    await api("DELETE", `/${id}/parts/design`);
    const gone = ok("", "task", "show", id);
    expect(gone).toContain('"Risks" (gone since it was asked)\n');
    expect(gone).not.toContain("no longer in");
  });

  it("s-575d show prints a request with no document and one from before", async () => {
    const id = await task();
    await ask(id, { standalone: true }, "human", "action");
    const alone = ok("", "task", "show", id);
    for (const s of ["\nwaiting-on: human, for action", "\nasked by: scout, ", "\nopen: http"])
      expect(alone).toContain(s);
    expect(alone.endsWith("\n\n  Go?\n")).toBe(true);
    expect(alone).not.toContain("\nabout: ");
    const before = ok("", "task", "show", await older());
    expect(before).toContain("\nwaiting-on: human, for decision (owner: scout)\n");
    expect(before).toContain("\nquestion: in the task's comments");
    expect(before).toContain("\nopen: http");
    expect(before).not.toMatch(/^(asked by|about): /m);
  });

  it("s-3ce9 what waits on the human", async () => {
    const about = await task({ title: "About a design" });
    await ask(about, { document: "design", headings: ["Risks"], details: "Agree?" });
    const alone = await task({ title: "Alone" });
    await ask(alone, { standalone: true, details: "Log in?" }, "human", "action");
    await byHand(alone, (t) => t.replace(/asked_at: .*/, "asked_at: 2026-12-01T08:00:00Z"));
    const first = await older("From before");
    await task({ owner: "human", title: "Held" });
    const lent = await task({ title: "Lent to rook" });
    await ask(lent, {}, "rook", "review");
    const text = ok("", "task", "requests");
    const blocks = text.split(/\n\n(?=\S)/);
    expect(blocks.map((b) => b.split("\n")[0])).toEqual([
      `${first}  From before`,
      `${alone}  Alone`,
      `${about}  About a design`,
    ]);
    for (const b of blocks) expect(b).toMatch(/\nwaiting-on: human, for .*\n(.*\n)*open: http/);
    expect(blocks[1]).toContain(`\nasked by: scout, ${commentTime(new Date("2026-12-01T08:00Z"))}`);
    expect(blocks[1]).toContain("\n\n  Log in?");
    expect(blocks[2]).toContain('\nabout: design, "Risks"\n');
    expect(blocks[2]).toContain("\n\n  Agree?");
    const json = JSON.parse(ok("", "task", "requests", "--json"));
    expect(json.map((t: { id: string }) => t.id)).toEqual([first, alone, about]);
    expect(json[2].request).toMatchObject({ document: "design", question: "Agree?" });
  });

  it("s-e211 the requests of a project", async () => {
    const made: string[] = [];
    for (const project of ["proj", "other", undefined]) {
      const id = await task({ project });
      await ask(id, { standalone: true });
      made.push(id);
    }
    const [mine, theirs] = made as [string, string, string];
    const ids = (at: string, ...args: string[]) => {
      const r = flumeIn(at, "", "task", "requests", ...args);
      expect(r.status, r.stderr).toBe(0);
      return [...r.stdout.matchAll(/^(\w{4}) {2}Work$/gm)].map((m) => m[1]).sort();
    };
    expect(ids("proj")).toEqual([mine]);
    expect(ids(".")).toEqual([...made].sort());
    expect(ids("proj", "--project", "other")).toEqual([theirs]);
    expect(ids("proj", "--all-projects")).toEqual([...made].sort());
    const both = flume("", "task", "requests", "--project", "other", "--all-projects");
    expect(both.status).toBe(2);
  });

  it("s-d9da nothing waits on the human", async () => {
    await task();
    expect(ok("", "task", "requests")).toBe("No request waits on the human.\n");
    expect(flumeIn("proj", "", "task", "requests").stdout).toBe(
      "No request waits on the human in project proj.\n",
    );
    expect(ok("", "task", "requests", "--json")).toBe("[]\n");
  });
});

describe("the recorded answer", () => {
  it("s-99ac the answer says what it was about", async () => {
    const about = { document: "design", headings: ["decisions"] };
    const was = 'It was lent to the human for decision, about design: "Decisions".';
    const answered = async (owner: string, who: string, args: string[], change = false) => {
      const id = await task({ owner });
      await ask(id, about);
      expect(ok("", "task", "requests")).toContain(id);
      if (change) await design(id, `${DESIGN}more\n`);
      ok(who, "task", "return", id, "--answer", "approved", ...args);
      expect((await get(id)).request).toBeNull();
      expect(ok("", "task", "requests")).not.toContain(id);
      return (await comments(id)).at(-1);
    };
    const consent = ["--consent", "yes"];
    expect(await answered("scout", "scout", consent)).toBe(
      `Approved. Returned to scout, with the human's consent. ${was}\n\nyes`,
    );
    expect(await answered("scout", "", ["go"])).toBe(`Approved. Returned to scout. ${was}\n\ngo`);
    expect(await answered("", "scout", consent)).toBe(
      `Approved. Returned, with the human's consent. ${was}\n\nyes`,
    );
    expect(await answered("scout", "scout", consent, true)).toBe(
      `Approved. Returned to scout, with the human's consent. ${was} The document had changed since it was asked.\n\nyes`,
    );
  });

  it("s-3d32 the same through an agent", async () => {
    const about = { document: "design", headings: ["Decisions"] };
    const was =
      'Returned to scout, with the human\'s consent. It was lent to the human for decision, about design: "Decisions".';
    for (const [answer, first] of [
      ["approved", "Approved."],
      ["approved-with-comments", "Approved with comments."],
      ["comments", "Not approved, comments only."],
    ] as const) {
      const id = await task();
      await ask(id, about);
      ok("scout", "task", "return", id, "--answer", answer, "--consent", "their words");
      expect((await comments(id)).at(-1)).toBe(`${first} ${was}\n\ntheir words`);
      expect((await history(id)).at(-2)).toMatchObject({ action: "return", answer, ...about });
      expect((await history(id)).at(-2)).not.toHaveProperty("via");
    }
    const id = await task();
    await ask(id, about);
    const before = await snap(id);
    const r = flume("scout", "task", "return", id, "--consent", "their words");
    expect(r.status).toBe(1);
    for (const answer of ["approved", "approved-with-comments", "comments"])
      expect(r.stderr).toContain(`flume task return ${id} --answer ${answer} --consent "TEXT"`);
    expect(await snap(id)).toBe(before);
  });

  it("s-e5fc closing a lent task says what the answer was about", async () => {
    const about = { document: "design", headings: ["Risks"] };
    const was = "It was lent to the human for decision";
    const cases: [object, string, boolean, string][] = [
      [about, "human", false, ` ${was}, about design: "Risks".`],
      [
        about,
        "human",
        true,
        ` ${was}, about design: "Risks". The document had changed since it was asked.`,
      ],
      [{ standalone: true }, "human", false, ` ${was}.`],
      [about, "rook", false, ""],
    ];
    for (const [what, to, change, says] of cases) {
      const id = await task({ workflow: "light" });
      await ask(id, what, to);
      if (change) await design(id, `${DESIGN}more\n`);
      ok("scout", "task", "close", id, "--consent", "yes, close it");
      expect((await get(id)).resolution).toBe("done");
      expect(asked(await yaml(id))).toEqual([]);
      const [line, ...words] = ((await comments(id)).at(-1) as string).split("\n\n");
      expect(line).toMatch(/^Closed as done, with the human's consent\. Steps left: [^.]+\./);
      expect(line?.replace(/^.*? Steps left: [^.]+\./, "")).toBe(says);
      expect(words).toEqual(["yes, close it"]);
    }
  });

  it("s-19ac an agent returns what it was asked about a document", async () => {
    const id = await task();
    await ask(id, { document: "design" }, "rook", "review");
    ok("rook", "task", "return", id, "fine");
    expect((await comments(id)).at(-1)).toBe(
      "Returned to scout. It was lent to rook for review, about design.\n\nfine",
    );
  });

  it("s-8a44 a request from before is answered", async () => {
    const id = await older();
    ok("scout", "task", "return", id, "--answer", "approved", "--consent", "yes");
    expect((await get(id)).assignee).toBe("scout");
    expect((await comments(id)).at(-1)).toBe(
      "Approved. Returned to scout, with the human's consent. It was lent to the human for decision.\n\nyes",
    );
  });
});

describe("the texts flume ships", () => {
  const files = ["base", "packs", "docs/help"].flatMap((d) =>
    readdirSync(join(checkout, d), { recursive: true })
      .map((f) => join(d, String(f)))
      .filter((f) => f.endsWith(".md")),
  );

  it("s-5df8 every example of an answer of the human", () => {
    const found = new Set<string>();
    for (const f of files) {
      const text = readFileSync(join(checkout, f), "utf8").replace(/\s+/g, " ");
      for (const [command] of text.matchAll(/flume task return (?:ID|<id>)[^`]* --consent[^`]*/g)) {
        found.add(f);
        expect(command, f).toMatch(/ --answer ANSWER --consent "[^"]+"$/);
      }
    }
    const texts = [
      "base/orientation.md",
      "base/workflows/light/workflow.md",
      "base/workflows/standard/workflow.md",
      "packs/coordinator/roles/coordinator.md",
      "packs/coordinator/roles/worker.md",
    ];
    expect([...found].sort()).toEqual(texts.sort());
    for (const f of [...texts, "docs/help/tasks.md"])
      for (const answer of ["approved", "approved-with-comments", "comments"])
        expect(readFileSync(join(checkout, f), "utf8"), f).toMatch(
          new RegExp(`\`(--answer )?${answer}\``),
        );
  });

  it("s-235b every example of an ask of the human", () => {
    const found: string[] = [];
    for (const f of files) {
      const text = readFileSync(join(checkout, f), "utf8").replace(/\s+/g, " ");
      for (const [command] of text.matchAll(/flume task ask (?:ID|<id>) human\b[^`]*/g)) {
        found.push(f);
        expect(command, f).toMatch(/ --(document|standalone) .*"[^"]+"$/);
      }
    }
    for (const f of [
      "base/orientation.md",
      "base/workflows/light/workflow.md",
      "base/workflows/standard/workflow.md",
      "packs/coordinator/roles/coordinator.md",
      "docs/help/tasks.md",
    ])
      expect(found).toContain(f);
  });
});

describe("core/requests.ts", () => {
  it("finds a heading by its words", () => {
    expect(findHeading(DESIGN, " risks")).toEqual({ heading: "Risks" });
    expect(findHeading(DESIGN, "not a heading")).toEqual({ problem: "none" });
    expect(findHeading("#\n", "")).toEqual({ problem: "none" });
    expect(findHeading(DESIGN, "notes")).toEqual({ problem: "several" });
  });

  it("tells the same text with another line ending apart", () => {
    const [a, b] = [join(top, "a.md"), join(top, "b.md")];
    writeFileSync(a, "x\n");
    writeFileSync(b, "x\r\n");
    expect(fileHash(a)).toBe(createHash("sha256").update("x\n").digest("hex"));
    expect(fileHash(b)).not.toBe(fileHash(a));
  });

  it("makes the address of a document from /docs on", () => {
    const at = join(top, "a repo");
    write(at, { "flume/tasks/x y/a.md": "# A\n\n## Größe?\n\n## Two\n\n## Two\n" });
    const e = { path: "flume/tasks/x y" } as TaskEntry;
    const page = "/docs/a%20repo/flume/tasks/x%20y/";
    expect(requestPath(at, e, "")).toBe(page);
    expect(requestPath(at, e, "gone", ["Two"])).toBe(page);
    expect(requestPath(at, e, "a")).toBe(`${page}a.md`);
    expect(requestPath(at, e, "a", ["größe?"])).toBe(`${page}a.md#gr%C3%B6%C3%9Fe`);
    expect(requestPath(at, e, "a", ["Renamed", "Two"])).toBe(`${page}a.md#two`);
    expect(requestPath(at, e, "a", ["Renamed"])).toBe(`${page}a.md`);
    expect(existsSync(join(at, "flume/tasks/x y/gone.md"))).toBe(false);
    expect(headingAnchors("## Two\n## Two\n").map((h) => h.anchor)).toEqual(["two", "two-1"]);
  });

  it("leaves fields out of a task.yaml and every other line as it stands", () => {
    const text =
      'id: "1234"\nq: |-\n  a: b\n\n  # c\ntitle:   Odd   # note\nh:\n  - x\n  - y\nlast: z\nq2: >-\n  end\n';
    expect(withoutFields(text, ["q", "h", "q2"])).toBe(
      'id: "1234"\ntitle:   Odd   # note\nlast: z\n',
    );
    expect(withoutFields(text, [])).toBe(text);
  });
});
