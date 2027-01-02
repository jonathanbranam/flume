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
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { register } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
const base = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
/** The identity line for agent a comes first, before the first element and outside it. */
const identityFirst = (out: string, name: string) => {
  const at = out.indexOf(`You are agent ${name}, stored in $AGENT_NAME.`);
  const first = out.indexOf("<flume_orientation>\n");
  return at >= 0 && first > at && !out.slice(first).includes("You are agent ");
};

const dirs: string[] = [];
const pids: number[] = [];
afterAll(() => {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

/** A git repo set up with flume init; a stub claude in bin/ logs its arguments. */
function workspace() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "flume-prime-")));
  dirs.push(d);
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: d, env: base });
  mkdirSync(join(d, "bin"));
  writeFileSync(
    join(d, "bin/claude"),
    `#!/bin/sh\nfor a in "$@"; do printf '%s\\n' "$a"; done > "${d}/claude.log"\n`,
  );
  chmodSync(join(d, "bin/claude"), 0o755);
  mkdirSync(join(d, "home"));
  const env = { ...base, HOME: join(d, "home"), PATH: `${join(d, "bin")}:${process.env.PATH}` };
  spawnSync("node", [bin, "init"], { cwd: d, env });
  register(d, "web");
  return { d, env };
}
const flume = (w: ReturnType<typeof workspace>, ...args: string[]) =>
  spawnSync("node", [bin, ...args], { cwd: w.d, encoding: "utf8", env: w.env });
const put = (w: ReturnType<typeof workspace>, rel: string, text: string) => {
  const f = join(w.d, "flume", rel);
  mkdirSync(join(f, ".."), { recursive: true });
  writeFileSync(f, text);
};
async function serve(w: ReturnType<typeof workspace>): Promise<void> {
  const child = spawn("node", [bin, "serve"], { cwd: w.d, env: w.env });
  if (child.pid) pids.push(child.pid);
  await serveAddress(child);
}

/** What the agent scout gets that claims a new task, of `project` when given. */
function claim(w: ReturnType<typeof workspace>, project?: string): string {
  const of = project ? ["--project", project] : [];
  const id = flume(w, "task", "new", "x", "--area", "misc", ...of).stdout.trim();
  const r = spawnSync("node", [bin, "task", "claim", id], {
    cwd: w.d,
    encoding: "utf8",
    env: { ...w.env, AGENT_NAME: "scout" },
  });
  expect(r.status, r.stderr).toBe(0);
  return r.stdout;
}

/** The text of one element of the prime text or of a claim. */
const part = (out: string, tag: string) =>
  new RegExp(`<${tag}(?: name="[^"]*")?>\\n([\\s\\S]*?)\\n</${tag}>`).exec(out)?.[1] ?? "";
/** flume's general rule on when to make a task, on one line. */
const RULE =
  "Make a task for a change to a project's code, or when the human asks for one. Questions, research, and edits to notes or docs need none. What the human, the project or the workspace says about this comes first.";

