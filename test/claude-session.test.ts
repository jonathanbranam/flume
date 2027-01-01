import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { processStart } from "../src/core/agents.ts";
import { claudeStatus } from "../src/core/claude-session.ts";
import { claudeState, fakeLauncher, killAllFakes } from "./fake-process.ts";

const saved = { HOME: process.env.HOME, CONFIG: process.env.CLAUDE_CONFIG_DIR };
let dir: string;
let config: string;
let launcher: number;
let claude: number;
let start: string;

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "flume-claude-"));
  config = join(dir, ".claude");
  process.env.HOME = dir;
  delete process.env.CLAUDE_CONFIG_DIR;
  ({ launcher, claude } = await fakeLauncher());
  start = processStart(launcher) as string;
});
afterEach(() => {
  killAllFakes();
  process.env.HOME = saved.HOME;
  if (saved.CONFIG === undefined) delete process.env.CLAUDE_CONFIG_DIR;
  else process.env.CLAUDE_CONFIG_DIR = saved.CONFIG;
  rmSync(dir, { recursive: true, force: true });
});

const raw = (text: string) => {
  mkdirSync(join(config, "sessions"), { recursive: true });
  writeFileSync(join(config, "sessions", `${claude}.json`), text);
};

describe("the state of an agent's Claude Code", () => {
  it("each status", () => {
    for (const s of ["busy", "idle", "shell", "waiting"]) {
      claudeState(config, claude, s);
      expect(claudeStatus(launcher, start)).toBe(s);
    }
  });

  it("anything unexpected is unknown", () => {
    expect(claudeStatus(launcher, start)).toBe("unknown");
    for (const text of ["", '{"pid": 1, "sta', "null", "[]", '{"status": "idle"}']) {
      raw(text);
      expect(claudeStatus(launcher, start)).toBe("unknown");
    }
    for (const s of ["pondering", 1, null, undefined]) {
      claudeState(config, claude, s);
      expect(claudeStatus(launcher, start)).toBe("unknown");
    }
    claudeState(config, claude, "idle");
    expect(claudeStatus(launcher, "not a time")).toBe("unknown");
    expect(claudeStatus(Number.NaN, start)).toBe("unknown");
  });

  it("a file left by an earlier process, and one of the launcher's own second", () => {
    const second = Date.parse(start);
    claudeState(config, claude, "idle", second - 1);
    expect(claudeStatus(launcher, start)).toBe("unknown");
    claudeState(config, claude, "idle", second);
    expect(claudeStatus(launcher, start)).toBe("idle");
  });

  it("a file of a grandchild, and the nearest of two", () => {
    // This process is the launcher's parent, so the launcher is the nearer and its child the farther.
    const here = processStart(process.pid) as string;
    claudeState(config, claude, "busy");
    expect(claudeStatus(process.pid, here)).toBe("busy");
    claudeState(config, launcher, "idle");
    expect(claudeStatus(process.pid, here)).toBe("idle");
    // A left-over file is as good as none.
    claudeState(config, launcher, "idle", 0);
    expect(claudeStatus(process.pid, here)).toBe("busy");
  });

  it("the file of a process that is not below the launcher does not count", async () => {
    const other = await fakeLauncher();
    claudeState(config, other.claude, "idle");
    expect(claudeStatus(launcher, start)).toBe("unknown");
  });

  it("CLAUDE_CONFIG_DIR", () => {
    claudeState(config, claude, "busy");
    process.env.CLAUDE_CONFIG_DIR = join(dir, "elsewhere");
    expect(claudeStatus(launcher, start)).toBe("unknown");
    claudeState(join(dir, "elsewhere"), claude, "idle");
    expect(claudeStatus(launcher, start)).toBe("idle");
  });

  it("a killed fake launcher leaves no child behind", async () => {
    killAllFakes();
    const alive = () => spawnSync("ps", ["-p", String(claude)]).status === 0;
    for (let i = 0; i < 100 && alive(); i++) await new Promise((r) => setTimeout(r, 20));
    expect(alive()).toBe(false);
  });
});
