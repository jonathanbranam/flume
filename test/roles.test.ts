// fl-qnvy: flume agent roles lists the roles flume prime --role accepts.
import { type ChildProcess, spawn } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { bin, documentedWorkspace, git, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const { top, env } = sandbox("flume-roles-");
delete env.AGENT_PROJECT;

const role = (name: string) => `# ${name}\n\ntext\n`;
let ws: string;
let bare: string;
let daemon: ChildProcess;

const flume = (at: string, ...args: string[]) => run(env, at, args);
const ok = (at: string, ...args: string[]) => {
  const r = flume(at, ...args);
  expect(r.status, `${args.join(" ")}: ${r.stderr}`).toBe(0);
  return r.stdout;
};
const rows = (text: string) =>
  text
    .trimEnd()
    .split("\n")
    .map((l) => l.split(/ {2,}/));

const PROJ = [
  ["lead", "project pack pp"],
  ["worker", "workspace, project"],
  ["wsrole", "workspace pack wp"],
];
const WORKSPACE = [
  ["worker", "workspace"],
  ["wsrole", "workspace pack wp"],
];

beforeAll(async () => {
  ws = documentedWorkspace(top, "ws", {
    "workspace/roles/worker.md": role("Worker"),
    "workspace/packs/packs.yaml": "packs:\n  - name: wp\n  - name: off\n    enabled: false\n",
    "workspace/packs/wp/roles/wsrole.md": role("Wsrole"),
    "workspace/packs/off/roles/ghost.md": role("Ghost"),
    "projects/proj/roles/worker.md": "# Worker @append\n\nmore\n",
    "projects/proj/packs/packs.yaml": "packs:\n  - name: pp\n",
    "projects/proj/packs/pp/roles/lead.md": role("Lead"),
    "projects/other/roles/otherrole.md": role("Otherrole"),
  });
  write(ws, { "raft-flume/flume.yaml": "dir: flume\nprojects:\n  proj: {}\n  other: {}\n" });
  git(`${ws}/raft-flume`, "commit", "-qam", "two projects");
  repo(`${ws}/other`, {});
  bare = documentedWorkspace(top, "bare");
  daemon = spawn("node", [bin, "serve"], { cwd: ws, env, stdio: ["ignore", "pipe", "pipe"] });
  await serveAddress(daemon);
});

afterAll(async () => {
  if (daemon.exitCode === null) {
    daemon.kill();
    await new Promise((done) => daemon.once("exit", done));
  }
});

describe("flume agent roles", () => {
  it("s-9192 roles of the current or named project, or the workspace", () => {
    const header = ["NAME", "LAYERS"];
    for (const [at, args, want] of [
      [`${ws}/proj`, [], PROJ],
      [ws, ["--project", "proj"], PROJ],
      [ws, [], WORKSPACE],
    ] as const) {
      expect(rows(ok(at, "agent", "roles", ...args))).toEqual([header, ...want]);
      expect(rows(ok(at, "agent", "roles", ...args, "--no-header"))).toEqual(want);
      expect(JSON.parse(ok(at, "agent", "roles", ...args, "--json"))).toEqual(
        want.map(([name, layers]) => ({ name, layers: (layers as string).split(", ") })),
      );
    }
  });

  it("s-45c3 --all-projects shows every project's own roles", () => {
    const out = ok(`${ws}/proj`, "agent", "roles", "--all-projects", "--json");
    const got = (JSON.parse(out) as { project: string; name: string }[]).map((r) => [
      r.project,
      r.name,
    ]);
    expect(got).toEqual([
      ["", "worker"],
      ["", "wsrole"],
      ["proj", "lead"],
      ["proj", "worker"],
      ["other", "otherrole"],
    ]);
    expect(ok(ws, "agent", "roles", "--all-projects")).toMatch(/^PROJECT +NAME +LAYERS\n/);
    expect(flume(ws, "agent", "roles", "--all-projects", "--project", "proj").status).toBe(2);
  });

  it("s-3a6b every listed role is accepted by flume prime --role", () => {
    const listed = rows(ok(`${ws}/proj`, "agent", "roles", "--no-header")).map((r) => r[0] ?? "");
    expect(listed).not.toContain("ghost");
    for (const r of listed) ok(`${ws}/proj`, "prime", "--name", "a", "--role", r);
    expect(flume(`${ws}/proj`, "prime", "--name", "a", "--role", "ghost").status).toBe(1);
  });

  it("s-9f14 no roles says how to get some", () => {
    const r = flume(bare, "agent", "roles");
    expect([r.status, r.stdout]).toEqual([0, "NAME  LAYERS\n"]);
    expect(r.stderr).toContain("flume pack install --builtin coordinator");
    expect(ok(bare, "agent", "roles", "--json")).toBe("[]\n");
  });

  it("s-0c6c roles is under flume agent, not a top-level command", () => {
    expect(ok(ws, "--help")).not.toMatch(/^ +roles?\b/m);
    expect(ok(ws, "agent", "--help")).toMatch(/^ +roles\b/m);
  });

  it("s-4698 prime --layers names the command for a missing role", () => {
    const r = flume(ws, "prime", "--layers", "--role", "nope");
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toContain("flume: no role nope (flume agent roles lists the roles)");
  });
});