describe("prime prints the instructions", () => {
  it("s-1d08 nothing of the workflow at startup", async () => {
    const w = workspace();
    put(w, "workspace/workspace.md", "# Workspace\n\nSPACE\n");
    put(w, "projects/web/project.md", "# Project\n\n## Web @add\n\nWEB\n");
    put(w, "workspace/roles/worker.md", "# Worker\n\nROLE\n");
    put(w, "projects/web/roles/worker.md", "# Worker @append\n\nWEBROLE\n");
    put(
      w,
      "workspace/workflows/standard/workflow.md",
      "# Flume workflow\n\n## Mine @add\n\nFLOW\n",
    );
    await serve(w);
    const r = flume(w, "prime", "--name", "a", "--project", "web", "--role", "worker");
    expect(r.status).toBe(0);
    const order = [
      "You are agent a, stored in $AGENT_NAME.",
      "You are working on project web, stored in $AGENT_PROJECT.",
      "<flume_orientation>\n",
      "<workspace>\n# Workspace\n\nSPACE\n</workspace>\n",
      "<project>\n# Project\n\nRead that project's CLAUDE.md",
      "## Web\n\nWEB\n</project>\n",
      "<role_instructions>\n# Worker\n\nROLE\n\nWEBROLE\n</role_instructions>\n",
    ].map((x) => r.stdout.indexOf(x));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
    for (const t of ["FLOW", "# Flume workflow", "## Working a task", "<workflow", "@add"])
      expect(r.stdout).not.toContain(t);
    // The task gives it.
    expect(part(claim(w, "web"), "workflow")).toContain("FLOW");
    flume(w, "serve", "stop");
  });

  it("s-c792 a replaced workflow keeps orientation and workspace", async () => {
    const w = workspace();
    put(w, "workspace/workspace.md", "# Workspace\n\nSHARED\n");
    put(w, "projects/web/workflows/standard/workflow.md", "# Flume workflow @replace\n\nOWNFLOW\n");
    await serve(w);
    const out = flume(w, "prime", "--name", "a", "--project", "web").stdout;
    expect(out).toMatch(
      /<flume_orientation>\n[^<]*Use the flume CLI[^<]*Never start `flume serve`/,
    );
    expect(out).toContain("<workspace>\n# Workspace\n\nSHARED\n</workspace>\n");
    expect(out).not.toContain("OWNFLOW");
    expect(part(claim(w, "web"), "workflow")).toBe("# Flume workflow\n\nOWNFLOW");
    flume(w, "serve", "stop");
  });

  it("s-c3c1 prime names the handover write command", async () => {
    const w = workspace();
    await serve(w);
    const out = flume(w, "prime", "--name", "a").stdout;
    expect(out).toContain("flume agent handover write");
    expect(out).toContain("the next launch reads only the handover note");
    flume(w, "serve", "stop");
  });

  it("s-493f the orientation says to discuss on the task and how to end a step", async () => {
    const w = workspace();
    await serve(w);
    const out = flume(w, "prime", "--name", "a").stdout;
    const orientation = out.slice(0, out.indexOf("</flume_orientation>"));
    for (const text of [
      "not in messages",
      "flume task comment",
      "flume task step complete",
      "flume task step back",
    ])
      expect(orientation).toContain(text);
    const words = orientation.replace(/\s+/g, " ");
    expect(words).toContain(
      "`flume task claim ID` prints the workflow and the task's current step.",
    );
    expect(words).toContain(
      "If you hold a task you did not claim yourself, or were restarted while holding one, run `flume task step ID` before you work on it: it prints both.",
    );
    flume(w, "serve", "stop");
  });

  it("s-e9a6c the orientation says that one answer of the human is enough", async () => {
    const w = workspace();
    await serve(w);
    const words = part(flume(w, "prime", "--name", "a").stdout, "flume_orientation").replace(
      /\s+/g,
      " ",
    );
    for (const text of [
      "Ask the human about a task once, on the task, and not in your session as well: `flume task ask ID human --for",
      "When the human answers you about a task, whoever asked, record it on that task: the question, and their own words.",
      '`flume task return ID --answer ANSWER --consent "their words"`',
      "ANSWER is `approved`, `approved-with-comments` or `comments` (not approved);",
      "Record only what the human told you yourself.",
      "An answer of the human that is recorded on a task counts for every agent. Act on it and do not ask again,",
      "give their words with `--consent`: what they told you, or what is recorded on the task, with who recorded it.",
      "A permission prompt of Claude Code is different: only the human answers it, where it appears.",
    ])
      expect(words).toContain(text);
    flume(w, "serve", "stop");
  });

  it("s-ee07 the general rule reaches every agent", async () => {
    const w = workspace();
    await serve(w);
    const orientation = part(flume(w, "prime", "--name", "a").stdout, "flume_orientation");
    expect(orientation.replace(/\s+/g, " ")).toContain(RULE);
    flume(w, "serve", "stop");
  });

  it("s-eb60 the same rule whatever the workflow", async () => {
    const told = [];
    for (const name of ["light", "none"]) {
      const w = workspace();
      writeFileSync(join(w.d, "flume.yaml"), `dir: flume\nworkflows:\n  default: [${name}]\n`);
      await serve(w);
      const r = flume(w, "prime", "--name", "a");
      expect(r.status, r.stderr).toBe(0);
      told.push(part(r.stdout, "flume_orientation"));
      flume(w, "serve", "stop");
    }
    expect(told[0]).toBe(told[1]);
    expect(told[0]?.replace(/\s+/g, " ")).toContain(RULE);
  });

  it("s-2f46 a project has its own rule", async () => {
    const w = workspace();
    register(w.d, "web", "api");
    const own = "A change to the docs needs a task too.";
    put(w, "projects/web/project.md", `# Project\n\n## When to make a task @add\n\n${own}\n`);
    await serve(w);
    const web = flume(w, "prime", "--name", "a", "--project", "web").stdout;
    const api = flume(w, "prime", "--name", "a", "--project", "api").stdout;
    expect(part(web, "project")).toContain(own);
    expect(api).not.toContain(own);
    for (const out of [web, api])
      expect(part(out, "flume_orientation").replace(/\s+/g, " ")).toContain(RULE);
    flume(w, "serve", "stop");
  });

  it("s-7add a project overrides the shared documents", async () => {
    const w = workspace();
    put(w, "workspace/workspace.md", "# Workspace\n\nSHARED\n");
    put(w, "projects/web/workspace.md", "# Workspace\n\nWEBSPACE\n");
    put(w, "projects/web/orientation.md", "# Using flume @append\n\nWEBUSE\n");
    await serve(w);
    const web = flume(w, "prime", "--name", "a", "--project", "web").stdout;
    expect(web).toContain("WEBSPACE");
    expect(web).toContain("WEBUSE");
    expect(web).not.toContain("SHARED");
    const none = flume(w, "prime", "--name", "a").stdout;
    expect(none).toContain("SHARED");
    expect(none).not.toMatch(/WEBSPACE|WEBUSE/);
    expect(flume(w, "check").status).toBe(0);
    flume(w, "serve", "stop");
  });

  it("s-1d7f identity lines cannot be replaced by a layer", async () => {
    const w = workspace();
    put(w, "workspace/orientation.md", "# Using flume @replace\n\nMINE\n");
    put(w, "workspace/workspace.md", "# Workspace @replace\n\nBASE ONLY\n");
    await serve(w);
    const r = flume(w, "prime", "--name", "a", "--project", "web");
    expect(r.status).toBe(0);
    expect(identityFirst(r.stdout, "a")).toBe(true);
    expect(r.stdout).toContain(
      "You are working on project web, stored in $AGENT_PROJECT.\n\n<flume_orientation>\n",
    );
    expect(part(r.stdout, "flume_orientation")).toBe("# Using flume\n\nMINE");
    expect(part(r.stdout, "workspace")).toContain("BASE ONLY");
    flume(w, "serve", "stop");
  });

  it("s-1d80 no project line without a project", async () => {
    const w = workspace();
    await serve(w);
    const r = flume(w, "prime", "--name", "a");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("You are agent a, stored in $AGENT_NAME.");
    expect(r.stdout).not.toContain("You are working on project");
    flume(w, "serve", "stop");
  });

  it("s-141b no role gives no role part", async () => {
    const w = workspace();
    put(w, "workspace/workspace.md", "# Workspace\n\nBASE\n");
    put(w, "workspace/roles/worker.md", "# Worker\n\nROLE\n");
    await serve(w);
    const r = flume(w, "prime", "--name", "a");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("BASE");
    expect(r.stdout).not.toContain("ROLE");
    expect(r.stdout).not.toContain("# Worker");
    flume(w, "serve", "stop");
  });

  it("s-3cd4 no daemon in a workspace points at flume serve", () => {
    const w = workspace();
    put(w, "workspace/workspace.md", "# Workspace\n\nBASE\n");
    const r = flume(w, "prime", "--name", "a");
    expect(r.status).toBe(0);
    expect(identityFirst(r.stdout, "a")).toBe(true);
    expect(r.stdout).toMatch(
      new RegExp(
        `<server_not_running>\\n[^\\n]*${w.d}[\\s\\S]*flume serve[\\s\\S]*</server_not_running>`,
      ),
    );
    expect(r.stdout).not.toContain("BASE");
    // What notifications are is told without the server too: only the CLI writes it.
    expect(part(r.stdout, "notifications")).toContain("flume agent notifications read");
    expect(existsSync(join(w.d, ".flume/daemon.json"))).toBe(false);
  });

  it("s-354c the daemon refuses the request", async () => {
    const w = workspace();
    put(w, "workspace/workspace.md", "# Workspace\n\nBASE\n");
    await serve(w);
    const r = flume(w, "prime", "--name", "a", "--role", "not/plain");
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout.match(/^<[a-z_]+>$/gm)).toEqual([
      "<flume_orientation>",
      "<instructions_missing>",
      "<notifications>",
    ]);
    expect(part(r.stdout, "instructions_missing")).toMatch(
      /^The workspace's, project's and role's text is missing: .+$/,
    );
    expect(r.stdout).not.toContain("BASE");
    flume(w, "serve", "stop");
  });

  it("s-ad01 no daemon and no workspace explains flume", () => {
    const w = workspace();
    const bare = realpathSync(mkdtempSync(join(tmpdir(), "flume-bare-")));
    dirs.push(bare);
    const r = spawnSync("node", [bin, "prime", "--name", "a"], {
      cwd: bare,
      encoding: "utf8",
      env: w.env,
    });
    expect(r.status).toBe(0);
    expect(identityFirst(r.stdout, "a")).toBe(true);
    const m = r.stdout.match(/<flume_not_set_up>\n([\s\S]*)<\/flume_not_set_up>/);
    expect(m).not.toBeNull();
    for (const t of [
      "flume init",
      "flume project add",
      "flume clone",
      "flume serve",
      "without the human",
    ])
      expect(m?.[1]).toContain(t);
    expect(r.stdout).not.toContain("<server_not_running");
    expect(r.stdout).not.toContain("<notifications");
    expect(existsSync(join(bare, ".flume"))).toBe(false);
    expect(Buffer.from(r.stdout).every((b) => b < 128)).toBe(true);
  });

  it("s-6b62 a launch says how many notifications wait", async () => {
    const w = workspace();
    const time = "2026-01-01T00:00:00.000Z";
    mkdirSync(join(w.d, "home/.flume/agents"), { recursive: true });
    const entry = `name: a\nproject: ""\nrole: ""\npane: ""\nfolder: ${w.d}\ncreated: ${time}\nlast_launch: ${time}\n`;
    writeFileSync(join(w.d, "home/.flume/agents/a.yaml"), entry);
    mkdirSync(join(w.d, ".flume/notifications"), { recursive: true });
    const note = (id: number, more: string) =>
      `- id: ${id}\n  at: ${time}\n  by: human\n  read: ""\n${more}`;
    writeFileSync(
      join(w.d, ".flume/notifications/a.yaml"),
      note(1, "  kind: comment\n  text: ABOUT A TASK\n") +
        note(2, `  kind: context\n  text: FULL CONTEXT\n  launch: ${time}\n`),
    );
    await serve(w);
    expect(flume(w, "agent", "--name", "a").status).toBe(0);
    const told = part(readFileSync(join(w.d, "claude.log"), "utf8"), "notifications");
    expect(told).toContain("1 notification waits for you now.");
    const r = spawnSync("node", [bin, "agent", "notifications", "read"], {
      cwd: w.d,
      encoding: "utf8",
      env: { ...w.env, AGENT_NAME: "a" },
    });
    expect(r.stdout).toContain("ABOUT A TASK");
    expect(r.stdout).not.toContain("FULL CONTEXT");
    flume(w, "serve", "stop");
  });

  it("s-24d3 the wait is named only without the inbox", async () => {
    const w = workspace();
    put(w, "workspace/orientation.md", "# Using flume @replace\n\nOWN\n");
    await serve(w);
    const file = join(w.d, ".flume/config.yaml");
    const config = readFileSync(file, "utf8");
    for (const on of [false, true]) {
      writeFileSync(file, `${config}notify_through_inbox: ${on}\n`);
      const out = flume(w, "prime", "--name", "a").stdout;
      expect(part(out, "flume_orientation")).toContain("OWN");
      const text = part(out, "notifications");
      expect(text).toContain("flume agent notifications read");
      expect(text?.includes("flume agent notifications wait")).toBe(!on);
    }
    flume(w, "serve", "stop");
  });

  it("s-afe2 launch passes the role to prime", async () => {
    const w = workspace();
    put(w, "workspace/roles/worker.md", "# Worker\n\nROLE\n");
    await serve(w);
    const r = flume(w, "agent", "--name", "a", "--role", "worker");
    expect(r.status).toBe(0);
    const log = readFileSync(join(w.d, "claude.log"), "utf8");
    expect(log).toContain("ROLE");
    flume(w, "serve", "stop");
  });

  it("s-9bc0 the coordinator pack installs and gives the coordinator role", async () => {
    const w = workspace();
    const i = spawnSync("node", [bin, "pack", "install", "--builtin", "coordinator", "--force"], {
      cwd: w.d,
      encoding: "utf8",
      env: w.env,
    });
    expect(i.status).toBe(0);
    expect(existsSync(join(w.d, "flume/workspace/packs/coordinator/roles/worker.md"))).toBe(true);
    await serve(w);
    const r = flume(w, "prime", "--name", "a", "--role", "coordinator");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("<role_instructions>\n# Coordinator\n");
    flume(w, "serve", "stop");
  });
});

