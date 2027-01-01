import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { serveAddress } from "./serve-ready.ts";

// fl-whhc: a task is at a step. One repository and daemon; each workflow has a project of its own.

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const home = realpathSync(mkdtempSync(join(tmpdir(), "flume-whhc-home-")));
const env = {
  ...process.env,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
  AGENT_NAME: "",
  AGENT_PROJECT: "",
  CLAUDECODE: "",
  CLAUDE_CODE_SESSION_ID: "",
};
const scout = { AGENT_NAME: "scout" };
const unnamed = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "abcdef0123456789" };
let repo = "";
let url = "";
let pid: number | undefined;

const flume = (args: string[], extra: NodeJS.ProcessEnv = {}) =>
  spawnSync("node", [bin, ...args], { cwd: repo, encoding: "utf8", env: { ...env, ...extra } });
/** Run a command that must succeed; its standard output. */
const ok = (args: string[], extra: NodeJS.ProcessEnv = {}) => {
  const r = flume(args, extra);
  expect(r.status, `${args.join(" ")}\n${r.stderr}`).toBe(0);
  return r.stdout;
};
/** Run a command that must be refused with `status`; its standard error. */
const no = (args: string[], extra: NodeJS.ProcessEnv = {}, status = 1) => {
  const r = flume(args, extra);
  expect(r.status, `${args.join(" ")}\n${r.stdout}`).toBe(status);
  return r.stderr;
};

const file = (path: string, text: string) => {
  const p = join(repo, path);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text);
};

/** A workflow of the workspace with `steps` (name: needs), instructions and all. */
function workflow(name: string, steps: Record<string, string[]>, writes: string[] = []) {
  const dir = `flume/workspace/workflows/${name}`;
  file(
    `${dir}/workflow.md`,
    `---\nname: ${name}\ndescription: mine\n---\n\n# ${name}\n\nHow ${name} works.\n`,
  );
  const yaml = Object.entries(steps).map(
    ([s, needs], i) =>
      `  ${s}: { needs: [${needs.join(", ")}]${i === 0 && writes.length ? `, writes: [${writes.join(", ")}]` : ""} }\n`,
  );
  file(`${dir}/workflow.yaml`, `steps:\n${yaml.join("")}`);
  for (const s of Object.keys(steps))
    file(`${dir}/instructions/${s}.md`, `# ${s}\n\nDo the ${s} of ${name}.\n`);
}

const PROJECTS = ["line", "four", "fork", "plain", "move", "gone", "web", "api"];
const WORKFLOW: Record<string, string> = { plain: "standard", web: "line", api: "line" };
const yaml = (over: Record<string, string> = {}) =>
  `dir: flume\nprojects:\n${PROJECTS.map((p) => `  ${p}:\n    workflows: { default: [${over[p] ?? WORKFLOW[p] ?? p}] }\n`).join("")}`;

beforeAll(async () => {
  repo = realpathSync(mkdtempSync(join(tmpdir(), "flume-whhc-")));
  const git = (...a: string[]) => execFileSync("git", a, { cwd: repo, env });
  git("init", "-q", "-b", "main");
  ok(["init"]);
  writeFileSync(join(repo, "flume.yaml"), yaml());
  workflow("line", { draft: [], ship: ["draft"] }, ["body"]);
  file("flume/workspace/workflows/line/templates/body.md", "# Body\n\nLINE TEMPLATE\n");
  file(
    "flume/projects/web/workflows/line/instructions/draft.md",
    "# draft @replace\n\nThe draft of web.\n",
  );
  workflow("four", { draft: [], code: ["draft"], review: ["code"], land: ["review"] });
  workflow("fork", {
    proposal: [],
    design: ["proposal"],
    specs: ["proposal"],
    tasks: ["design", "specs"],
  });
  workflow("move", { one: [], two: ["one"] });
  workflow("gone", { one: [], two: ["one"], three: ["two"] });
  git("add", "-A");
  git("commit", "-qm", "setup");
  const child = spawn("node", [bin, "serve"], { cwd: repo, env });
  pid = child.pid;
  url = await serveAddress(child);
});
afterAll(() => {
  if (pid) process.kill(pid);
  for (const d of [repo, home]) rmSync(d, { recursive: true, force: true });
});

