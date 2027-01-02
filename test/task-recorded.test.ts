// A change to a task is recorded whole, or not at all (m2fg, i-2902): every request that changes a
// task, when git refuses the commit. design/specs/api.md, r-c528.
import { spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { git as gitIn } from "./layout-fixture.ts";
import { place } from "./notify-fixture.ts";

const p = place();
const git = (...args: string[]) => gitIn(p.ws, ...args);
const at = (path: string) => join(p.ws, path);
const put = (path: string, text: string, mode = 0o644) => {
  mkdirSync(dirname(at(path)), { recursive: true });
  writeFileSync(at(path), text, { mode });
};
/** Make a commit hook that runs `script` and refuses. */
const refuse = (script = "") =>
  put(
    ".git/hooks/pre-commit",
    `#!/bin/sh\n${script}\necho 'the hook says no' >&2\nexit 1\n`,
    0o755,
  );
const allow = () => rmSync(at(".git/hooks/pre-commit"));
const LOCK = ".git/index.lock";

const AGENTS = ["scout", "rook"];
/** Every file of the tasks repo (and each folder), by path. */
const files = () =>
  Object.fromEntries(
    readdirSync(p.ws, { recursive: true, withFileTypes: true })
      .map((d) => ({ d, path: join(d.parentPath, d.name).slice(p.ws.length + 1) }))
      .filter(({ path }) => !/^\.(git|flume)(\/|$)/.test(path))
      .map(({ d, path }) => [path, d.isFile() ? readFileSync(at(path), "latin1") : "folder"]),
  );
const state = () => ({
  files: files(),
  status: git("status", "--porcelain", "--untracked-files=all"),
  index: git("ls-files", "--stage"),
  head: git("rev-parse", "HEAD"),
  told: AGENTS.map((a) => p.kept(a)),
});

/** A workspace in git whose tasks have five steps, with two agents. */
const begin = async () => {
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  put(".gitignore", ".flume/\n");
  put("flume.yaml", "dir: flume\nprojects:\n  web: {}\nworkflows:\n  default: [light]\n");
  git("add", "-A");
  git("commit", "-qm", "fixture");
  for (const a of AGENTS) p.agent(a);
  await p.start();
};
const ok = async (method: string, path: string, body?: object, as?: string) => {
  const r = await p.api(method, path, body, as);
  expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  return r.body;
};
const PLAN = "# Plan\n\n## 1. One\n\n- [ ] 1.1 Do it\n- [ ] 1.2 And that\n";
/** A task of scout with a design and a plan, an open edit in the design and a file git does not know. */
const task = async (more: object = {}) => {
  const id = await p.task("One", { assignee: "scout", ...more });
  await ok("PUT", `/api/tasks/${id}/parts/design`, { text: "# Design\n" });
  await ok("PUT", `/api/tasks/${id}/parts/notes`, { text: "# Notes\n" });
  await ok("PUT", `/api/tasks/${id}/parts/plan`, { text: PLAN });
  const { path } = await ok("GET", `/api/tasks/${id}`);
  put(`${path}/design.md`, "# Design\n\nAn open edit.\n");
  put(`${path}/untracked.txt`, "by hand\n");
  return { id, path: path as string };
};

interface Ask {
  method?: string;
  path: string;
  body?: object;
  as?: string;
}
/** A request on the task `id`, with what has to be done before it. */
type Row = [what: string, request: (id: string) => Ask | Promise<Ask>];

const on = (id: string, path: string, body: object, as?: string): Ask => ({
  path: `/api/tasks/${id}${path}`,
  body,
  as,
});
const lend = (id: string, to: string, more: object = {}) =>
  ok(
    "POST",
    `/api/tasks/${id}/ask`,
    { actor: "scout", assignee: to, for: "decision", details: "Go?", standalone: true, ...more },
    "scout",
  );
const patch = (id: string, body: object): Ask => ({ ...on(id, "", body), method: "PATCH" });

const ROWS: Row[] = [
  [
    "create",
    () => ({ path: "/api/tasks", body: { title: "New", area: "other", assignee: "rook" } }),
  ],
  [
    "create in a folder that is not there yet",
    () => ({ path: "/api/tasks", body: { title: "New", area: "misc", project: "web" } }),
  ],
  ["update of the title, with the body's heading", (id) => patch(id, { title: "Another" })],
  [
    "update that unblocks",
    async (id) => {
      const other = await p.task("Blocker");
      await ok("PATCH", `/api/tasks/${id}`, { blocked_by: [other] });
      return patch(id, { blocked_by: null });
    },
  ],
  [
    "the workflow chosen before the start",
    async () => patch(await p.task("Waits"), { workflow: "standard" }),
  ],
  ["the workflow changed", (id) => patch(id, { workflow: "standard", consent: "yes" })],
  ["comment", (id) => on(id, "/comments", { text: "a word" })],
  ["assign", (id) => on(id, "/assign", { assignee: "rook" })],
  [
    "ask",
    (id) => {
      const body = { actor: "scout", assignee: "rook", for: "review", details: "Look?" };
      return on(id, "/ask", body, "scout");
    },
  ],
  [
    "return by an agent",
    async (id) => {
      await lend(id, "rook");
      return on(id, "/return", { actor: "rook", result: "done" }, "rook");
    },
  ],
  [
    "return with the human's consent",
    async (id) => {
      await lend(id, "human");
      return on(id, "/return", { actor: "rook", consent: "go", answer: "approved" }, "rook");
    },
  ],
  ["step complete", (id) => on(id, "/step/complete", { comment: "did it" })],
  [
    "step back",
    async (id) => {
      await ok("POST", `/api/tasks/${id}/step/complete`, { comment: "did it" });
      return on(id, "/step/back", { step: "proposal", comment: "again" });
    },
  ],
  ["step go", (id) => on(id, "/step/go", { step: "code", consent: "go" })],
  [
    "the last step",
    async (id) => {
      await ok("POST", `/api/tasks/${id}/step/go`, { step: "land", consent: "go" });
      return on(id, "/step/complete", { comment: "landed" });
    },
  ],
  ["plan done", (id) => on(id, "/plan/done", { items: ["1.1"] })],
  ["plan skip", (id) => on(id, "/plan/skip", { items: ["1.2"], reason: "no need" })],
  [
    "write a new document",
    (id) => ({ ...on(id, "/parts/intent", { text: "# Intent\n" }), method: "PUT" }),
  ],
  [
    "write the document with the open edit",
    (id) => ({ ...on(id, "/parts/design", { text: "# New\n" }), method: "PUT" }),
  ],
  [
    "remove a document",
    (id) => ({ method: "DELETE", path: `/api/tasks/${id}/parts/notes`, body: undefined }),
  ],
  ["close with consent", (id) => on(id, "/close", { consent: "close it" })],
  ["close as dropped", (id) => on(id, "/close", { dropped: "no need" })],
  [
    "close with unblock",
    async (id) => {
      for (const title of ["Two", "Three"])
        await p.task(title, { blocked_by: [id], assignee: "rook" });
      return on(id, "/close", { unblock: true });
    },
  ],
  [
    "reopen",
    async (id) => {
      await ok("POST", `/api/tasks/${id}/close`, {});
      return on(id, "/reopen", {});
    },
  ],
];

const send = ({ method = "POST", path, body, as }: Ask) => p.api(method, path, body, as);

/** Refused by the hook, `ask` changes nothing; given again without it, it makes one commit. */
const twice = async (ask: Ask) => {
  const before = state();
  refuse();
  const r = await send(ask);
  expect(r.status, JSON.stringify(r.body)).toBe(500);
  const says = /^(the answer was not recorded, )?nothing was changed: the hook says no$/;
  expect(r.body.error).toMatch(says);
  expect(state()).toEqual(before);
  allow();
  const again = await send(ask);
  expect(again.status, JSON.stringify(again.body)).toBeLessThan(300);
  expect(git("rev-list", "--count", `${before.head}..HEAD`)).toBe("1");
  return { before, after: state() };
};

describe("a change that cannot be committed", () => {
  /** How many notifications each of the agents gets of it; [0, 0] when not named here. */
  const TOLD: Record<string, [scout: number, rook: number]> = {
    create: [0, 1],
    "update that unblocks": [1, 0],
    "the workflow changed": [1, 0],
    comment: [1, 0],
    assign: [0, 1],
    ask: [0, 1],
    "return by an agent": [1, 0],
    "return with the human's consent": [1, 0],
    "step complete": [1, 0],
    "step back": [1, 0],
    "step go": [1, 0],
    "the last step": [1, 0],
    "close with consent": [1, 0],
    "close as dropped": [1, 0],
    "close with unblock": [0, 2],
  };

  // s-fedb: the same request again, in each row
  it.each(ROWS)("s-1db6 leaves nothing behind: %s", async (what, request) => {
    await begin();
    const { id } = await task();
    const { before, after } = await twice(await request(id));
    const told = after.told.map((now, i) => now.length - (before.told[i]?.length ?? 0));
    expect(told).toEqual(TOLD[what] ?? [0, 0]);
  });

  it("s-3bf5 a change of project that moves the folder", async () => {
    await begin();
    const { id, path } = await task();
    await twice(patch(id, { project: "web" }));
    const now = (await ok("GET", `/api/tasks/${id}`)).path;
    expect([now, existsSync(at(path))]).toEqual([
      path.replace("/tasks/", "/projects/web/tasks/"),
      false,
    ]);
    expect(readFileSync(at(`${now}/untracked.txt`), "utf8")).toBe("by hand\n");
  });
});

describe("another git command is at work", () => {
  const comment = (id: string) => p.flume(["task", "comment", id, "--text", "a word"]);

  it("s-c911 for a moment", async () => {
    await begin();
    const { id, path } = await task();
    const { head } = state();
    put(LOCK, "");
    // From the moment the daemon has written the comment: the command itself takes a while to start.
    const script = `until grep -q 'a word' '${path}/comments.md'; do sleep 0.02; done; sleep 0.4; rm ${LOCK}`;
    const other = spawn("sh", ["-c", `${script}`], { cwd: p.ws, stdio: "ignore" });
    try {
      const r = await comment(id);
      expect(r.code, r.err).toBe(0);
    } finally {
      other.kill("SIGKILL");
    }
    expect(git("rev-list", "--count", `${head}..HEAD`)).toBe("1");
    expect(git("show", "HEAD", "--", `${path}/comments.md`)).toContain("+a word");
  });

  /** While the daemon commits a comment, somebody commits `tree` of an index like git's own, once. */
  const besideTheirs = async (tree: string) => {
    await begin();
    const { id, path } = await task();
    const before = state();
    const script = `#!/bin/sh
rm .git/hooks/pre-commit
cp .git/index .git/theirs
export GIT_INDEX_FILE=.git/theirs
git update-ref HEAD $(echo theirs | git commit-tree $(${tree}) -p HEAD)
`;
    put(".git/hooks/pre-commit", script, 0o755);
    await ok("POST", `/api/tasks/${id}/comments`, { text: "a word" });
    const now = state();
    // A commit of a task has its whole folder, so also what was edited by hand before.
    expect(now.status).toBe("");
    expect(readFileSync(at(`${path}/comments.md`), "utf8")).toContain("a word");
    expect(git("show", "HEAD", "--", `${path}/comments.md`)).toContain("+a word");
    expect(now.told.map((t, i) => t.length - (before.told[i]?.length ?? 0))).toEqual([1, 0]);
    return git("log", "--format=%s", `${before.head}..HEAD`).trim().split("\n");
  };

  it("s-5ad8 and commits the change", async () => {
    expect(await besideTheirs("git write-tree")).toEqual(["theirs"]);
  });

  it("s-515a and commits something else", async () => {
    const made = await besideTheirs("git rev-parse HEAD^{tree}");
    expect(made).toEqual([expect.stringMatching(/^task .*comment/), "theirs"]);
  });

  it("s-1a98 and does not end", async () => {
    await begin();
    const { id } = await task();
    const before = state();
    put(LOCK, "");
    const start = Date.now();
    const r = await comment(id);
    expect(Date.now() - start).toBeLessThan(5000);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/nothing was changed: .*index\.lock/);
    rmSync(at(LOCK));
    expect(state()).toEqual(before);
  });
});