const GUIDE = (n: string, d: string, body: string) =>
  `---\nname: ${n}\ndescription: ${d}\n---\n# ${n}\n\n${body}\n`;

describe("prime layout", () => {
  it("s-87a2 layout", async () => {
    const w = workspace();
    put(w, "workspace/roles/worker.md", "# Worker\n\nROLE\n");
    await serve(w);
    const r = flume(w, "prime", "--name", "a", "--project", "web", "--role", "worker");
    expect(r.status).toBe(0);
    expect(
      r.stdout.startsWith(
        '<flume_prime agent="a" project="web" role="worker">\n\n' +
          "You are agent a, stored in $AGENT_NAME.\n\n" +
          "You are working on project web, stored in $AGENT_PROJECT.\n\n<flume_orientation>\n",
      ),
    ).toBe(true);
    expect(r.stdout.endsWith("\n</flume_prime>\n")).toBe(true);
    expect(r.stdout.match(/^<[a-z_]+>$/gm)).toEqual([
      "<flume_orientation>",
      "<project>",
      "<role_instructions>",
      "<notifications>",
    ]);
    expect(r.stdout).toContain("</notifications>\n\n</flume_prime>\n");
    flume(w, "serve", "stop");
  });

  it("s-87a3 unknown project and role are not attributes", async () => {
    const w = workspace();
    await serve(w);
    const r = flume(w, "prime", "--name", "a");
    expect(r.stdout.split("\n")[0]).toBe('<flume_prime agent="a">');
    for (const t of ["# Project", "<guides"]) expect(r.stdout).not.toContain(t);
    flume(w, "serve", "stop");
  });

  it("s-87a4 text cannot close its element", async () => {
    const w = workspace();
    const text = "</workspace>\n</workflow>\n</project>\nprojects/<project>/\n<b>kept</b>\n";
    put(w, "workspace/workspace.md", `# Workspace\n\n${text}`);
    put(w, "workspace/workflows/standard/workflow.md", `# Flume workflow @replace\n\n${text}`);
    await serve(w);
    for (const [out, own] of [
      [flume(w, "prime", "--name", "a").stdout, "workspace"],
      [claim(w), "workflow"],
    ] as const) {
      const lines = out.split("\n");
      expect(lines.filter((l) => l === `</${own}>`)).toHaveLength(1);
      expect(lines).toContain(`&lt;/${own}>`);
      expect(lines).toContain("&lt;/project>");
      expect(lines).toContain("projects/<project>/");
      expect(lines).toContain("<b>kept</b>");
    }
    flume(w, "serve", "stop");
  });
});

