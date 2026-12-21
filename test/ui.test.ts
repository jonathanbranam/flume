// flume ui link and the messages about the web UI's address (fl-zudr): design/specs/cli.md. Every
// workspace is a temporary one with a HOME of its own; daemons get free ports. Tailscale is never run.
import { type ChildProcess, execFile, execFileSync, spawn } from "node:child_process";
import { cpSync, readdirSync, readFileSync, rmSync, symlinkSync, utimesSync } from "node:fs";
import { type AddressInfo, createServer } from "node:net";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { startDaemon, writeRecord } from "../src/daemon/index.ts";
import { startText } from "../src/migrations/format.ts";
import { bin, documentedWorkspace, repo, run, sandbox, write } from "./layout-fixture.ts";
import { serveAddress } from "./serve-ready.ts";

const { top, env } = sandbox("flume-ui-");
afterAll(() => rmSync(top, { recursive: true, force: true }));

const HOST = "https://box.tail1.ts.net";
let n = 0;

const config = (ws: string, more = "") =>
  write(ws, { ".flume/config.yaml": `root: raft-flume\npush_tasks_repo: false\n${more}` });

/** The documented layout, with files of each sort and `more` in its config.yaml. */
function workspace(more = `ui_url: ${HOST}\ndaemon_port: 4517\n`): string {
  const ws = documentedWorkspace(top, `ws${++n}`, { "guide.md": "guide\n" });
  config(ws, more);
  write(join(ws, "proj"), {
    ".gitignore": "secret.txt\nignored/\n",
    "docs/one.md": "one\n",
    "pic.png": "png\u0000",
    "data.bin": "x\u0000y",
    "secret.txt": "secret\n",
    "ignored/deep.md": "secret\n",
  });
  return ws;
}

const link = (cwd: string, ...args: string[]) => run(env, cwd, ["ui", "link", ...args]);
const url = (cwd: string, ...args: string[]) => {
  const r = link(cwd, ...args);
  expect([r.status, r.stderr], args.join(" ")).toEqual([0, ""]);
  return r.stdout.trimEnd();
};

const freePort = () =>
  new Promise<number>((res) => {
    const s = createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address() as AddressInfo;
      s.close(() => res(port));
    });
  });

