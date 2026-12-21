import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without types
import { checkVersionGuard } from "../scripts/version-guard.js";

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

function git(cwd: string, ...args: string[]) {
  execFileSync("git", args, { cwd, env, stdio: "ignore" });
}

function repo(): string {
  const dir = mkdtempSync(join(tmpdir(), "version-guard-"));
  dirs.push(dir);
  git(dir, "init", "-q", "-b", "main");
  writeFile(dir, "package.json", '{\n  "version": "0.0.1",\n  "dependencies": {}\n}\n');
  writeFile(dir, "src/a.ts", "export const a = 1;\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "scaffold");
  return dir;
}

function writeFile(dir: string, path: string, text: string) {
  const full = join(dir, path);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, text);
}

function commitAll(dir: string, message: string) {
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", message);
}

describe("version guard", () => {
  it("passes on main right after a version bump", () => {
    const dir = repo();
    writeFile(dir, "package.json", '{\n  "version": "0.0.2",\n  "dependencies": {}\n}\n');
    writeFile(dir, "src/a.ts", "export const a = 2;\n");
    commitAll(dir, "change and bump");
    expect(checkVersionGuard(dir).ok).toBe(true);
  });

  it("fails on main when src/ changed without a version bump", () => {
    const dir = repo();
    writeFile(dir, "src/a.ts", "export const a = 2;\n");
    commitAll(dir, "change without bump");
    const result = checkVersionGuard(dir);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("src/a.ts");
  });

  it("fails on main when bin/ changed after the last bump", () => {
    const dir = repo();
    writeFile(dir, "package.json", '{\n  "version": "0.0.2",\n  "dependencies": {}\n}\n');
    commitAll(dir, "bump");
    writeFile(dir, "bin/flume.js", "#!/usr/bin/env node\n");
    commitAll(dir, "add bin");
    expect(checkVersionGuard(dir).ok).toBe(false);
  });

  it("fails on main when ui/ changed after the last bump", () => {
    const dir = repo();
    writeFile(dir, "package.json", '{\n  "version": "0.0.2",\n  "dependencies": {}\n}\n');
    commitAll(dir, "bump");
    writeFile(dir, "ui/src/a.ts", "export const a = 1;\n");
    commitAll(dir, "add ui");
    expect(checkVersionGuard(dir).ok).toBe(false);
  });

  it("passes on main when only docs changed after the last bump", () => {
    const dir = repo();
    writeFile(dir, "docs/x.md", "# x\n");
    commitAll(dir, "docs only");
    expect(checkVersionGuard(dir).ok).toBe(true);
  });

  it("skips a worker branch even when it changed src/ without bumping", () => {
    const dir = repo();
    git(dir, "checkout", "-q", "-b", "bridle/work");
    writeFile(dir, "src/a.ts", "export const a = 3;\n");
    commitAll(dir, "worker change");
    const result = checkVersionGuard(dir);
    expect(result.ok).toBe(true);
    expect(result.message).toContain("skipped");
  });
});
