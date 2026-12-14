import { execFileSync, spawn, spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { currentForm } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const dirs: string[] = [];
const pids: number[] = [];
const temp = (p: string) => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), p)));
  dirs.push(d);
  return d;
};
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

// A home with a fake claude (logs its last argument) and no tmux pane.
const home = temp("flume-ho-home-");
const log = join(home, "claude.log");
writeFileSync(
  join(home, "claude"),
  `#!/bin/sh\nfor a in "$@"; do l="$a"; done\nprintf %s "$l" > "${log}"\n`,
);
writeFileSync(join(home, "tmux"), "#!/bin/sh\nexit 0\n");
chmodSync(join(home, "claude"), 0o755);
chmodSync(join(home, "tmux"), 0o755);
const env: NodeJS.ProcessEnv = {
  ...process.env,
  PATH: `${home}:${process.env.PATH}`,
  HOME: home,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  FLUME_URL: "",
  TMUX_PANE: "",
  AGENT_NAME: "",
  CLAUDECODE: "",
  CLAUDE_CODE_SESSION_ID: "",
};
const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8", env }).trim();
const flume = (cwd: string, args: string[], input = "", extra: NodeJS.ProcessEnv = {}) =>
  spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env: { ...env, ...extra }, input });
const commits = (repo: string) => Number(git(repo, "rev-list", "--count", "HEAD"));
const file = (repo: string, name: string) => join(repo, "flume", "agents", name, "handover.md");
const note = (repo: string, name = "alpha") => readFileSync(file(repo, name), "utf8");
const readOf = (repo: string) => /^read:(.*)$/m.exec(note(repo))?.[1]?.trim();
const lastArg = () => readFileSync(log, "utf8");

