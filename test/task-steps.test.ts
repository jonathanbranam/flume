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
import { tmpdir, userInfo } from "node:os";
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
};
const scout = { AGENT_NAME: "scout" };
const rook = { AGENT_NAME: "rook" };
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
/** flume.yaml: each project's default, and a project kinds with `kinds` beside the default line. */
const yaml = (over: Record<string, string> = {}, kinds = "{}") =>
  `dir: flume\nprojects:\n  kinds:\n    workflows: { default: [line], kinds: ${kinds} }\n${PROJECTS.map((p) => `  ${p}:\n    workflows: { default: [${over[p] ?? WORKFLOW[p] ?? p}] }\n`).join("")}`;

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
  // A workflow only project web has.
  file(
    "flume/projects/web/workflows/own/workflow.md",
    "---\nname: own\ndescription: x\n---\n\n# own\n",
  );
  file("flume/projects/web/workflows/own/workflow.yaml", "steps:\n  first:\n");
  file("flume/projects/web/workflows/own/instructions/first.md", "# first\n\nDo it.\n");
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

const setKinds = (kinds: string) => writeFileSync(join(repo, "flume.yaml"), yaml({}, kinds));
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
/** A new task held by scout at ship, with draft complete, so it can be sent back to draft. */
const atShip = () => {
  const id = claimed("line");
  complete(id);
  return id;
};
/** Who has the task: owner, assignee, agent and what it is lent for. */
const holder = (id: string) => {
  const t = show(id);
  return [t.owner, t.assignee, t.agent, t.asked_for];
};
/** Take fields out of a task's task.yaml, as a task whose file never had them. */
const without = (id: string, ...keys: string[]) => {
  const path = join(repo, show(id).path, "task.yaml");
  const lines = readFileSync(path, "utf8").split("\n");
  writeFileSync(path, lines.filter((l) => !keys.some((k) => l.startsWith(`${k}:`))).join("\n"));
};
/** As atShip, and then lent by scout to `to` for `what`. */
const lentAtShip = (to: string, what: string) => {
  const id = atShip();
  const alone = to === "human" ? ["--standalone", "Go?"] : [];
  ok(["task", "ask", id, to, "--for", what, ...alone], scout);
  return id;
};
/** An agent entry of project `of` in the temporary home. */
const agentOf = (name: string, of: string) => {
  mkdirSync(join(home, ".flume", "agents"), { recursive: true });
  writeFileSync(join(home, ".flume", "agents", `${name}.yaml`), `name: ${name}\nproject: ${of}\n`);
};
/** The history entries the last step back added. */
const lastBack = (id: string) => {
  const all = history(id);
  return all.slice(all.findLastIndex((h) => h.action === "step_back"));
};
/** Flume's line in the last comment. */
const headline = (id: string) =>
  comments(id)
    .split(/^## .*\n\n/m)
    .at(-1)
    ?.split("\n")[0];
const commits = () =>
  Number(execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: repo, env }).toString());
