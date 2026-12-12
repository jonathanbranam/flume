import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addComment,
  createTask,
  headingProblems,
  headings,
  retitleTask,
  updateTask,
} from "../src/core/index.ts";
import { currentForm } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "flume-headings-"));
  mkdirSync(join(root, ".flume"));
  writeFileSync(join(root, ".flume", "config.yaml"), "root: .\n");
  currentForm(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const file = (e: { path: string }, f: string) => join(root, e.path, f);
const read = (e: { path: string }, f: string) => readFileSync(file(e, f), "utf8");
const task = (title: string, body?: string) =>
  createTask(root, { area: "misc", title, kind: "chore", body });
const check = () => {
  const r = spawnSync("node", [bin, "check"], { cwd: root, encoding: "utf8" });
  return { code: r.status, out: r.stdout.split("\n").filter(Boolean) };
};

describe("headings of task files", () => {
  it("s-6e1c a given body gets the title heading", () => {
    expect(read(task("Fix it", "Details here\n"), "body.md")).toBe("# Fix it\n\nDetails here\n");
  });

  it("s-336d a given body with its own H1", () => {
    const body = "<!-- note -->\n# My heading\n\nText\n";
    expect(read(task("Fix it", body), "body.md")).toBe(body);
  });

  it("s-6ff2 retitling changes the heading that is the title", () => {
    const a = task("Old title");
    updateTask(root, a.nameId, { title: "New title" });
    expect(read(a, "body.md")).toBe("# New title\n\n## The ask\n\n");
    retitleTask(root, a.nameId, "Newer");
    expect(read(a, "body.md")).toBe("# Newer\n\n## The ask\n\n");
  });

  it("s-36db retitling leaves another heading alone", () => {
    const a = task("Old title", "# My heading\n\nOld title\n");
    updateTask(root, a.nameId, { title: "New title" });
    expect(read(a, "body.md")).toBe("# My heading\n\nOld title\n");
  });

  it("s-de7ce a comment is appended to an older comments.md", () => {
    const a = task("Plain");
    const old = "### 2026-11-17 14:05 -05:00, scout\n\nFirst\n";
    writeFileSync(file(a, "comments.md"), old);
    addComment(root, a.stem, "Second", "remus");
    const text = read(a, "comments.md");
    expect(text.startsWith(`${old}\n## `)).toBe(true);
    expect(text).toMatch(/, remus\n\nSecond\n$/);
  });

  it("s-ab87 check reports bad headings and rewrites nothing", () => {
    const none = task("None");
    const two = task("Two");
    const skip = task("Skip");
    writeFileSync(file(none, "body.md"), "## The ask\n\n");
    writeFileSync(file(two, "body.md"), "# One\n\n# Two\n");
    writeFileSync(file(skip, "comments.md"), "# Comments\n\n### x, y\n\nz\n");
    const r = check();
    expect(r.code).toBe(1);
    expect(r.out.sort()).toEqual(
      [
        `${none.path}: body.md has no H1`,
        `${two.path}: body.md has more than one H1 (line 3)`,
        `${skip.path}: comments.md skips a heading level (line 3)`,
      ].sort(),
    );
    expect(read(none, "body.md")).toBe("## The ask\n\n");
  });

  it("s-5503 headings in code and comments are text", () => {
    task("Code", "# Code\n\n```sh\n# not a heading\n```\n\n<!--\n# nor this\n-->\n");
    expect(check()).toEqual({ code: 0, out: [] });
  });

  it("s-f9b0 a bad body does not block a link", () => {
    const a = task("First");
    const b = createTask(root, {
      area: "misc",
      title: "Second",
      kind: "chore",
      body: "### Deep\n",
      related: [a.nameId],
    });
    expect(read(b, "body.md")).toBe("# Second\n\n### Deep\n");
    updateTask(root, b.nameId, { title: "Third" });
    expect(read(b, "body.md")).toBe("# Third\n\n### Deep\n");
  });

  it("s-b1b9 files shipped with flume have one H1 and skip no level", () => {
    const top = fileURLToPath(new URL("..", import.meta.url));
    for (const dir of ["base", "packs"]) {
      const files = (readdirSync(join(top, dir), { recursive: true }) as string[]).filter((f) =>
        f.endsWith(".md"),
      );
      expect(files.length).toBeGreaterThan(0);
      for (const f of files) {
        const text = readFileSync(join(top, dir, f), "utf8");
        expect(headingProblems(text), `${dir}/${f}`).toEqual([]);
        expect(headings(text)[0]?.atTop, `${dir}/${f}`).toBe(true);
      }
    }
  });
});
