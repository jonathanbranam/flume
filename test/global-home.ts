// One HOME for the whole run (fl-p4qx): a new folder with a git identity in it, removed afterwards,
// so no test reads or writes the home folder of whoever runs them. Vitest runs this before it
// starts a worker, so every test file, and every process it starts, inherits it.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export default function setup(): () => void {
  const home = mkdtempSync(join(tmpdir(), "flume-test-home-"));
  writeFileSync(join(home, ".gitconfig"), "[user]\n\tname = t\n\temail = t@example.com\n");
  process.env.HOME = home;
  // These name a config folder or file directly, so a HOME of our own does not cover them.
  delete process.env.XDG_CONFIG_HOME;
  delete process.env.GIT_CONFIG_GLOBAL;
  delete process.env.CLAUDE_CONFIG_DIR;
  return () => rmSync(home, { recursive: true, force: true, maxRetries: 3 });
}