describe("what somebody else wrote", () => {
  it("s-13a2 an edit by hand survives", async () => {
    await begin();
    const { id, path } = await task();
    const edit = "# Design\r\n\n  by hand: \u00e9\t\n\nno newline at the end";
    put(`${path}/design.md`, edit);
    const before = state();
    refuse();
    for (const args of [
      ["comment", id, "--text", "a word"],
      ["write", id, "design"],
    ]) {
      const r = await p.flume(["task", ...args], { input: "# Another\n" });
      expect([r.code, r.err]).toEqual([1, expect.stringContaining("nothing was changed")]);
      expect(readFileSync(at(`${path}/design.md`), "utf8")).toBe(edit);
      expect(git("status", "--porcelain")).toContain(`M ${path}/design.md`);
      expect(state()).toEqual(before);
    }
  });

  it("s-9860 the files cannot be put back", async () => {
    await begin();
    const { id, path } = await task();
    await ok("POST", `/api/tasks/${id}/comments`, { text: "before" });
    const before = state();
    const file = `${path}/comments.md`;
    refuse(`rm '${file}'; mkdir '${file}'`);
    const r = await p.flume(["task", "comment", id, "--text", "a word"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain(
      `the change was not recorded, and these files could not be put back. Mend them by hand:\n  ${file}\nThe reason: the hook says no\n`,
    );
    expect(state()).toMatchObject({
      files: { ...before.files, [file]: "folder" },
      index: before.index,
      head: before.head,
      told: before.told,
    });
  });

  it("s-1708 the old place of a closed task is taken", async () => {
    await begin();
    const { id, path } = await task();
    const before = state();
    refuse(`mkdir '${path}'; echo theirs > '${path}/design.md'`);
    const r = await p.api("POST", `/api/tasks/${id}/close`, {});
    const to = path.replace("/tasks/", "/archive/tasks/");
    expect(r.status).toBe(500);
    expect(r.body.error).toMatch(/^the change was not recorded, .*\n(.*\n)*The reason: the hook/);
    const named = (r.body.error as string).split("\n").filter((l) => l.startsWith("  "));
    expect(named.map((l) => l.trim()).sort()).toEqual(
      [path, to, `${to}/history.jsonl`, `${to}/task.yaml`].sort(),
    );
    const now = files();
    const inOld = Object.keys(before.files).filter((f) => f.startsWith(`${path}/`));
    expect(inOld.length).toBeGreaterThan(5);
    for (const f of inOld) expect(now).toHaveProperty([f.replace(path, to)]);
    expect(now[`${to}/design.md`]).toBe("# Design\n\nAn open edit.\n");
    expect(now[`${to}/task.yaml`]).toContain("resolution: done");
    expect(now[`${path}/design.md`]).toBe("theirs\n");
    expect([git("rev-parse", "HEAD"), git("ls-files", "--stage")]).toEqual([
      before.head,
      before.index,
    ]);
  });
});

describe("a change that fails at another moment", () => {
  // Root may write everywhere.
  it.skipIf(process.getuid?.() === 0)("s-631a a rename before its commit", async () => {
    await begin();
    const epic = await p.task("Epic", { kind: "epic" });
    const child = { parent: epic, project: "web", area: undefined };
    const { path } = await task(child);
    const before = state();
    chmodSync(dirname(at(path)), 0o555);
    const r = await p.api("PATCH", `/api/tasks/${epic}`, { slug: "new" });
    chmodSync(dirname(at(path)), 0o755);
    expect([r.status, r.body.error]).toEqual([
      500,
      expect.stringMatching(/^nothing was changed: EACCES/),
    ]);
    expect(state()).toEqual(before);
    expect((await p.api("PATCH", `/api/tasks/${epic}`, { slug: "new" })).status).toBe(200);
  });

  it("an error after the commit undoes nothing, and does not say so", async () => {
    await begin();
    const { id, path } = await task();
    const other = (await ok("GET", `/api/tasks/${await p.task("Two")}`)).path;
    // A folder in the place of another task's file: the daemon cannot read the tasks any more.
    const script = `#!/bin/sh\nrm '${other}/task.yaml'; mkdir '${other}/task.yaml'\n`;
    put(".git/hooks/post-commit", script, 0o755);
    const { head } = state();
    const r = await p.api("POST", `/api/tasks/${id}/comments`, { text: "a word" });
    expect([r.status, r.body.error]).toEqual([500, expect.stringContaining("EISDIR")]);
    expect(r.body.error).not.toContain("nothing was changed");
    expect(git("rev-list", "--count", `${head}..HEAD`)).toBe("1");
    expect(readFileSync(at(`${path}/comments.md`), "utf8")).toContain("a word");
  });

  it("a handover note is no change to a task: it stays, and the message says so", async () => {
    await begin();
    refuse();
    const r = await p.api("PUT", "/api/agents/scout/handover", { body: "A note." }, "scout");
    expect([r.status, r.body.error]).toEqual([
      500,
      expect.stringMatching(/^the file was written but the commit failed: [\s\S]*the hook says no/),
    ]);
    expect(Object.keys(files()).some((f) => f.includes("scout"))).toBe(true);
  });
});
