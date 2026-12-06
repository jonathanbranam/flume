import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { release } from "../scripts/release.js";

const env = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
};
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
}

function repo(changelog: string): string {
  const dir = mkdtempSync(join(tmpdir(), "release-"));
  dirs.push(dir);
  git(dir, "init", "-q", "-b", "main");
  writeFileSync(join(dir, "package.json"), '{\n  "version": "0.2.0"\n}\n');
  writeFileSync(join(dir, "CHANGELOG.md"), changelog);
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "scaffold");
  return dir;
}

const OLD = "## 0.1.0 - 2026-01-01\n\n- Added: old (x-1)\n";
const subject = (d: string) => git(d, "log", "-1", "--format=%s");

describe("release step", () => {
  it("renames Unreleased to the new version's dated section", () => {
    const d = repo(`# Changelog\n\n## Unreleased\n\n### Added\n\n- Added: new (x-2)\n\n${OLD}`);
    const r = release(d, "2026-02-02");
    expect(r.ok).toBe(true);
    expect(readFileSync(join(d, "CHANGELOG.md"), "utf8")).toBe(
      `# Changelog\n\n## Unreleased\n\n## 0.2.0 - 2026-02-02\n\n- Added: new (x-2)\n\n${OLD}`,
    );
    expect(subject(d)).toBe("Release 0.2.0");
    expect(git(d, "show", "--name-only", "--format=", "HEAD")).toBe("CHANGELOG.md");
  });

  it("does nothing when the version already has a section", () => {
    const text = `# Changelog\n\n## Unreleased\n\n- Changed: tests (x-3)\n\n## 0.2.0 - 2026-02-01\n\n- Added: a (x-2)\n`;
    const d = repo(text);
    const before = git(d, "rev-parse", "HEAD");
    expect(release(d, "2026-02-02").ok).toBe(true);
    expect(git(d, "rev-parse", "HEAD")).toBe(before);
    expect(readFileSync(join(d, "CHANGELOG.md"), "utf8")).toBe(text);
  });

  it("does nothing when Unreleased is empty", () => {
    const d = repo(`# Changelog\n\n## Unreleased\n\n${OLD}`);
    const before = git(d, "rev-parse", "HEAD");
    expect(release(d, "2026-02-02").ok).toBe(true);
    expect(git(d, "rev-parse", "HEAD")).toBe(before);
  });

  it("refuses when the worktree has other uncommitted changes", () => {
    const d = repo(`# Changelog\n\n## Unreleased\n\n- Added: new (x-2)\n\n${OLD}`);
    writeFileSync(join(d, "package.json"), '{\n  "version": "0.2.0", "x": 1\n}\n');
    const r = release(d, "2026-02-02");
    expect(r.ok).toBe(false);
    expect(r.message).toContain("uncommitted");
    expect(subject(d)).toBe("scaffold");
  });
});