describe("flume ui link", () => {
  it("s-c559: prints the address of a document, from any folder, also as JSON", () => {
    const ws = workspace();
    const want = `${HOST}:4517/docs/proj/docs/one.md`;
    expect(url(join(ws, "proj"), "docs/one.md")).toBe(want);
    expect(url(ws, join(ws, "proj", "docs", "one.md"))).toBe(want);
    expect(JSON.parse(url(ws, "proj/docs/one.md", "--json"))).toEqual({ url: want });
  });

  it("s-0444: gives home, folders, images and the flume root an address", () => {
    const ws = workspace();
    const at = `${HOST}:4517/docs`;
    expect(url(ws)).toBe(at);
    expect(url(ws, "proj")).toBe(`${at}/proj/`);
    expect(url(join(ws, "proj"), "docs/")).toBe(`${at}/proj/docs/`);
    expect(url(ws, "proj/pic.png")).toBe(`${at}/proj/pic.png`);
    expect(url(ws, "raft-flume/flume/guide.md")).toBe(`${at}/raft-flume/flume/guide.md`);
  });

  it("s-9d5f: encodes each name, and the daemon answers that address", async () => {
    const ws = workspace("");
    write(join(ws, "proj"), { "a b #1/50% #done?.md": "done\n" });
    const ui = join(ws, "ui");
    write(ui, { "dist/index.html": "<title>ui</title>\n" });
    const d = await startDaemon({ root: join(ws, "raft-flume"), workspace: ws, uiDir: ui });
    try {
      writeRecord(ws, { url: d.url, pid: process.pid, root: join(ws, "raft-flume") });
      // Not spawnSync: the daemon runs in this process.
      const out = await new Promise<string>((res, rej) => {
        execFile(
          "node",
          [bin, "ui", "link", "a b #1/50% #done?.md"],
          { cwd: join(ws, "proj"), env },
          (e, stdout) => (e ? rej(e) : res(stdout.trimEnd())),
        );
      });
      expect(out).toBe(`${d.url}/docs/proj/a%20b%20%231/50%25%20%23done%3F.md`);
      expect((await fetch(out)).status).toBe(200);
    } finally {
      await d.close();
    }
  });

  it("s-fbe9: takes the repo that shows the file when one lies inside another", () => {
    const ws = join(top, `ws${++n}`);
    repo(ws, {
      "flume.yaml": "dir: flume\nprojects:\n  proj: {}\n",
      "flume/migrations.yaml": startText(),
      "README.md": "root\n",
    });
    write(ws, { ".flume/config.yaml": `root: .\nui_url: ${HOST}\n` });
    repo(join(ws, "proj"), { "notes.md": "notes\n" });
    expect(url(ws, "proj/notes.md")).toBe(`${HOST}/docs/proj/notes.md`);
    expect(url(join(ws, "proj"), "../README.md")).toBe(`${HOST}/docs/ws${n}/README.md`);
  });

  it("s-fa89: adds the port only when ui_url names none and daemon_port is not 80 or 443", () => {
    const ws = workspace();
    for (const [more, want] of [
      [`ui_url: ${HOST}:8443\ndaemon_port: 4517\n`, `${HOST}:8443`],
      [`ui_url: ${HOST}\n`, HOST],
      [`ui_url: ${HOST}\ndaemon_port: 80\n`, HOST],
      [`ui_url: ${HOST}\ndaemon_port: 443\n`, HOST],
      [`ui_url: ${HOST}/\ndaemon_port: 4517\n`, `${HOST}:4517`],
    ] as const) {
      config(ws, more);
      expect(url(ws), more).toBe(`${want}/docs`);
    }
  });

  it("s-84b6: says why a path has no address", () => {
    const ws = workspace();
    write(ws, { "notes/n.md": "n\n" });
    write(top, { "outside.md": "out\n" });
    for (const [path, why] of [
      ["proj/secret.txt", "git does not list it"],
      ["proj/data.bin", "not Markdown, a text file or an image"],
      ["proj/.git/config", "nothing under .git"],
      ["proj/ignored", "holds no file it shows"],
      ["notes/n.md", "not in the flume root or a project"],
      [".", "not in the flume root or a project"],
      [join(top, "outside.md"), "outside the workspace"],
      ["proj/none.md", "no such file or folder"],
    ] as const) {
      const r = link(ws, path);
      expect([r.status, r.stdout], path).toEqual([1, ""]);
      expect(r.stderr, path).toContain(why);
    }
  });

  it("s-fde0: with no ui_url and no daemon says no address is configured", () => {
    const ws = workspace("");
    for (const args of [[], ["--json"], ["proj/docs/one.md"]]) {
      const r = link(ws, ...args);
      expect([r.status, r.stdout]).toEqual([1, ""]);
      expect(r.stderr).toContain("no address is configured");
    }
  });

  it("s-87fa: says why a ui_url cannot be read", () => {
    const r = link(workspace("ui_url: box.tail1.ts.net\n"), "--json");
    expect([r.status, r.stdout]).toEqual([1, ""]);
    expect(r.stderr).toMatch(/ui_url in .* is not an address/);
  });
});