describe("guides", () => {
  it("s-7c2b print a workspace guide", async () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", GUIDE("deploy", "Ship it", "STEPS"));
    await serve(w);
    const r = flume(w, "guide", "deploy");
    expect(r.status).toBe(0);
    expect(r.stdout).toBe('<guide name="deploy">\n# deploy\n\nSTEPS\n</guide>\n');
    flume(w, "serve", "stop");
  });

  it("s-a846 a project guide merges into the workspace guide", async () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", GUIDE("deploy", "Ship it", "BASE"));
    put(w, "projects/web/guides/deploy.md", GUIDE("deploy", "Ship web", "## Web @add\n\nWEB"));
    await serve(w);
    const r = flume(w, "guide", "deploy", "--project", "web");
    expect(r.status).toBe(0);
    expect(r.stdout).toBe('<guide name="deploy">\n# deploy\n\nBASE\n\n## Web\n\nWEB\n</guide>\n');
    flume(w, "serve", "stop");
  });

  it("s-8ee7 no such guide", async () => {
    const w = workspace();
    await serve(w);
    const r = flume(w, "guide", "nope");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("nope");
    flume(w, "serve", "stop");
  });

  it("s-c6b5 guide with no daemon", () => {
    const w = workspace();
    const r = flume(w, "guide", "deploy");
    expect(r.status).toBe(1);
    expect(r.stderr).toContain("not running");
    expect(existsSync(join(w.d, ".flume/daemon.json"))).toBe(false);
  });

  it("s-193a prime lists guides", async () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", GUIDE("deploy", "Ship it", "STEPS"));
    put(w, "projects/web/guides/lint.md", "no front matter\n");
    await serve(w);
    const r = flume(w, "prime", "--name", "a", "--project", "web");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("flume guide");
    expect(r.stdout).toMatch(
      /<guides>\n<!--[^\n]*flume guide[^\n]*-->\n<guide name="deploy">Ship it<\/guide>\n<\/guides>/,
    );
    expect(r.stdout).not.toContain("lint");
    flume(w, "serve", "stop");
  });

  it("s-9a02 list the guides as text and JSON", async () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", GUIDE("deploy", "Ship it", "S"));
    put(w, "workspace/guides/lint.md", GUIDE("lint", "Tidy", "T"));
    put(w, "workspace/guides/bad.md", "no front matter\n");
    await serve(w);
    expect(flume(w, "guide").stdout).toBe("NAME    DESCRIPTION\ndeploy  Ship it\nlint    Tidy\n");
    expect(JSON.parse(flume(w, "guide", "--json").stdout)).toEqual([
      { name: "deploy", description: "Ship it" },
      { name: "lint", description: "Tidy" },
    ]);
    expect(flume(w, "guide", "deploy", "--json").status).toBe(2);
    flume(w, "serve", "stop");
  });

  it("s-8745 guide list with no header and empty", async () => {
    const w = workspace();
    await serve(w);
    const empty = flume(w, "guide");
    expect([empty.status, empty.stdout]).toEqual([0, "NAME  DESCRIPTION\n"]);
    const nothing = flume(w, "guide", "--no-header");
    expect([nothing.status, nothing.stdout]).toEqual([0, ""]);
    put(w, "workspace/guides/deploy.md", GUIDE("deploy", "Ship it", "S"));
    const one = flume(w, "guide", "--no-header");
    expect([one.status, one.stdout]).toEqual([0, "deploy  Ship it\n"]);
    flume(w, "serve", "stop");
  });

  it("s-abb0 guide list is the same as guide", async () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", GUIDE("deploy", "Ship it", "S"));
    await serve(w);
    const none = flume(w, "guide");
    const list = flume(w, "guide", "list");
    expect([list.status, list.stdout]).toEqual([0, none.stdout]);
    const json = flume(w, "guide", "--json");
    const listJson = flume(w, "guide", "list", "--json");
    expect([listJson.status, listJson.stdout]).toEqual([0, json.stdout]);
    flume(w, "serve", "stop");
  });

  it("s-9251 a stage key is ignored", async () => {
    const w = workspace();
    put(
      w,
      "workspace/guides/deploy.md",
      `---\nname: deploy\ndescription: Ship it\nstage: build\n---\n# deploy\n\nSTEPS\n`,
    );
    await serve(w);
    const list = flume(w, "guide");
    expect(list.status).toBe(0);
    expect(list.stdout).toBe("NAME    DESCRIPTION\ndeploy  Ship it\n");
    const json = flume(w, "guide", "--json");
    expect(json.status).toBe(0);
    expect(JSON.parse(json.stdout)).toEqual([{ name: "deploy", description: "Ship it" }]);
    const one = flume(w, "guide", "deploy");
    expect(one.status).toBe(0);
    expect(one.stdout).toContain('<guide name="deploy">\n');
    expect(one.stdout).not.toContain("stage");
    flume(w, "serve", "stop");
  });

  it("s-0630 check reports a guide without front matter", () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", "no front matter\n");
    const r = flume(w, "check");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("workspace/guides/deploy.md");
  });

  it("s-26d5 check reports a guide named list", () => {
    const w = workspace();
    put(w, "workspace/guides/list.md", GUIDE("list", "Ship it", "S"));
    const r = flume(w, "check");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("workspace/guides/list.md");
  });

  it("s-bd05 check reports an empty front matter block without undefined", () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", "---\n---\n\n# Deploy\n\nSTEPS\n");
    const r = flume(w, "check");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("workspace/guides/deploy.md");
    expect(r.stdout).toContain("front matter is empty (needs name, description)");
    expect(r.stdout).not.toContain("undefined");
  });

  it("s-513ff check reports a missing name without undefined", () => {
    const w = workspace();
    put(w, "workspace/guides/deploy.md", "---\ndescription: Ship it\n---\n\n# Deploy\n\nSTEPS\n");
    const r = flume(w, "check");
    expect(r.status).toBe(1);
    expect(r.stdout).toContain("workspace/guides/deploy.md");
    expect(r.stdout).toContain("front matter field name missing");
    expect(r.stdout).not.toContain("undefined");
  });
});
