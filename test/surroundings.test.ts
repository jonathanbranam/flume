// The tests reach nothing of whoever runs them (8ess, i-1de4). This file clears and sets nothing:
// it checks what every test file gets from test/global-home.ts and test/empty-folder.ts.
import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findWorkspace } from "../src/daemon/index.ts";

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
