// fl-ecce: the daemon pushes the tasks repo. Every remote here is a bare repository in a temporary
// folder; the FLUME_TEST_PUSH_* variables shorten the times.
import { type ChildProcess, spawn } from "node:child_process";
import { chmodSync, existsSync, readFileSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { standIns } from "./count-work.ts";
import { bin, currentForm, git, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const made = sandbox("flume-push-");
const top = made.top;
// The human's own shell: no agent.
const env: NodeJS.ProcessEnv = made.env;
const agent = { ...env, AGENT_NAME: "scout" };

const daemons: ChildProcess[] = [];
afterEach(async () => {
  for (const d of daemons.splice(0)) await stop(d);
});
afterAll(() => rmSync(top, { recursive: true, force: true }));

interface Served {
  child: ChildProcess;
  url: string;
  errors: () => string;
}

/** `flume serve` in `ws`, looking every `interval` ms. */
async function serve(ws: string, interval = 100, extra: NodeJS.ProcessEnv = {}): Promise<Served> {
  const child = spawn("node", [bin, "serve"], {
    cwd: ws,
    env: { ...env, FLUME_TEST_PUSH_INTERVAL_MS: String(interval), ...extra },
    stdio: ["ignore", "pipe", "pipe"],
  });
  daemons.push(child);
  let errors = "";
  child.stderr?.on("data", (d) => {
    errors += String(d);
  });
  return { child, url: await serveAddress(child), errors: () => errors };
}

async function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const gone = new Promise((r) => child.once("exit", r));
  child.kill("SIGTERM");
  await gone;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(what: string, f: () => boolean): Promise<void> {
  for (let i = 0; i < 400; i++) {
    if (f()) return;
    await sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

interface Made {
  ws: string;
  tasks: string;
  remote: string;
}

let n = 0;
/** A workspace with a tasks repo on `branch` and, beside it, the bare repository that is its origin. */
function workspace(o: { branch?: string; yaml?: string; config?: string } = {}): Made {
  const dir = join(top, `w${++n}`);
  const ws = join(dir, "ws");
  const tasks = join(ws, "tasks");
  const remote = join(dir, "remote.git");
  const branch = o.branch ?? "main";
  write(ws, { ".flume/config.yaml": `root: tasks\n${o.config ?? ""}` });
  repo(tasks, { "flume.yaml": `dir: flume\n${o.yaml ?? ""}` });
  currentForm(tasks);
  git(tasks, "branch", "-M", branch);
  git(dir, "init", "-q", "--bare", "-b", branch, remote);
  git(tasks, "remote", "add", "origin", remote);
  git(tasks, "push", "-q", "origin", branch);
  return { ws, tasks, remote };
}

const head = (dir: string, branch = "main") => git(dir, "rev-parse", `refs/heads/${branch}`);
const refs = (dir: string) => git(dir, "for-each-ref", "--format=%(refname) %(objectname)");
const synced =
  (w: Made, branch = "main") =>
  () =>
    head(w.remote, branch) === head(w.tasks, branch);

function ok(cwd: string, ...args: string[]) {
  const r = run(env, cwd, args);
  expect(r.status, `${args.join(" ")}: ${r.stderr}`).toBe(0);
  return r;
}
const newTask = (w: Made, title = "a task") => ok(w.ws, "task", "new", title, "--area", "misc");
const pushStatus = (w: Made) => JSON.parse(ok(w.ws, "status", "--json").stdout).push;
/** A command of the human's that needs no daemon. */
const command = (w: Made, e = env) => run(e, w.ws, ["project", "list"]);
const warnings = (text: string) => text.split("\n").filter((l) => l.includes("warning:"));

/** A commit on the remote that the tasks repo lacks, made from another clone. */
function elsewhere(w: Made): void {
  const other = join(w.ws, "..", "other");
  git(top, "clone", "-q", w.remote, other);
  write(other, { "elsewhere.txt": "x\n" });
  git(other, "add", "-A");
  git(other, "-c", "user.name=o", "-c", "user.email=o@example.com", "commit", "-qm", "elsewhere");
  git(other, "push", "-q", "origin", "main");
}

describe("the daemon pushes the tasks repo", () => {
  it("s-4d3e several changes go in one push", async () => {
    const w = workspace();
    const log = join(w.ws, "..", "pushes");
    const hook = join(w.remote, "hooks", "post-receive");
    write(w.remote, { "hooks/post-receive": `#!/bin/sh\necho push >> '${log}'\n` });
    chmodSync(hook, 0o755);
    const d = await serve(w.ws, 3000);
    for (const title of ["one", "two", "three"]) {
      const r = await fetch(`${d.url}/api/tasks`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title, area: "misc" }),
      });
      expect(r.status).toBe(201);
    }
    await until("the push", synced(w));
    expect(git(w.remote, "log", "--format=%s").match(/create/g)).toHaveLength(3);
    expect(readFileSync(log, "utf8")).toBe("push\n");
  });

  it("s-f1fc a look with nothing to push starts few processes", async () => {
    for (const agents of [1, 20]) {
      const w = workspace();
      const home = join(w.ws, "..", "home");
      const at = "2026-01-01T00:00:00.000Z";
      for (let i = 0; i < agents; i++)
        write(home, {
          [`.flume/agents/a${i}.yaml`]: `name: a${i}\nproject: ""\nrole: ""\npane: ""\nfolder: ${w.ws}\ncreated: ${at}\nlast_launch: ${at}\n`,
        });
      const processes = standIns(join(w.ws, "..", "work"));
      // The one look at the start.
      await serve(w.ws, 3_600_000, { PATH: processes.path, HOME: home });
      await until("the look", () => processes.calls().some((c) => c.includes("rev-list")));
      await sleep(500);
      // Serve's own start asks for the version and looks at the repo's form.
      const look = processes.calls().filter((c) => !/ (rev-parse|status) /.test(c));
      expect(look.length, look.join()).toBe(4);
    }
  });

  it("s-e772 a setting flume cannot read pushes nothing", async () => {
    const configs = [
      "push_tasks_repo: no\n",
      "push_tasks_repo: off\n",
      "push_tasks_repo: false\nbroken: [\n",
    ];
    for (const config of configs) {
      const w = workspace({ config });
      const before = refs(w.remote);
      const d = await serve(w.ws);
      newTask(w);
      await sleep(300);
      expect(refs(w.remote), config).toBe(before);
      expect(pushStatus(w).state, config).toBe("off");
      expect(ok(w.ws, "status").stdout).toMatch(/^push off: .*config\.yaml/m);
      await stop(d.child);
    }
  });

  it("s-93bd conflict markers in flume.yaml", async () => {
    const w = workspace();
    await serve(w.ws);
    write(w.tasks, {
      "flume.yaml": "<<<<<<< HEAD\ndir: flume\n=======\ndir: other\n>>>>>>> theirs\n",
    });
    const status = ok(w.ws, "status");
    expect(status.stdout).toContain("running");
    expect(status.stdout).toMatch(/^push .*flume\.yaml/m);
    expect(pushStatus(w).state).toBe("flume_yaml");
    const warned = command(w);
    expect(warnings(warned.stderr).join("\n")).toMatch(/not being pushed: .*flume\.yaml/);
  });

  it("s-a71c commits made while the daemon was stopped", async () => {
    const w = workspace();
    write(w.tasks, { "note.md": "by hand\n" });
    git(w.tasks, "add", "-A");
    git(w.tasks, "commit", "-qm", "by hand");
    write(w.tasks, { "open.md": "not committed\n" });
    // The interval of 5 minutes: only the look at the start can have pushed.
    await serve(w.ws, 300_000);
    await until("the push", synced(w));
    expect(git(w.tasks, "status", "--porcelain")).toBe("?? open.md");
  });

  it("s-32f4 a tasks repo with no remote", async () => {
    const w = workspace();
    git(w.tasks, "remote", "remove", "origin");
    git(w.tasks, "branch", "-M", "work");
    const d = await serve(w.ws);
    expect(newTask(w).stderr).toBe("");
    await sleep(300);
    expect(pushStatus(w).state).toBe("no_remote");
    expect(ok(w.ws, "status").stdout).toContain("push nowhere");
    expect(d.errors()).toBe("");
  });

  it("s-ac6a pushing turned off", async () => {
    const w = workspace({ config: "push_tasks_repo: false\n" });
    const before = refs(w.remote);
    await serve(w.ws);
    expect(newTask(w).stderr).toBe("");
    await sleep(400);
    expect(refs(w.remote)).toBe(before);
    expect(ok(w.ws, "status").stdout).toContain("push off");
    expect(pushStatus(w).state).toBe("off");
  });

  // s-65dc
  it("s-5e97 no line means pushing, s-65dc status after a push", async () => {
    const w = workspace();
    await serve(w.ws);
    newTask(w);
    await until("the push", synced(w));
    await until("the status", () => pushStatus(w).last_pushed !== null);
    expect(ok(w.ws, "status").stdout).toMatch(/^push last pushed \S+, nothing waiting$/m);
    expect(pushStatus(w)).toMatchObject({ state: "ok", waiting: 0, branch: "main", reason: null });
  });

  // s-17c6
  it("s-7a90 a remote that cannot be reached and comes back, s-17c6 one line each", async () => {
    const w = workspace();
    renameSync(w.remote, `${w.remote}.away`);
    const d = await serve(w.ws);
    expect(newTask(w).stderr).toBe("");
    await until("the failure", () => pushStatus(w).state === "failed");
    expect(ok(w.ws, "status").stdout).toMatch(/^push 1 commit waiting: .*remote\.git/m);
    await sleep(500);
    renameSync(`${w.remote}.away`, w.remote);
    await until("the push", synced(w));
    await until("the pane", () => d.errors().includes("no longer held back"));
    // Some looks more: nothing is said again.
    await sleep(300);
    expect(pushStatus(w).state).toBe("ok");
    const said = d.errors().trim().split("\n");
    expect(said).toHaveLength(2);
    expect(said[0]).toContain("the tasks repo is not being pushed");
    expect(said[1]).toContain("no longer held back");
  });

  it("s-4322 a push that hangs", async () => {
    const w = workspace();
    git(w.tasks, "config", "core.sshCommand", "sleep 60; true");
    git(w.tasks, "remote", "set-url", "origin", "ssh://nowhere.invalid/tasks.git");
    write(w.tasks, { "note.md": "waiting\n" });
    git(w.tasks, "add", "-A");
    git(w.tasks, "commit", "-qm", "waiting");
    await serve(w.ws, 300_000, { FLUME_TEST_PUSH_TIMEOUT_MS: "6000" });
    const before = Date.now();
    newTask(w);
    // Still pushing: nothing has failed yet, and the command did not wait for it.
    expect(Date.now() - before).toBeLessThan(5000);
    await until("the end of the push", () => pushStatus(w).state === "failed");
    expect(pushStatus(w)).toMatchObject({ waiting: 2, reason: "the push did not finish in time" });
  });

  it("s-a6e1 ssh is told not to ask", async () => {
    const w = workspace();
    const seen = join(w.ws, "..", "ssh-args");
    const script = join(w.ws, "..", "ssh.sh");
    write(join(w.ws, ".."), {
      "ssh.sh": `#!/bin/sh\necho "$GIT_TERMINAL_PROMPT $LC_ALL $*" >> '${seen}'\nexit 1\n`,
    });
    chmodSync(script, 0o755);
    git(w.tasks, "config", "core.sshCommand", script);
    git(w.tasks, "remote", "set-url", "origin", "ssh://nowhere.invalid/tasks.git");
    git(w.tasks, "commit", "-qm", "waiting", "--allow-empty");
    await serve(w.ws, 300_000, { GIT_SSH_COMMAND: "" });
    await until("ssh", () => existsSync(seen) && readFileSync(seen, "utf8").endsWith("\n"));
    expect(readFileSync(seen, "utf8")).toMatch(/^0 C .*-o BatchMode=yes/m);
  });

  it("s-c5c6 out of reach for over an hour", async () => {
    const w = workspace();
    renameSync(w.remote, `${w.remote}.away`);
    await serve(w.ws);
    newTask(w);
    await until("the failure", () => pushStatus(w).state === "failed");
    expect(command(w).stderr).toBe("");
    // The hour, shortened to a millisecond.
    const later = { ...env, FLUME_TEST_PUSH_PATIENCE_MS: "1" };
    const human = command(w, later);
    expect(human.status).toBe(0);
    expect(warnings(human.stderr)).toHaveLength(1);
    expect(human.stderr).toContain("check the network");
    expect(human.stdout).not.toContain("warning");
    expect(command(w, { ...later, AGENT_NAME: "scout" }).stderr).toBe("");
    expect(command(w, { ...later, CLAUDECODE: "1" }).stderr).toBe("");
  });

  // s-5be8
  it("s-5ea0 a conflict is told, s-5be8 and ends when the human merges", async () => {
    const w = workspace();
    elsewhere(w);
    const theirs = head(w.remote);
    await serve(w.ws);
    newTask(w);
    const mine = head(w.tasks);
    await until("the conflict", () => pushStatus(w).state === "conflict");
    await sleep(300);
    expect(head(w.remote)).toBe(theirs);
    expect(head(w.tasks)).toBe(mine);
    const warned = command(w);
    expect(warnings(warned.stderr)).toHaveLength(1);
    expect(warned.stderr).toContain("origin has commits this computer does not");
    expect(warned.stderr).toContain(`git -C ${w.tasks} pull --no-rebase origin main`);
    expect(run(agent, w.ws, ["project", "list"]).stderr).toBe("");

    git(w.tasks, "pull", "-q", "--no-rebase", "--no-edit", "origin", "main");
    await until("the push", synced(w));
    await until("the status", () => pushStatus(w).state === "ok");
    expect(command(w).stderr).toBe("");
  });

  it("s-04e7 the printed command merges", async () => {
    const w = workspace();
    elsewhere(w);
    await serve(w.ws);
    newTask(w);
    await until("the conflict", () => pushStatus(w).state === "conflict");
    expect(() => git(w.tasks, "rev-parse", "--abbrev-ref", "main@{upstream}")).toThrow();
    const printed = /merge them \(git (.+?)\) and/.exec(command(w).stderr)?.[1] as string;
    git(w.tasks, ...printed.split(" "));
    await until("the push", synced(w));
  });

  it("s-72ce a named branch", async () => {
    const w = workspace({ branch: "work", yaml: "branch: work\n" });
    git(w.tasks, "push", "-q", "origin", "work:main");
    git(w.tasks, "branch", "main");
    git(w.tasks, "tag", "v1");
    const main = head(w.remote);
    await serve(w.ws);
    newTask(w);
    await until("the push", synced(w, "work"));
    expect(head(w.remote)).toBe(main);
    expect(git(w.remote, "tag")).toBe("");
  });

  it("s-1689 the remote's default branch", async () => {
    const w = workspace({ branch: "trunk" });
    git(w.tasks, "remote", "set-head", "origin", "trunk");
    await serve(w.ws);
    newTask(w);
    await until("the push", synced(w, "trunk"));
    expect(pushStatus(w).branch).toBe("trunk");
  });

  it("s-9e95 no branch named or known", async () => {
    const w = workspace();
    expect(refs(w.tasks)).not.toContain("refs/remotes/origin/HEAD");
    await serve(w.ws);
    newTask(w);
    await until("the push", synced(w));
  });

  it("s-126a work on the wrong branch", async () => {
    const w = workspace();
    git(w.tasks, "checkout", "-q", "-b", "side");
    const before = refs(w.remote);
    await serve(w.ws);
    newTask(w);
    expect(git(w.tasks, "log", "-1", "--format=%s")).toContain("create");
    const warned = command(w);
    expect(warnings(warned.stderr)).toHaveLength(1);
    expect(warned.stderr).toContain("branch side is checked out, not the tasks branch main");
    await sleep(300);
    expect(refs(w.remote)).toBe(before);
    expect(ok(w.ws, "status").stdout).toMatch(/^push 1 commit waiting: branch side/m);
    expect(run(agent, w.ws, ["project", "list"]).stderr).toBe("");
  });

  it("s-1e1b no branch warning when pushing is off", () => {
    const w = workspace({ config: "push_tasks_repo: false\n" });
    git(w.tasks, "checkout", "-q", "-b", "side");
    expect(command(w).stderr).toBe("");
  });
});

describe("flume init writes push_tasks_repo", () => {
  const config = (ws: string) =>
    parse(readFileSync(join(ws, ".flume", "config.yaml"), "utf8")) as Record<string, unknown>;

  it("s-7f35 true for a tasks repo of its own, false in the one-repo layout", () => {
    const ws = join(top, "init-ws");
    repo(join(ws, "tasks"), {});
    const separate = ok(ws, "init", "--root", "tasks");
    expect(config(ws)).toEqual({ root: "tasks", push_tasks_repo: true });
    expect(separate.stdout).toContain("push_tasks_repo: true");
    const code = join(top, "init-code");
    repo(code, {});
    const one = ok(code, "init");
    expect(config(code)).toEqual({ push_tasks_repo: false });
    expect(one.stdout).toContain("push_tasks_repo: false");
    expect(git(code, "status", "--porcelain")).toBe("");
  });

  it("s-0410 refuses a config.yaml it cannot read", () => {
    const ws = join(top, "init-broken");
    repo(join(ws, "tasks"), {});
    const text = "agents: managed\nbroken: [\n";
    write(ws, { ".flume/config.yaml": text });
    const r = run(env, ws, ["init", "--root", "tasks"]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain(join(ws, ".flume", "config.yaml"));
    expect(readFileSync(join(ws, ".flume", "config.yaml"), "utf8")).toBe(text);
    expect(existsSync(join(ws, "tasks", "flume.yaml"))).toBe(false);
  });

  it("s-87b8 keeps the line that is there", () => {
    const ws = join(top, "init-again");
    repo(join(ws, "tasks"), {});
    write(ws, { ".flume/config.yaml": "# mine\npush_tasks_repo: false\n" });
    const r = ok(ws, "init", "--root", "tasks");
    expect(r.stdout).not.toContain("push_tasks_repo");
    expect(readFileSync(join(ws, ".flume", "config.yaml"), "utf8")).toBe(
      "# mine\npush_tasks_repo: false\nroot: tasks\n",
    );
  });
});

describe("flume clone", () => {
  it("s-c2aa a one-repo tasks repo starts with pushing off", () => {
    const source = join(top, "one-source");
    repo(source, { "flume.yaml": "dir: flume\n", "main.c": "int main(){}\n" });
    currentForm(source);
    const bare = join(top, "one-repo.git");
    git(top, "clone", "-q", "--bare", source, bare);
    const ws = join(top, "one-ws");
    const r = ok(top, "clone", bare, ws);
    expect(readFileSync(join(ws, ".flume", "config.yaml"), "utf8")).toContain(
      "push_tasks_repo: false",
    );
    expect(r.stdout).toMatch(/push_tasks_repo: false .*flume\.yaml lists no projects/);
  });

  it("s-ad25 checks out the tasks branch", () => {
    const source = join(top, "clone-source");
    repo(source, { "flume.yaml": "dir: flume\nbranch: work\n" });
    currentForm(source);
    git(source, "branch", "work");
    const bare = join(top, "clone-tasks.git");
    git(top, "clone", "-q", "--bare", source, bare);
    const ws = join(top, "clone-ws");
    ok(top, "clone", bare, ws);
    expect(git(join(ws, "clone-tasks"), "symbolic-ref", "--short", "HEAD")).toBe("work");
  });
});
