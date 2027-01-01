// The tests reach nothing of whoever runs them (8ess, i-1de4). This file clears and sets nothing:
// it checks what every test file gets from test/global-home.ts and test/empty-folder.ts.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findWorkspace } from "../src/daemon/index.ts";

const bin = fileURLToPath(new URL("../bin/flume.js", import.meta.url));

describe("what a test gets from its surroundings", () => {
  it("no variable of an agent, flume, tmux or Claude Code", () => {
    const set = Object.keys(process.env).filter((n) => /^(AGENT_|FLUME_|TMUX|CLAUDE)/.test(n));
    expect(set).toEqual(["TMUX_TMPDIR"]);
    expect(homedir()).toContain("flume-test-home-");
    expect(process.env.TMUX_TMPDIR).toBe(join(homedir(), "tmux"));
  });

  it("a current folder in no workspace", () => {
    expect(findWorkspace(process.cwd())).toBeUndefined();
  });

  it("no tmux server", () => {
    const r = spawnSync("tmux", ["list-panes", "-a"], { encoding: "utf8" });
    expect(r.status).not.toBe(0);
    expect(r.stdout ?? "").toBe("");
  });
});

describe("the cache that makes flume start faster (2j3f)", () => {
  let dir = "";
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "flume-cache-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));

  /** flume --version with nothing in its environment but PATH and this HOME. */
  const version = (home: string) =>
    spawnSync(process.execPath, [bin, "--version"], {
      encoding: "utf8",
      env: { PATH: process.env.PATH, HOME: home },
    });

  it("lies below HOME, the run's own and that of a test with an environment of its own", () => {
    expect(process.env.NODE_COMPILE_CACHE).toBe(join(homedir(), ".cache/flume/compile"));
    const home = join(dir, "home");
    mkdirSync(home);
    expect(version(home).status).toBe(0);
    expect(existsSync(join(home, ".cache/flume/compile"))).toBe(true);
  });

  it("is no error where it cannot be written", () => {
    const home = join(dir, "a-file");
    writeFileSync(home, "");
    const r = version(home);
    expect([r.status, r.stderr]).toEqual([0, ""]);
  });
});