/** Run flume serve in `ws` until it is up, stop it, and give what it wrote on standard error. */
async function serveStderr(ws: string): Promise<string> {
  const child: ChildProcess = spawn("node", [bin, "serve"], {
    cwd: ws,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let text = "";
  child.stderr?.on("data", (d: Buffer) => {
    text += String(d);
  });
  const closed = new Promise((r) => child.once("close", r));
  try {
    await serveAddress(child);
  } finally {
    child.kill("SIGTERM");
    await closed;
  }
  return text;
}

describe("flume serve and doctor on the web UI's address", () => {
  it("s-a21f: serve names the address to open", async () => {
    const port = await freePort();
    const said = await serveStderr(workspace(`ui_url: ${HOST}\ndaemon_port: ${port}\n`));
    expect(said).toContain(`${HOST}:${port}/docs`);
    expect(said).not.toContain("set daemon_port");
  });

  it("s-ce13: serve starts and says what is missing or wrong", async () => {
    expect(await serveStderr(workspace(`ui_url: ${HOST}\n`))).toContain("set daemon_port");
    const bad = await serveStderr(workspace("ui_url: box.tail1.ts.net\n"));
    expect(bad).toMatch(/ui_url in .* is not an address/);
  });

  it("s-16c3: doctor prints the address and keeps it out of the saved file", () => {
    const ws = workspace();
    const text = run(env, ws, ["doctor"]);
    expect(text.stdout).toContain(`web UI: open on the phone: ${HOST}:4517/docs`);
    const json = JSON.parse(run(env, ws, ["doctor", "--json"]).stdout);
    expect(json.ui).toEqual({ address: `${HOST}:4517/docs`, problems: [] });
    const dir = join(ws, "raft-flume", "environment");
    const saved = readdirSync(dir).map((f) => readFileSync(join(dir, f), "utf8"));
    expect(saved).toHaveLength(2);
    for (const s of saved) expect(s).not.toMatch(/box\.tail1|4517/);
    config(ws, `ui_url: ${HOST}\n`);
    expect(run(env, ws, ["doctor"]).stdout).toContain("set daemon_port");
  });

  it("s-bfea: doctor names the command when the built UI is missing or old", () => {
    // A flume of its own, so the test does not depend on whether this checkout's UI is built.
    const flume = join(top, "flume");
    const here = new URL("..", import.meta.url).pathname;
    for (const part of ["bin", "src", "package.json"])
      cpSync(join(here, part), join(flume, part), { recursive: true });
    symlinkSync(join(here, "node_modules"), join(flume, "node_modules"));
    const ws = workspace();
    const check = () => {
      const out = execFileSync("node", [join(flume, "bin", "flume.js"), "doctor", "--json"], {
        cwd: ws,
        env,
        encoding: "utf8",
      });
      return (JSON.parse(out).checks as { id: string; status: string; reason: string }[]).find(
        (c) => c.id === "ui-build",
      );
    };
    expect(check()).toMatchObject({ status: "failed" });
    expect(check()?.reason).toContain("not built: in the flume folder, run npm ci --omit=dev");
    write(join(flume, "ui"), { "src/main.tsx": "//\n", "dist/index.html": "<title>ui</title>\n" });
    const later = new Date(Date.now() + 60_000);
    utimesSync(join(flume, "ui", "src", "main.tsx"), later, later);
    expect(check()?.reason).toContain("older than its source");
    expect(check()?.reason).toContain("npm run build");
    const old = new Date(Date.now() - 60_000);
    utimesSync(join(flume, "ui", "src", "main.tsx"), old, old);
    expect(check()).toMatchObject({ status: "ok" });
  });
});

describe("what agents and humans are told", () => {
  it("s-41b4: the prime text names flume ui link", () => {
    const r = run(env, workspace(), ["prime", "--name", "alpha"]);
    expect(r.stdout).toContain("`flume ui link <path>`");
  });

  it("s-5473: help web names the settings, the command and its limits", () => {
    const r = run(env, top, ["help", "web"]);
    expect([r.status, r.stderr]).toEqual([0, ""]);
    for (const part of [
      "npm run build",
      "flume ui link",
      "daemon_port",
      "ui_url",
      "tailscale serve",
      "never runs Tailscale",
      "read-only",
      "no login",
    ])
      expect(r.stdout.replace(/\s+/g, " ")).toContain(part);
  });
});