const add = (project: string, ...more: string[]) =>
  ok(["task", "new", "--area", "misc", "--project", project, "Work", ...more]).trim();
/** A new task of `project`, claimed by scout, so it has a step. */
const claimed = (project: string) => {
  const id = add(project);
  ok(["task", "claim", id], scout);
  return id;
};
/** `text` as printed for whoever takes a task: the workflow's text, then what follows it. */
const taken = (text: string) => {
  const m = /^<workflow name="([^"]+)">\n([\s\S]*?)\n<\/workflow>\n\n([\s\S]*)$/.exec(text);
  return { name: m?.[1], workflow: m?.[2] ?? "", rest: m?.[3] ?? "" };
};
const show = (id: string) => JSON.parse(ok(["task", "show", id, "--json"]));
const read = (id: string, name: string) => {
  try {
    return readFileSync(join(repo, show(id).path, name), "utf8");
  } catch {
    return "";
  }
};
const history = (id: string) =>
  read(id, "history.jsonl")
    .split("\n")
    .filter((l) => l !== "")
    .map((l) => JSON.parse(l));
const comments = (id: string) => read(id, "comments.md");
const step = (id: string) => {
  const t = show(id);
  return [t.step, t.complete.join(" ")];
};
const complete = (id: string, ...more: string[]) =>
  ok(["task", "step", "complete", id, "--comment", "did it", ...more], scout);
const back = (id: string, to: string, extra: NodeJS.ProcessEnv = scout) =>
  ok(["task", "step", "back", id, to, "--comment", "again"], extra);
const commits = () =>
  Number(execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: repo, env }).toString());

