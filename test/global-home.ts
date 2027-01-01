// What the whole run shares (fl-p4qx, 8ess): one HOME, a new folder with a git identity in it,
// removed afterwards, and none of the variables that tie a process to the agent, the tmux pane or
// the daemon of whoever runs the tests. So no test reads or writes their home folder, labels their
// pane or asks their daemon. Vitest runs this before it starts a worker, so every test file, and
// every process it starts, inherits it. A test that needs one of these variables sets it itself.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default function setup(): () => void {
  const home = mkdtempSync(join(tmpdir(), "flume-test-home-"));
  writeFileSync(join(home, ".gitconfig"), "[user]\n\tname = t\n\temail = t@example.com\n");
  process.env.HOME = home;
  // Where flume keeps its cache in this HOME (bin/flume.js), over any value the person has. Named here
  // too, so that tests with a home folder of their own share one warm cache (2j3f).
  process.env.NODE_COMPILE_CACHE = join(home, ".cache", "flume", "compile");
  // These name a config folder or file directly, so a HOME of our own does not cover them.
  delete process.env.XDG_CONFIG_HOME;
  delete process.env.GIT_CONFIG_GLOBAL;
  for (const name of Object.keys(process.env))
    if (/^(AGENT_|FLUME_|TMUX|CLAUDE)/.test(name)) delete process.env[name];
  // With no variable set, tmux finds the real server by itself; here it finds an empty folder.
  process.env.TMUX_TMPDIR = join(home, "tmux");
  mkdirSync(process.env.TMUX_TMPDIR);
  return () => rmSync(home, { recursive: true, force: true, maxRetries: 3 });
}