/** A repo with a real `flume serve` (stopped by pid in afterAll). */
async function project(): Promise<{ repo: string; url: string }> {
  const repo = temp("flume-ho-");
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(join(repo, "README.md"), "x\n");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "init");
  flume(repo, ["init"]);
  const child = spawn("node", [bin, "serve"], { cwd: repo, env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
  const { url } = JSON.parse(readFileSync(join(repo, ".flume", "daemon.json"), "utf8"));
  return { repo, url };
}
const cmd = (repo: string, sub: string[], input?: string) =>
  flume(repo, ["agent", "handover", ...sub, "--name", "alpha"], input);

describe("handover notes", () => {
  // s-16a6
  // s-20f2
  // s-83d8
  it("s-1bd6 write, refuse, replace, force", async () => {
    const { repo } = await project();
    const before = commits(repo);
    expect(cmd(repo, ["write"], "NEXT STEPS\n").status).toBe(0);
    expect(note(repo)).toMatch(
      /^---\nagent: alpha\nwritten: \S+Z\nmachine: .+\nread:\n---\n# Handover for alpha\n\nNEXT STEPS\n$/,
    );
    expect(note(repo)).toContain(`machine: ${hostname()}`);
    expect(commits(repo)).toBe(before + 1);
    expect(git(repo, "status", "--porcelain")).toBe("");

    const was = note(repo);
    const written = /written: (\S+)/.exec(was)?.[1];
    const r = flume(repo, ["agent", "handover", "write"], "new", { AGENT_NAME: "alpha" });
    expect(r.status).toBe(1);
    expect(r.stderr).toBe(
      `the previous handover note for alpha (written ${written}) was never read.\nRead it (flume agent handover show), then mark it read before replacing it (flume agent handover mark read).\n`,
    );
    expect(note(repo)).toBe(was);
    expect(commits(repo)).toBe(before + 1);

    expect(cmd(repo, ["write", "--force"], "forced\n").status).toBe(0);
    expect(note(repo)).toMatch(/---\n# Handover for alpha\n\nforced\n$/);

    expect(cmd(repo, ["show"]).status).toBe(0);
    writeFileSync(join(repo, ".flume", "next.md"), "from a file\n");
    expect(cmd(repo, ["write", "--file", join(repo, ".flume", "next.md")]).status).toBe(1);
    expect(cmd(repo, ["mark", "read"]).status).toBe(0);
    expect(cmd(repo, ["write", "--file", join(repo, ".flume", "next.md")]).status).toBe(0);
    expect(readOf(repo)).toBe("");
    expect(note(repo)).toMatch(/---\n# Handover for alpha\n\nfrom a file\n$/);
  }, 15000);

  // s-3abf
  it("s-3abf write prints the note's first line", async () => {
    const { repo } = await project();
    const first = cmd(repo, ["write"], "NEXT STEPS\n");
    expect(first.status).toBe(0);
    expect(first.stdout).toBe("wrote the handover note for alpha\n# Handover for alpha\n");
    expect(cmd(repo, ["mark", "read"]).status).toBe(0);
    writeFileSync(join(repo, ".flume", "next.md"), "# Handover for beta\n\nx\n");
    const second = cmd(repo, ["write", "--file", join(repo, ".flume", "next.md")]);
    expect(second.status).toBe(0);
    expect(second.stdout.split("\n")[1]).toBe("# Handover for beta");
    expect(flume(repo, ["agent", "handover", "write", "--help"]).stdout).toMatch(
      /Prefer\s+standard input/,
    );
  }, 15000);

  // s-5987
  it("s-5987 show does not mark the note read", async () => {
    const { repo } = await project();
    const none = cmd(repo, ["show"]);
    expect(none.status).toBe(1);
    expect(none.stderr).toContain("no handover note for alpha");

    cmd(repo, ["write"], "BODY\n");
    const before = commits(repo);
    const first = cmd(repo, ["show"]);
    expect([first.status, first.stderr]).toEqual([0, ""]);
    expect(first.stdout).toBe(note(repo));
    expect(readOf(repo)).toBe("");
    const second = cmd(repo, ["show"]);
    expect([second.status, second.stderr]).toEqual([0, ""]);
    expect(second.stdout).toBe(first.stdout);
    expect(commits(repo)).toBe(before);

    const j = JSON.parse(cmd(repo, ["show", "--json"]).stdout);
    expect(j).toEqual({
      agent: "alpha",
      written: expect.any(String),
      machine: hostname(),
      read: "",
      body: "# Handover for alpha\n\nBODY\n",
    });
    expect(commits(repo)).toBe(before);

    expect(cmd(repo, ["mark", "read"]).status).toBe(0);
    const at = readOf(repo);
    const read = cmd(repo, ["show"]);
    expect(read.status).toBe(0);
    expect(read.stdout).toContain(`read: ${at}`);
    expect(read.stdout).toContain("BODY");
  }, 15000);

  // s-9cd4
  it("s-cd49 mark", async () => {
    const { repo } = await project();
    expect(cmd(repo, ["mark", "read"]).status).toBe(1);
    cmd(repo, ["write"], "BODY\n");
    expect(cmd(repo, ["mark", "read"]).status).toBe(0);
    expect(readOf(repo)).toMatch(/Z$/);
    expect(cmd(repo, ["mark", "unread"]).status).toBe(0);
    expect(readOf(repo)).toBe("");
    const before = commits(repo);
    const again = cmd(repo, ["mark", "unread"]);
    expect(again.status).toBe(0);
    expect(again.stdout).toContain("nothing changed");
    expect(commits(repo)).toBe(before);
  });

  // s-55a5
  it("s-e156 launch picks up an unread note", async () => {
    const { repo } = await project();
    cmd(repo, ["write"], "- pick up here\n");
    expect(flume(repo, ["agent", "--name", "alpha", "do xyz"]).status).toBe(0);
    expect(lastArg()).toBe("do xyz");
    expect(readOf(repo)).toBe("");
    expect(flume(repo, ["agent", "--name", "alpha"]).status).toBe(0);
    expect(lastArg()).toBe("# Handover for alpha\n\n- pick up here");
    expect(readOf(repo)).toMatch(/Z$/);
    const was = note(repo);
    flume(repo, ["agent", "--name", "alpha"]);
    expect(lastArg()).not.toContain("pick up here");
    expect(lastArg()).not.toBe("");
    expect(note(repo)).toBe(was);
  });

  // s-7f7d
  it("s-1f5b no daemon, no name", () => {
    const ws = temp("flume-ho-ws-");
    mkdirSync(join(ws, ".flume"));
    const r = flume(ws, ["agent", "--name", "alpha"]);
    expect(r.status).toBe(0);
    expect(lastArg()).not.toBe("");
    expect(r.stderr).toMatch(/^[^\n]*handover note may be waiting[^\n]*\n$/);
    const w = cmd(ws, ["write"], "x");
    expect(w.status).toBe(1);
    expect(w.stderr).toContain("daemon is not running");
    expect(flume(ws, ["agent", "handover", "write"], "x").status).toBe(2);
  });

  it("s-5539 only write help documents force", () => {
    const write = flume(home, ["agent", "handover", "write", "--help"]).stdout;
    const group = flume(home, ["agent", "handover", "--help"]).stdout;
    expect(write).toContain("--force");
    expect(group).not.toContain("--force");
    for (const w of ["state", "in flight", "next steps", "open questions"])
      expect(group).toContain(w);
  });

  it("s-212d handover over HTTP", async () => {
    const { repo, url } = await project();
    const call = async (method: string, path: string, body: unknown = {}) => {
      const r = await fetch(`${url}/api/agents/${path}`, {
        method,
        body: method === "GET" || method === "DELETE" ? undefined : JSON.stringify(body),
      });
      return { status: r.status, body: (await r.json()) as any };
    };
    expect((await call("POST", "alpha/handover/read")).status).toBe(404);
    expect((await call("GET", "alpha/handover")).status).toBe(404);
    expect((await call("PUT", "alpha/handover", { body: "a" })).status).toBe(200);
    expect((await call("PUT", "alpha/handover", { body: "b" })).status).toBe(409);
    const before = commits(repo);
    const shown = await call("GET", "alpha/handover");
    expect([shown.status, shown.body.note.read, shown.body.note.body]).toEqual([
      200,
      "",
      "# Handover for alpha\n\na\n",
    ]);
    expect(commits(repo)).toBe(before);
    expect((await call("PATCH", "alpha/handover")).status).toBe(405);
    const first = await call("POST", "alpha/handover/read", { unread_only: true });
    expect([first.status, first.body.previous_read]).toEqual([200, ""]);
    expect((await call("GET", "alpha/handover")).body.note.read).toMatch(/Z$/);
    const again = commits(repo);
    expect((await call("POST", "alpha/handover/read", { unread_only: true })).status).toBe(200);
    expect(commits(repo)).toBe(again);
    expect((await call("PUT", "Bad/handover", { body: "a" })).status).toBe(400);
  });

  it("s-669d handover note removal over HTTP", async () => {
    const { repo, url } = await project();
    const del = async () => {
      const r = await fetch(`${url}/api/agents/alpha/handover`, { method: "DELETE" });
      return { status: r.status, body: (await r.json()) as any };
    };
    expect(cmd(repo, ["write"], "x\n").status).toBe(0);
    const before = commits(repo);
    const first = await del();
    expect([first.status, first.body.removed]).toEqual([200, true]);
    expect(commits(repo)).toBe(before + 1);
    expect(existsSync(file(repo, "alpha"))).toBe(false);
    const second = await del();
    expect([second.status, second.body.removed]).toEqual([200, false]);
    expect(commits(repo)).toBe(before + 1);
  });

  it("s-61f0 check reports bad front matter", () => {
    const repo = temp("flume-ho-check-");
    mkdirSync(join(repo, ".flume"));
    writeFileSync(join(repo, ".flume", "config.yaml"), "root: .\n");
    currentForm(repo);
    mkdirSync(join(repo, "flume", "tasks"), { recursive: true });
    const put = (name: string, text: string) => {
      mkdirSync(join(repo, "flume", "agents", name), { recursive: true });
      writeFileSync(file(repo, name), text);
    };
    const head = (n: string, read: string) =>
      `---\nagent: ${n}\nwritten: 2026-12-05T10:00:00Z\nmachine: m\nread:${read}\n---\nx\n`;
    put("alpha", "no front matter\n");
    put("beta", head("beta", " soon"));
    put("gamma", head("gamma", ""));
    const out = flume(repo, ["check"]).stdout;
    expect(out).toContain("flume/agents/alpha/handover.md");
    expect(out).toContain("flume/agents/beta/handover.md");
    expect(out).not.toContain("gamma");
  });
});