/** The ways to leave out the human's words. */
const NO_WORDS = [[], ["--consent", ""], ["--consent", "  "]];
/** A started task whose project does not have its workflow. */
const lost = () => {
  const id = add("web", "--workflow", "own");
  ok(["task", "claim", id], scout);
  ok(["task", "update", id, "project", "api"]);
  return id;
};
/** POST on a connection of its own: one kept open goes stale while the commands between run. */
const post = async (id: string, path: string, body: unknown, by: string) => {
  const r = await fetch(`${url}/api/tasks/${id}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-flume-agent": by, connection: "close" },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
};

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

  it("s-ee1e what the workflow came from is recorded", () => {
    setKinds("{ bug: four }");
    const bug = (...more: string[]) => add("kinds", "-k", "bug", ...more);
    const [claim, assign, held] = [bug(), bug(), bug("--assignee", "scout")];
    ok(["task", "claim", claim], scout);
    ok(["task", "assign", assign, "human"]);
    for (const id of [claim, assign, held]) {
      expect(show(id)).toMatchObject({ workflow: "four", step: "draft" });
      expect(read(id, "task.yaml")).toMatch(/^workflow_from: kind$/m);
      expect(history(id).map((h) => h.action)).toEqual(["create", "assign", "step_start"]);
    }
    const feature = claimed("kinds");
    expect(show(feature)).toMatchObject({ workflow: "line", step: "draft" });
    expect(read(feature, "task.yaml")).not.toContain("workflow_from");
  });

  it("s-574e a kind whose workflow has no steps", () => {
    setKinds("{ research: none }");
    const id = add("kinds", "-k", "research");
    ok(["task", "claim", id], scout);
    expect(show(id)).toMatchObject({ workflow: "none", step: "" });
    ok(["task", "close", id], scout);
    expect(show(id)).toMatchObject({ state: "resolved", resolution: "done" });
  });

  it("s-1517 the kind changes before the start", () => {
    setKinds("{ research: four, feature: move }");
    const id = add("kinds", "-k", "research");
    ok(["task", "update", id, "kind", "feature"]);
    ok(["task", "claim", id], scout);
    expect(show(id)).toMatchObject({ workflow: "move", step: "one" });
  });

  it("s-89ce the kind changes after the start", () => {
    setKinds("{ research: four, feature: move }");
    const id = add("kinds", "-k", "research");
    ok(["task", "claim", id], scout);
    complete(id);
    ok(["task", "update", id, "kind", "feature"]);
    ok(["task", "claim", id], scout);
    expect(show(id)).toMatchObject({
      kind: "feature",
      workflow: "four",
      step: "code",
      complete: ["draft"],
    });
  });

  /** Making the started task an epic is refused for whoever asks, and changes nothing. */
  const noEpic = (id: string, workflow: string, extra: NodeJS.ProcessEnv = {}) => {
    const before = state(id);
    const said = no(["task", "update", id, "kind", "epic"], extra);
    for (const text of [
      `task ${id} has started on workflow ${workflow}, so it cannot become an epic`,
      'flume task new "TITLE" -k epic --area AREA',
      `flume task close ${id} --dropped "REASON"`,
    ])
      expect(said).toContain(text);
    expect(state(id)).toEqual(before);
  };

  it("s-2a95 a started task is made an epic", () => {
    const id = claimed("four");
    complete(id);
    for (const who of [scout, unnamed, {}]) noEpic(id, "four", who);
    ok(["task", "close", id, "--dropped", "not needed"]);
    expect(show(id).state).toBe("resolved");
    noEpic(id, "four");
  });

  it("s-be7a a started task without steps is made an epic", () => {
    noEpic(claimed("plain"), "standard", scout);
  });

  it("s-633fd a task that has not started becomes an epic", () => {
    for (const id of [add("four"), add("four", "--workflow", "move")]) {
      ok(["task", "update", id, "kind", "epic"], scout);
      expect(read(id, "task.yaml")).toMatch(/^kind: epic$/m);
    }
  });

  it("s-e097 an epic that records a workflow is made an epic again", () => {
    const id = add("four", "-k", "epic", "--slug", "old");
    const path = `${show(id).path}/task.yaml`;
    writeFileSync(join(repo, path), `${read(id, "task.yaml").trimEnd()}\nworkflow: four\n`);
    execFileSync("git", ["commit", "-qm", "an old epic", "--", path], { cwd: repo, env });
    ok(["task", "update", id, "kind", "epic"], scout);
    expect(read(id, "task.yaml")).toMatch(/^kind: epic$/m);
    expect(read(id, "task.yaml")).toMatch(/^workflow: four$/m);
  });

  it("s-0c35 the configuration changes after the start", () => {
    const research = () => {
      const id = add("kinds", "-k", "research");
      ok(["task", "claim", id], scout);
      return id;
    };
    setKinds("{ research: four }");
    const first = research();
    setKinds("{ research: move }");
    const second = research();
    ok(["task", "claim", first], scout);
    expect(show(first)).toMatchObject({ workflow: "four", step: "draft" });
    expect(show(second)).toMatchObject({ workflow: "move", step: "one" });
  });

  /** The last entry of the history for the field workflow. */
  const change = (id: string) => history(id).findLast((h) => h.field === "workflow");
  /** What must stay as it is when a command on the task is refused. */
  const state = (id: string) => [read(id, "task.yaml"), comments(id), history(id), commits()];

  it("s-cffb a workflow for one task", () => {
    setKinds("{ bug: four }");
    const chosen = add("kinds", "-k", "bug", "--workflow", "move");
    const other = add("kinds", "-k", "bug");
    expect(read(chosen, "task.yaml")).toMatch(/^chosen_workflow: move$/m);
    for (const id of [chosen, other]) ok(["task", "claim", id], scout);
    expect(show(chosen)).toMatchObject({ workflow: "move", step: "one" });
    expect(read(chosen, "task.yaml")).toMatch(/^workflow_from: task$/m);
    expect(read(chosen, "task.yaml")).not.toContain("chosen_workflow");
    expect(show(other).workflow).toBe("four");
  });

  it("s-f8ac an agent chooses before the start", () => {
    setKinds("{}");
    const first = ok(
      ["task", "new", "--area", "misc", "--project", "kinds", "Work", "--workflow", "move"],
      scout,
    ).trim();
    const second = add("kinds");
    const before = commits();
    ok(["task", "update", second, "workflow", "four"], scout);
    expect(commits()).toBe(before + 1);
    expect(change(second)).toMatchObject({ by: "scout", action: "update", from: "", to: "four" });
    // The same choice again changes nothing.
    ok(["task", "update", second, "workflow", "four"], scout);
    expect(commits()).toBe(before + 1);
    for (const id of [first, second]) ok(["task", "claim", id], scout);
    expect([show(first).workflow, show(second).workflow]).toEqual(["move", "four"]);
  });

  it("s-8de7 a choice is removed", () => {
    setKinds("{ bug: four }");
    const id = add("kinds", "-k", "bug", "--workflow", "move");
    ok(["task", "update", id, "workflow", ""], scout);
    expect(read(id, "task.yaml")).not.toContain("workflow");
    expect(change(id)).toMatchObject({ from: "move", to: "" });
    ok(["task", "claim", id], scout);
    expect(show(id).workflow).toBe("four");
  });

  it("s-dde5 chosen and held at once", () => {
    setKinds("{}");
    const id = add("kinds", "--workflow", "four", "--assignee", "scout");
    expect(show(id)).toMatchObject({ workflow: "four", step: "draft", assignee: "scout" });
    expect(read(id, "task.yaml")).toMatch(/^workflow_from: task$/m);
    expect(read(id, "task.yaml")).not.toContain("chosen_workflow");
  });

  it("s-3f1c choices that are refused", () => {
    setKinds("{}");
    const id = add("kinds");
    const epic = add("kinds", "-k", "epic", "--slug", "refused");
    const closed = add("kinds");
    ok(["task", "close", closed]);
    const before = [id, epic, closed].map(state);
    const tasks = ok(["task", "list", "--all-projects", "--all"]);
    const create = ["task", "new", "--area", "misc", "--project", "kinds", "--workflow"];
    for (const args of [
      [...create, "nope", "Work"],
      ["task", "update", id, "workflow", "nope"],
    ]) {
      expect(no(args)).toMatch(/nope.*standard, light, none, .*four/);
    }
    expect(no([...create, "four", "-k", "epic", "Big"])).toContain("an epic has no workflow");
    expect(no(["task", "update", epic, "workflow", "four"])).toContain("an epic has no workflow");
    expect(no(["task", "update", closed, "workflow", "four"])).toContain("resolved");
    expect([id, epic, closed].map(state)).toEqual(before);
    expect(ok(["task", "list", "--all-projects", "--all"])).toBe(tasks);
  });

  it("s-86ee moved before the start", () => {
    const id = add("web", "--workflow", "own");
    ok(["task", "update", id, "project", "api"]);
    const r = flume(["task", "claim", id], scout);
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain("own");
    expect(r.stderr).toContain(`flume task update ${id} workflow NAME`);
    expect(show(id)).toMatchObject({ assignee: "", workflow: "" });
    ok(["task", "update", id, "workflow", "four"]);
    ok(["task", "claim", id], scout);
    expect(show(id)).toMatchObject({ workflow: "four", step: "draft" });
  });

  it("s-536f an agent without consent", () => {
    const id = claimed("four");
    complete(id);
    const before = state(id);
    for (const who of [scout, unnamed])
      for (const more of [[], ["--consent", ""], ["--consent", "  "]]) {
        const said = no(["task", "update", id, "workflow", "move", ...more], who);
        expect(said).toContain("only with the human's approval");
        expect(said).toContain(`flume task update ${id} workflow move --consent "TEXT"`);
      }
    expect(state(id)).toEqual(before);
  });

  it("s-b74d an agent with the human's consent", () => {
    const id = claimed("four");
    writeFileSync(join(home, "design.md"), "# Design\n\nkept\n");
    ok(["task", "write", id, "design", "--file", join(home, "design.md")], scout);
    complete(id);
    const before = commits();
    ok(["task", "update", id, "workflow", "move", "--consent", "Yes, use move."], scout);
    expect(commits()).toBe(before + 1);
    expect(show(id)).toMatchObject({ workflow: "move", step: "one", complete: [] });
    expect(read(id, "task.yaml")).toMatch(/^workflow_from: task$/m);
    expect(ok(["task", "show", id, "design"])).toContain("kept");
    expect(comments(id)).toMatch(
      /, scout\n\nWorkflow changed from four \(step code; complete: draft\) to move, with the human's consent\. Next: one\.\n\nYes, use move\.\n$/,
    );
    expect(history(id).slice(-3)).toMatchObject([
      { by: "scout", action: "update", field: "workflow", from: "four", to: "move" },
      { by: "scout", action: "comment" },
      { by: "scout", action: "step_start", to: "one" },
    ]);
    complete(id);
    expect(step(id)).toEqual(["two", "one"]);
  });

  it("s-b888 the human changes it after the start", () => {
    const id = claimed("four");
    ok(["task", "update", id, "workflow", "move"]);
    expect(show(id)).toMatchObject({ workflow: "move", step: "one" });
    expect(comments(id)).toBe("");
  });

  it("s-4f6e a change to a workflow without steps", () => {
    const id = claimed("four");
    complete(id);
    ok(["task", "update", id, "workflow", "none"]);
    expect(show(id).workflow).toBe("none");
    expect(read(id, "task.yaml")).not.toMatch(/^(step|complete):/m);
    expect(history(id).at(-1)).toMatchObject({ action: "update", from: "four", to: "none" });
    // And back to one with steps: the comment names no step it was at.
    ok(["task", "update", id, "workflow", "move", "--consent", "Yes."], scout);
    expect(comments(id)).toContain("Workflow changed from none to move, with the human's consent.");
  });

  it("s-f870 changes that are refused", () => {
    const [started, fresh] = [claimed("four"), add("four")];
    const before = [started, fresh].map(state);
    for (const [name, says] of [
      ["", "has started"],
      ["four", "follows workflow four already"],
      ["nope", "no workflow 'nope'"],
    ] as const)
      expect(no(["task", "update", started, "workflow", name, "--consent", "x"])).toContain(says);
    const early = no(["task", "update", fresh, "workflow", "move", "--consent", "x"]);
    expect(early).toContain("has not started");
    no(["task", "update", started, "title", "Other", "--consent", "x"], {}, 2);
    expect([started, fresh].map(state)).toEqual(before);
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
    expect(r.stderr).toContain(`flume task update ${id} workflow NAME`);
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

  it("s-191e the sender holds it", () => {
    const id = atShip();
    const before = commits();
    back(id, "draft", rook);
    expect(commits()).toBe(before + 1);
    expect(holder(id)).toEqual(["rook", "rook", "rook", ""]);
    expect(lastBack(id)).toMatchObject([
      { action: "step_back", by: "rook" },
      { action: "assign", by: "rook", field: "assignee", from: "scout", to: "rook" },
      { action: "comment", by: "rook" },
    ]);
    ok(["task", "assign", id, "heron"], rook);
    expect(holder(id)).toEqual(["heron", "heron", "heron", ""]);
  });

  it("s-9b43 sending back one's own task", () => {
    const id = atShip();
    back(id, "draft");
    expect(holder(id)).toEqual(["scout", "scout", "scout", ""]);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
  });

  it("s-a173 the human sends it back", () => {
    const id = atShip();
    back(id, "draft", {});
    expect(holder(id)).toEqual(["scout", "scout", "scout", ""]);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
  });

  it("s-5a61 a task nobody holds stays so", () => {
    const id = atShip();
    without(id, "owner", "assignee");
    back(id, "draft", rook);
    expect(holder(id)).toEqual(["", "", "scout", ""]);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
  });

  it("s-3c5b an open question stays", () => {
    const id = lentAtShip("human", "decision");
    back(id, "draft", rook);
    expect(holder(id)).toEqual(["rook", "human", "rook", "decision"]);
    expect(lastBack(id)).toMatchObject([
      { action: "step_back" },
      { action: "assign", by: "rook", field: "owner", from: "scout", to: "rook" },
      { action: "comment" },
    ]);
    expect(headline(id)).toBe(
      "Step ship: sent back. Next: draft. Owned by rook, no longer by scout; still lent to human for decision.",
    );
    ok(["task", "return", id, "--answer", "approved", "go"]);
    expect(holder(id)).toEqual(["rook", "rook", "rook", ""]);
  });

  it("s-6357 an open question on a task with no owner", () => {
    const id = lentAtShip("human", "decision");
    without(id, "owner");
    back(id, "draft", rook);
    expect(holder(id)).toEqual(["rook", "human", "rook", "decision"]);
    expect(lastBack(id)[1]).toMatchObject({
      action: "assign",
      field: "owner",
      from: "",
      to: "rook",
    });
    expect(headline(id)).toBe(
      "Step ship: sent back. Next: draft. Owned by rook; still lent to human for decision.",
    );
  });

  it("s-74df the owner sends back its task with an open question", () => {
    const id = lentAtShip("human", "decision");
    back(id, "draft");
    expect(holder(id)).toEqual(["scout", "human", "scout", "decision"]);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
    expect(headline(id)).toBe("Step ship: sent back. Next: draft.");
  });

  it("s-339c a third agent ends a loan to an agent", () => {
    const id = lentAtShip("heron", "review");
    back(id, "draft", rook);
    expect(holder(id)).toEqual(["rook", "rook", "rook", ""]);
    expect(lastBack(id)[1]).toMatchObject({
      action: "assign",
      field: "assignee",
      from: "heron",
      to: "rook",
    });
  });

  it("s-487a the owner ends its loan to an agent", () => {
    const id = lentAtShip("heron", "review");
    back(id, "draft");
    expect(holder(id)).toEqual(["scout", "scout", "scout", ""]);
    expect(lastBack(id)[1]).toMatchObject({
      action: "assign",
      field: "assignee",
      from: "heron",
      to: "scout",
    });
  });

  it("s-f153 the agent a task is lent to sends it back", () => {
    const id = lentAtShip("rook", "review");
    const before = holder(id);
    back(id, "draft", rook);
    expect(holder(id)).toEqual(before);
    expect(before).toEqual(["scout", "rook", "scout", "review"]);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
    ok(["task", "return", id, "two findings"], rook);
    expect(holder(id)).toEqual(["scout", "scout", "scout", ""]);
  });

  it("s-6147 the human sends back a lent task", () => {
    for (const id of [lentAtShip("rook", "review"), lentAtShip("human", "decision")]) {
      const before = holder(id);
      back(id, "draft", {});
      expect(show(id).step).toBe("draft");
      expect(holder(id)).toEqual(before);
      expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
    }
  });

  it("s-bd3f a task that the human holds", () => {
    const id = atShip();
    ok(["task", "assign", id, "human"]);
    const before = holder(id);
    const json = ok(["task", "step", "back", id, "draft", "--comment", "x", "--json"], rook);
    expect(JSON.parse(json)).toMatchObject({ step: "draft", holder: "" });
    expect(holder(id)).toEqual(before);
    expect(before.slice(0, 2)).toEqual(["human", "human"]);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
    expect(headline(id)).toBe("Step ship: sent back. Next: draft.");
  });

  /** The human's own task, lent to `to`: rook sends it back, nothing about who has it changes, and `to` returns it. */
  const staysTheHumans = (to: string, as: NodeJS.ProcessEnv) => {
    const id = atShip();
    ok(["task", "assign", id, "human"]);
    ok(["task", "ask", id, to, "--for", "review"]);
    const before = holder(id);
    expect([before[0], before[1], before[3]]).toEqual(["human", to, "review"]);
    const json = ok(["task", "step", "back", id, "draft", "--comment", "x", "--json"], rook);
    expect(JSON.parse(json)).toMatchObject({ step: "draft", holder: "" });
    expect(holder(id)).toEqual(before);
    expect(lastBack(id).map((h) => h.action)).toEqual(["step_back", "comment"]);
    expect(headline(id)).toBe("Step ship: sent back. Next: draft.");
    const answer = to === "human" ? ["--answer", "approved"] : [];
    ok(["task", "return", id, ...answer, "two findings"], as);
    const after = holder(id);
    expect([after[0], after[1], after[3]]).toEqual(["human", "human", ""]);
  };

  it("s-2ff7 a task that the human has lent to an agent", () => {
    staysTheHumans("heron", { AGENT_NAME: "heron" });
  });

  it("s-f6eb a task that the human has lent to themselves", () => {
    staysTheHumans("human", {});
  });

  it("s-2945 sending back across projects is refused", () => {
    agentOf("stray", "web");
    for (const id of [atShip(), lentAtShip("human", "decision")]) {
      const files = () => ["task.yaml", "comments.md", "history.jsonl"].map((f) => read(id, f));
      const before = [files(), commits()];
      const args = ["task", "step", "back", id, "draft", "--comment", "x"];
      const said = no(args, { AGENT_NAME: "stray" });
      for (const text of ["in project line", "in project web", "flume agent --project line"])
        expect(said).toContain(text);
      expect([files(), commits()]).toEqual(before);
    }
  });

  it("s-0c52 an agent of another project sends back a task nobody holds", () => {
    agentOf("stray", "web");
    const id = atShip();
    without(id, "owner", "assignee");
    back(id, "draft", { AGENT_NAME: "stray" });
    expect(show(id).step).toBe("draft");
    expect(holder(id)).toEqual(["", "", "scout", ""]);
  });

  it("s-4731 an agent of another project sends back a task that the human has lent", () => {
    agentOf("stray", "web");
    const id = atShip();
    ok(["task", "assign", id, "human"]);
    ok(["task", "ask", id, "heron", "--for", "review"]);
    const before = holder(id);
    back(id, "draft", { AGENT_NAME: "stray" });
    expect(show(id).step).toBe("draft");
    expect(holder(id)).toEqual(before);
  });

  it("s-fd7a the comment names the new holder", () => {
    const [other, own] = [atShip(), atShip()];
    const sentence = "Held by rook, no longer by scout.";
    expect(back(other, "draft", rook).trimEnd().split("\n").at(-1)).toBe(sentence);
    expect(headline(other)).toBe(`Step ship: sent back. Next: draft. ${sentence}`);
    expect(back(own, "draft")).not.toContain("Held by");
    expect(headline(own)).toBe("Step ship: sent back. Next: draft.");
  });

  it("s-1cca the reply names the new holder", async () => {
    const post = async (id: string, what: string, body: unknown, by: string) => {
      const r = await fetch(`${url}/api/tasks/${id}/step/${what}`, {
        method: "POST",
        // Not kept open: the commands of later tests block this process until the daemon has closed it.
        headers: { "content-type": "application/json", "x-flume-agent": by, connection: "close" },
        body: JSON.stringify(body),
      });
      return r.json();
    };
    const [other, own] = [atShip(), atShip()];
    const to = { step: "draft", comment: "again" };
    expect(await post(other, "back", to, "rook")).toMatchObject({
      holder: "Held by rook, no longer by scout.",
    });
    expect(await post(own, "back", to, "scout")).toMatchObject({ holder: "" });
    expect(await post(other, "complete", { comment: "x" }, "rook")).not.toHaveProperty("holder");
    const json = ok(["task", "step", "back", other, "draft", "--comment", "x", "--json"], scout);
    expect(JSON.parse(json).holder).toBe("Held by scout, no longer by rook.");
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

  it("s-8dce step go without the human's words", () => {
    const id = claimed("four");
    const before = state(id);
    for (const who of [scout, unnamed])
      for (const more of NO_WORDS) {
        const said = no(["task", "step", "go", id, "land", ...more], who);
        expect(said).toContain("only with the human's approval");
        expect(said).toContain(`flume task step go ${id} land --consent "TEXT"`);
      }
    expect(state(id)).toEqual(before);
  });

  it("s-f427 an agent puts a task at any step for the human", () => {
    const id = claimed("four");
    complete(id);
    ok(["task", "ask", id, "human", "--for", "decision", "--standalone", "Go?"], scout);
    const had = comments(id);
    const before = commits();
    ok(["task", "step", "go", id, "land", "--consent", "Yes, land it.\n"], rook);
    expect(commits()).toBe(before + 1);
    expect(step(id)).toEqual(["land", "draft code review"]);
    expect(show(id)).toMatchObject({ owner: "scout", assignee: "human", asked_for: "decision" });
    expect(comments(id).startsWith(had.trimEnd())).toBe(true);
    expect(comments(id).slice(had.trimEnd().length)).toMatch(
      /^\n\n## [^\n]*, rook\n\nStep changed from code \(complete: draft\) to land, with the human's consent\.\n\nYes, land it\.\n$/,
    );
    expect(history(id).slice(-2)).toMatchObject([
      { by: "rook", action: "step_go", from: "code", to: "land" },
      { by: "rook", action: "comment" },
    ]);
  });

  it("s-18a7 an agent moves a reopened task for the human", () => {
    const id = claimed("line");
    complete(id);
    complete(id);
    ok(["task", "reopen", id]);
    ok(["task", "step", "go", id, "ship", "--consent", "Ship again."], scout);
    expect(step(id)).toEqual(["ship", "draft"]);
    expect(comments(id)).toContain(
      "Step changed from none (complete: draft, ship) to ship, with the human's consent.\n\nShip again.\n",
    );
  });

  it("s-85ca the human gives words for a move", () => {
    const [a, b] = [claimed("four"), claimed("four")];
    ok(["task", "step", "go", a, "code", "--consent", "Skip the draft."]);
    ok(["task", "step", "go", b, "code", "--consent", "  "]);
    expect([step(a), step(b)]).toEqual([
      ["code", "draft"],
      ["code", "draft"],
    ]);
    expect(comments(a)).toContain(
      `, ${userInfo().username}\n\nStep changed from draft to code, with the human's consent.\n\nSkip the draft.\n`,
    );
    expect(history(a).slice(-2)).toMatchObject([
      { by: "human", action: "step_go" },
      { by: "human", action: "comment" },
    ]);
    expect(comments(b)).toBe("");
    expect(history(b).at(-1)).toMatchObject({ by: "human", action: "step_go" });
  });

  it("s-3859 a move that cannot be made is refused first", () => {
    const [open, closed] = [claimed("four"), claimed("four")];
    ok(["task", "close", closed]);
    const before = [open, closed].map(state);
    for (const [id, to, says] of [
      [open, "nope", "has no step 'nope'"],
      [closed, "code", "is resolved"],
    ] as const) {
      const said = no(["task", "step", "go", id, to], scout);
      expect(said).toContain(says);
      expect(said).toBe(no(["task", "step", "go", id, to]));
    }
    expect([open, closed].map(state)).toEqual(before);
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
    const before = state(a);
    for (const who of [scout, unnamed])
      for (const more of NO_WORDS) {
        const said = no(["task", "close", a, ...more], who);
        for (const text of [
          "draft, code, review, land",
          `flume task step complete ${a}`,
          `flume task close ${a} --dropped REASON`,
          `flume task close ${a} --consent "TEXT"`,
        ])
          expect(said).toContain(text);
      }
    expect(state(a)).toEqual(before);
    ok(["task", "close", b, "--dropped", "not wanted"], scout);
    ok(["task", "close", c]);
    expect([show(b).resolution, show(c).resolution]).toEqual(["dropped", "done"]);
  });

  it("s-2721 an agent closes a task early for the human", () => {
    const id = claimed("four");
    complete(id);
    const had = comments(id);
    const before = commits();
    ok(["task", "close", id, "--consent", "Close it, the rest is not needed."], rook);
    expect(commits()).toBe(before + 1);
    expect(show(id)).toMatchObject({ state: "resolved", resolution: "done" });
    expect(comments(id).slice(had.trimEnd().length)).toMatch(
      /^\n\n## [^\n]*, rook\n\nClosed as done, with the human's consent\. Steps left: code, review, land\.\n\nClose it, the rest is not needed\.\n$/,
    );
    expect(history(id).slice(-2)).toMatchObject([
      { by: "rook", action: "comment" },
      { by: "rook", action: "close", resolution: "done" },
    ]);
  });

  it("s-9afb the human gives words for a close", () => {
    const [a, b] = [claimed("line"), claimed("line")];
    ok(["task", "close", a, "--consent", "Enough."]);
    ok(["task", "close", b, "--consent", " "]);
    expect([show(a).resolution, show(b).resolution]).toEqual(["done", "done"]);
    expect(comments(a)).toContain(
      `, ${userInfo().username}\n\nClosed as done, with the human's consent. Steps left: draft, ship.\n\nEnough.\n`,
    );
    expect(comments(b)).toBe("");
  });

  it("s-05c7 consent where none is needed", () => {
    const fresh = add("four");
    const plain = add("four", "--workflow", "none");
    ok(["task", "claim", plain], scout);
    const again = claimed("line");
    complete(again);
    complete(again);
    ok(["task", "reopen", again]);
    const epic = add("four", "-k", "epic");
    const parent = add("four", "-k", "epic");
    ok(["task", "new", "--project", "four", "--parent", parent, "Child"]);
    const closed = claimed("line");
    ok(["task", "close", closed]);
    const all = [fresh, plain, again, epic, parent, closed];
    const before = all.map(state);
    for (const who of [scout, {}])
      for (const text of ["Yes.", " "]) {
        for (const id of [fresh, plain, again, epic])
          expect(no(["task", "close", id, "--consent", text], who)).toContain(
            "closing it needs no consent. Leave out --consent",
          );
        for (const id of [parent, closed])
          expect(no(["task", "close", id, "--consent", text], who)).toBe(
            no(["task", "close", id], who),
          );
      }
    expect(all.map(state)).toEqual(before);
  });

  it("s-e410 the project does not have the workflow", () => {
    const id = add("web", "--workflow", "own");
    ok(["task", "claim", id], scout);
    ok(["task", "update", id, "project", "api"]);
    expect(show(id)).toMatchObject({ project: "api", workflow: "own", step: "first" });
    const said = no(["task", "close", id], scout);
    expect(said).toContain("workflow own");
    expect(said).toContain(`flume task update ${id} workflow NAME`);
    expect(said.trimEnd().endsWith(`flume task close ${id} --consent "TEXT"`)).toBe(true);
    expect(show(id).state).toBe("open");
    ok(["task", "update", id, "workflow", "line", "--consent", "Yes."], scout);
    expect(show(id)).toMatchObject({ workflow: "line", step: "draft" });
  });

  it("s-cd06 closing with the workflow gone", () => {
    const [a, b] = [lost(), lost()];
    ok(["task", "close", a, "--consent", "Close it."], scout);
    ok(["task", "close", b]);
    expect([show(a).resolution, show(b).resolution]).toEqual(["done", "done"]);
    expect(comments(a)).toMatch(
      /, scout\n\nClosed as done, with the human's consent\. Steps left: not known, as its project does not have workflow own\.\n\nClose it\.\n$/,
    );
    expect(comments(b)).toBe("");
  });

  it("s-57e1 a task reopened after its last step", () => {
    const id = claimed("line");
    complete(id);
    complete(id);
    ok(["task", "reopen", id]);
    const said = no(["task", "step", id], scout);
    expect(said).toContain("flume task step back");
    expect(said).toContain(`flume task step go ${id} STEP`);
    expect(said).toContain('--consent "TEXT"');
    back(id, "ship");
    expect(step(id)).toEqual(["ship", "draft"]);
    expect(comments(id)).toContain("Task reopened: sent back. Next: ship.");
  });

  it("s-29a7 the help of step go", () => {
    const go = ok(["task", "step", "go", "--help"]).replace(/\s+/g, " ");
    for (const text of ["--consent <text>", "the human's words", "who recorded them"])
      expect(go).toContain(text);
    for (const help of [go, ok(["task", "step", "--help"]), ok(["task", "--help"])])
      expect(help).not.toMatch(/only the human|\(the human\)/i);
  });

  it("s-05d6 a move with consent over HTTP", async () => {
    const id = claimed("line");
    const before = state(id);
    for (const consent of [undefined, 7])
      expect((await post(id, "/step/go", { step: "ship", consent }, "scout")).status).toBe(400);
    expect(state(id)).toEqual(before);
    const count = commits();
    const moved = await post(id, "/step/go", { step: "ship", consent: "Yes." }, "scout");
    expect(moved).toMatchObject({ status: 200, body: { ended: "draft", step: "ship" } });
    expect(commits()).toBe(count + 1);
  });

  it("s-6cf9 close with consent over HTTP", async () => {
    const [id, fresh, gone] = [claimed("line"), add("line"), lost()];
    const all = [id, fresh, gone];
    const before = all.map(state);
    const text = "Yes.";
    for (const [task, body, status] of [
      [id, {}, 409],
      [id, { consent: 7 }, 400],
      [id, { consent: text, dropped: "no" }, 400],
      [id, { consent: text, unblock: "yes" }, 400],
      [fresh, { consent: text }, 400],
      [gone, {}, 400],
    ] as const)
      expect((await post(task, "/close", body, "scout")).status).toBe(status);
    expect(all.map(state)).toEqual(before);
    const count = commits();
    const closed = await post(id, "/close", { consent: text }, "scout");
    expect(closed).toMatchObject({ status: 200, body: { state: "resolved" } });
    expect(commits()).toBe(count + 1);
    expect(comments(id)).toMatch(/, scout\n\nClosed as done,/);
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