describe("a task's step", () => {
  it("s-4c9f claim records the step and prints it", () => {
    const id = add("line");
    const printed = ok(["task", "claim", id], scout);
    const { name, workflow: general, rest } = taken(printed);
    expect(name).toBe("line");
    expect(general).toBe("# line\n\nHow line works.");
    for (const text of ["is at step draft", "Do the draft of line.", "LINE TEMPLATE"])
      expect(rest).toContain(text);
    expect(ok(["task", "step", id], scout)).toBe(printed);
    expect(read(id, "task.yaml")).toContain("workflow: line");
    expect(read(id, "task.yaml")).toContain("step: draft");
    expect(ok(["task", "show", id])).toContain("step: draft");
    const list = ok(["task", "list", "--project", "line"]).split("\n");
    expect(list[0]).toMatch(/STATE\s+STEP\s+ASSIGNEE/);
    expect(list.find((l) => l.startsWith(id))).toMatch(/open\s+draft\s+scout/);
    expect(history(id).map((h) => h.action)).toEqual(["create", "assign", "step_start"]);
    // Held from the start is a first assignment too.
    expect(show(add("line", "--assignee", "human")).step).toBe("draft");
  });

  it("s-cd68 a later default does not move the task", () => {
    const id = claimed("move");
    writeFileSync(join(repo, "flume.yaml"), yaml({ move: "line" }));
    ok(["task", "claim", id], scout);
    ok(["task", "assign", id, "human"]);
    writeFileSync(join(repo, "flume.yaml"), yaml());
    expect(show(id)).toMatchObject({ workflow: "move", step: "one" });
  });

  it("s-0008 a task with no steps keeps its workflow; an epic gets none", () => {
    const id = claimed("plain");
    const epic = add("plain", "-k", "epic", "--slug", "big");
    ok(["task", "claim", epic], scout);
    expect(read(id, "task.yaml")).toContain("workflow: standard");
    expect(ok(["task", "list", "--project", "plain"])).not.toContain("STEP");
    writeFileSync(join(repo, "flume.yaml"), yaml({ plain: "line" }));
    expect(taken(ok(["task", "claim", id], scout)).name).toBe("standard");
    expect(ok(["task", "claim", epic], scout)).toBe("");
    // Held from the start is recorded the same way.
    const held = add("api", "--assignee", "human");
    writeFileSync(join(repo, "flume.yaml"), yaml({ api: "standard" }));
    const plain = add("api", "--assignee", "human");
    writeFileSync(join(repo, "flume.yaml"), yaml());
    expect(show(held)).toMatchObject({ workflow: "line", step: "draft" });
    expect(show(plain)).toMatchObject({ workflow: "standard", step: "" });
    for (const t of [id, plain]) {
      expect(read(t, "task.yaml")).not.toMatch(/^step:/m);
      expect(history(t).map((h) => h.action)).toEqual(["create", "assign"]);
    }
    expect(show(id).workflow).toBe("standard");
    expect(read(epic, "task.yaml")).not.toMatch(/^(workflow|step):/m);
  });

  it("s-bf8f task step prints the current step, as text and JSON", () => {
    const id = claimed("line");
    const text = ok(["task", "step", id], scout);
    for (const t of ["draft", "Do the draft of line.", "Document to write: body", "LINE TEMPLATE"])
      expect(text).toContain(t);
    const json = JSON.parse(ok(["task", "step", id, "--json"], scout));
    expect(json).toMatchObject({ id, workflow: "line", step: "draft", complete: [] });
    expect(json.instructions).toContain("Do the draft of line.");
    expect(json.documents).toEqual([
      { part: "body", template: expect.stringContaining("LINE TEMPLATE") },
    ]);
  });

  it("s-62fc a task someone else assigned gives its workflow and step, each time", () => {
    const id = add("line");
    expect(ok(["task", "assign", id, "scout"])).toBe("");
    for (let i = 0; i < 2; i++) {
      const got = taken(ok(["task", "step", id], scout));
      expect(got.workflow).toContain("How line works.");
      expect(got.rest).toContain(`Task ${id} is at step draft`);
    }
  });

  it("s-6e38 a workflow without steps gives its text", () => {
    const id = add("plain");
    const line = `Task ${id} follows workflow standard, which has no steps.\n`;
    for (const what of ["claim", "step"]) {
      const got = taken(ok(["task", what, id], scout));
      expect(got).toMatchObject({ name: "standard", rest: line });
      expect(got.workflow).toMatch(/^# Flume workflow\n/);
    }
    const json = JSON.parse(ok(["task", "step", id, "--json"], scout));
    expect(json).toMatchObject({ workflow: "standard", step: "", documents: [] });
    expect(json.workflow_text).toContain("# Flume workflow");
    expect(json).not.toHaveProperty("problem");
  });

  it("s-6130 a reopened task still gives its workflow", () => {
    const id = claimed("line");
    complete(id);
    complete(id);
    ok(["task", "reopen", id]);
    const text = '<workflow name="line">\n# line\n\nHow line works.\n</workflow>\n';
    const step = flume(["task", "step", id], scout);
    expect([step.status, step.stdout]).toEqual([1, text]);
    expect(step.stderr).toContain("flume: task");
    expect(step.stderr).toContain("has no current step");
    const json = flume(["task", "step", id, "--json"], scout);
    expect(json.status).toBe(1);
    expect(JSON.parse(json.stdout).problem).toContain("has no current step");
    const claim = flume(["task", "claim", id], scout);
    expect([claim.status, claim.stdout]).toEqual([0, text]);
    expect(claim.stderr).toMatch(/^warning: .*has no current step/);
  });

  it("s-19ba a workflow the project no longer has", () => {
    const id = claimed("gone");
    const dir = join(repo, "flume/workspace/workflows/gone");
    renameSync(dir, join(home, "gone"));
    const r = flume(["task", "step", id], scout);
    renameSync(join(home, "gone"), dir);
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain("follows workflow gone");
  });

  it("s-2a42 a task nobody has held has no workflow yet", () => {
    const id = add("line");
    const r = flume(["task", "step", id], scout);
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain(`flume task claim ${id}`);
  });

  it("s-2163 a project changes one part of a workflow", () => {
    expect(ok(["task", "claim", add("web")], scout)).toContain("The draft of web.");
    const other = ok(["task", "claim", add("api")], scout);
    expect(other).toContain("Do the draft of line.");
    expect(other).not.toContain("of web");
  });

  it("s-b7d1 an extra document stops nothing", () => {
    const id = claimed("four");
    writeFileSync(join(home, "notes.md"), "# Notes\n\nextra\n");
    ok(["task", "write", id, "notes", "--file", join(home, "notes.md")], scout);
    expect(ok(["task", "show", id, "notes"])).toBe("# Notes\n\nextra\n");
    complete(id);
    expect(step(id)).toEqual(["code", "draft"]);
  });

  it("s-e25e a step the workflow no longer has", () => {
    const id = claimed("gone");
    complete(id);
    const path = join(repo, "flume/workspace/workflows/gone/workflow.yaml");
    const was = readFileSync(path, "utf8");
    writeFileSync(path, "steps:\n  one:\n  three: { needs: [one] }\n");
    const before = read(id, "task.yaml");
    for (const args of [
      ["step", id],
      ["step", "complete", id, "--comment", "x"],
    ]) {
      const said = no(["task", ...args], scout);
      expect(said).toContain("step two");
      expect(said).toContain("one, three");
    }
    expect(flume(["task", "step", id], scout).stdout).toContain("How gone works.");
    expect(flume(["task", "step", "complete", id, "--comment", "x"], scout).stdout).toBe("");
    expect(read(id, "task.yaml")).toBe(before);
    expect(show(id).step).toBe("two");
    ok(["task", "step", "go", id, "three"]);
    expect(step(id)).toEqual(["three", "one"]);
    writeFileSync(path, was);
  });

  it("s-f03a complete moves on, without the document being written", () => {
    const id = claimed("line");
    const moved = JSON.parse(complete(id, "--json"));
    expect(moved).toMatchObject({ ended: "draft", step: "ship", blocks: [] });
    expect(step(id)).toEqual(["ship", "draft"]);
    expect(history(id).map((h) => h.action)).toContain("step_complete");
  });

  it("s-059b a chosen next step", () => {
    const id = claimed("fork");
    complete(id, "--next", "specs");
    expect(step(id)).toEqual(["specs", "proposal"]);
    complete(id);
    expect(step(id)).toEqual(["design", "proposal specs"]);
    complete(id);
    expect(step(id)).toEqual(["tasks", "proposal specs design"]);
  });

  it("s-33da with no choice made it is the first in the file", () => {
    for (const id of [claimed("fork"), claimed("fork")]) {
      complete(id);
      expect(show(id).step).toBe("design");
    }
  });

  it("s-02f3 a step that cannot start is refused", () => {
    const id = claimed("fork");
    const go = (next: string) =>
      no(["task", "step", "complete", id, "--comment", "x", "--next", next], scout);
    const early = go("tasks");
    expect(early).toContain("waits for design, specs");
    expect(early).toContain("can start: design, specs");
    expect(go("none-such")).toContain("proposal, design, specs, tasks");
    expect(step(id)).toEqual(["proposal", ""]);
    complete(id, "--next", "specs");
    const one = go("tasks");
    expect(one).toContain("waits for design.");
    expect(one).toContain("can start: design");
    expect(step(id)).toEqual(["specs", "proposal"]);
  });

  it("s-f1f1 the workflow's text is not repeated", () => {
    const id = claimed("line");
    const moves = [
      [complete(id), "ship"],
      [back(id, "draft"), "draft"],
      [ok(["task", "step", "go", id, "ship"]), "ship"],
    ] as const;
    for (const [printed, at] of moves) {
      expect(printed).toMatch(new RegExp(`^Task ${id} is at step ${at} `));
      expect(printed).not.toContain("How line works.");
      expect(printed).not.toContain("<workflow");
    }
  });

  it("s-fd33 a workflow with no steps has none to end", () => {
    const id = claimed("plain");
    const before = read(id, "task.yaml");
    const said = [
      no(["task", "step", "complete", id, "--comment", "x"], scout),
      no(["task", "step", "back", id, "draft", "--comment", "x"], scout),
      no(["task", "step", "go", id, "draft"]),
    ];
    for (const s of said) expect(s).toContain(`flume task close ${id}`);
    expect(read(id, "task.yaml")).toBe(before);
    expect(comments(id)).toBe("");
  });

  it("s-69ca the step comment is added and headed by flume", () => {
    const id = claimed("line");
    ok(["task", "step", "complete", id, "--comment", "Wrote the body."], scout);
    expect(comments(id).match(/^## /gm)).toHaveLength(1);
    expect(comments(id)).toMatch(
      /## \d{4}-\d\d-\d\d \d\d:\d\d [+-]\d\d:\d\d, scout\n\nStep draft: complete\. Next: ship\.\n\nWrote the body\.\n$/,
    );
  });

  it("s-30a8 no comment, no end, except for the human", () => {
    const id = claimed("line");
    complete(id);
    const before = [read(id, "task.yaml"), comments(id), commits()];
    for (const who of [scout, unnamed])
      for (const more of [[], ["--comment", "  "]]) {
        expect(no(["task", "step", "complete", id, ...more], who)).toContain("--comment");
        expect(no(["task", "step", "back", id, "draft", ...more], who)).toContain("--comment");
      }
    expect([read(id, "task.yaml"), comments(id), commits()]).toEqual(before);
    ok(["task", "step", "back", id, "draft"]);
    ok(["task", "step", "complete", id]);
    expect(comments(id)).toMatch(/\n\nStep draft: complete\. Next: ship\.\n$/);
  });

  it("s-f00a the step says not to repeat a written document", () => {
    const text = ok(["task", "step", claimed("line")], scout);
    expect(text).toContain("say that it is written, do not repeat it");
  });

  it("s-3dea review sends the task back to code", () => {
    const id = claimed("four");
    complete(id);
    complete(id);
    expect(back(id, "code")).toContain("Do the code of four.");
    expect(step(id)).toEqual(["code", "draft"]);
    expect(history(id)).toContainEqual(
      expect.objectContaining({ action: "step_back", from: "review", to: "code" }),
    );
    expect(comments(id)).toContain("Step review: sent back. Next: code.");
  });

  it("s-093b a task goes back to any earlier step", () => {
    for (const [to, done] of [
      ["draft", ""],
      ["code", "draft"],
      ["review", "draft code"],
    ] as const) {
      const id = claimed("four");
      for (let i = 0; i < 3; i++) complete(id);
      expect(show(id).step).toBe("land");
      back(id, to);
      expect(step(id)).toEqual([to, done]);
    }
  });

  it("s-a8db round again", () => {
    const id = claimed("four");
    complete(id);
    for (let i = 0; i < 2; i++) {
      complete(id);
      back(id, "code");
    }
    expect(show(id).step).toBe("code");
    const moves = history(id)
      .filter((h) => h.action.startsWith("step_"))
      .map((h) => h.to);
    expect(moves).toEqual(["draft", "code", "review", "code", "review", "code"]);
  });

  it("s-7328 a branch that does not depend on the step stays", () => {
    const id = claimed("fork");
    for (let i = 0; i < 3; i++) complete(id);
    back(id, "design");
    expect(step(id)).toEqual(["design", "proposal specs"]);
  });

  it("s-46be only a complete step can be chosen", () => {
    const id = claimed("four");
    complete(id);
    for (const to of ["code", "review", "none-such"]) {
      const said = no(["task", "step", "back", id, to, "--comment", "x"], scout);
      expect(said).toContain(to === "none-such" ? "draft, code, review, land" : "chosen: draft");
    }
    expect(step(id)).toEqual(["code", "draft"]);
  });

  it("s-80b7 a step ends in one of two ways", () => {
    const said = no(["task", "step", "reject", claimed("line")], scout, 2);
    expect(said).toContain("flume task step complete");
    expect(said).toContain("flume task step back");
  });

  it("s-ce29 the human skips ahead", () => {
    const id = claimed("four");
    const moved = JSON.parse(ok(["task", "step", "go", id, "review", "--json"]));
    expect(moved.step).toBe("review");
    expect(step(id)).toEqual(["review", "draft code"]);
    expect(comments(id)).toBe("");
    expect(history(id).at(-1)).toMatchObject({ action: "step_go", from: "draft", to: "review" });
    complete(id);
    expect(show(id).step).toBe("land");
  });

  it("s-8dce agents cannot use step go", () => {
    const id = claimed("four");
    for (const who of [scout, unnamed])
      expect(no(["task", "step", "go", id, "land"], who)).toContain("only the human");
    expect(step(id)).toEqual(["draft", ""]);
  });

  it("s-3aaa completing the last step closes the task as done", () => {
    const id = claimed("fork");
    complete(id);
    complete(id);
    complete(id);
    expect(show(id)).toMatchObject({ state: "open", step: "tasks" });
    expect(complete(id)).toContain(`task ${id} is done`);
    expect(show(id)).toMatchObject({ state: "resolved", resolution: "done", step: "" });
    expect(comments(id)).toContain("Step tasks: complete. The task is done.");
    expect(no(["task", "step", id])).toContain("resolved");
  });

  it("s-4934 an agent cannot close early as done", () => {
    const [a, b, c] = [claimed("four"), claimed("four"), claimed("four")] as [
      string,
      string,
      string,
    ];
    for (const who of [scout, unnamed])
      expect(no(["task", "close", a], who)).toContain("draft, code, review, land");
    expect(show(a).state).toBe("open");
    ok(["task", "close", b, "--dropped", "not wanted"], scout);
    ok(["task", "close", c]);
    expect([show(b).resolution, show(c).resolution]).toEqual(["dropped", "done"]);
  });

  it("s-57e1 a task reopened after its last step", () => {
    const id = claimed("line");
    complete(id);
    complete(id);
    ok(["task", "reopen", id]);
    const said = no(["task", "step", id], scout);
    expect(said).toContain("flume task step back");
    expect(said).toContain("flume task step go");
    back(id, "ship");
    expect(step(id)).toEqual(["ship", "draft"]);
    expect(comments(id)).toContain("Task reopened: sent back. Next: ship.");
  });

  it("s-9ec0 the steps over HTTP", async () => {
    const id = add("line");
    const call = async (method: string, path: string, body?: unknown, by?: string) => {
      const r = await fetch(`${url}/api/tasks/${id}${path}`, {
        method,
        headers: { "content-type": "application/json", ...(by ? { "x-flume-agent": by } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: r.status, body: await r.json() };
    };
    await call("POST", "/assign", { assignee: "scout" });
    const got = await call("GET", "/step");
    expect(got.body).toMatchObject({ step: "draft", workflow: "line" });
    expect(got.body.instructions).toContain("Do the draft");
    expect(got.body.workflow_text).toBe("# line\n\nHow line works.\n");
    expect(got.body).not.toHaveProperty("problem");
    expect((await call("POST", "/step/complete", {}, "scout")).status).toBe(400);
    const before = commits();
    const done = await call("POST", "/step/complete", { comment: "x" }, "scout");
    expect(done).toMatchObject({ status: 200, body: { ended: "draft", step: "ship" } });
    expect(commits()).toBe(before + 1);
    const sent = await call("POST", "/step/back", { step: "draft", comment: "y" }, "scout");
    expect(sent.status).toBe(200);
    expect((await call("POST", "/step/go", { step: "ship" }, "scout")).status).toBe(400);
    const moved = await call("POST", "/step/go", { step: "ship" });
    expect(moved.status).toBe(200);
    for (const { body } of [done, sent, moved])
      for (const key of ["workflow_text", "problem"]) expect(body).not.toHaveProperty(key);
    expect((await call("POST", "/close", undefined, "scout")).status).toBe(409);
    await call("POST", "/step/complete", { comment: "z" }, "scout");
    await call("POST", "/reopen");
    expect(await call("GET", "/step")).toMatchObject({
      status: 200,
      body: {
        step: "",
        documents: [],
        workflow_text: "# line\n\nHow line works.\n",
        problem: expect.stringContaining("has no current step"),
      },
    });
  });
});
