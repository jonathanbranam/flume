// What the pages read from a folder's reply.
import { describe, expect, it } from "vitest";
import type { Folder, Kind } from "../../ui/src/api.ts";
import { isTask, neighbours, taskParts } from "../../ui/src/folder.ts";

const kindOf = (name: string): Kind =>
  name.endsWith(".md") ? "markdown" : name.endsWith(".png") ? "image" : "text";

/** A folder as the API answers it, holding these files in this order. */
const folder = (...names: string[]): Folder => ({
  repo: "root",
  path: "tasks/a",
  folders: [],
  version: "v",
  names_version: "n",
  files: names.map((name) => ({
    name,
    path: `tasks/a/${name}`,
    kind: kindOf(name),
    changed: "2027-01-01T12:00:00.000Z",
    size: 1,
  })),
});

describe("isTask", () => {
  it("is so only with both task.yaml and body.md", () => {
    expect(isTask(folder("body.md", "task.yaml"))).toBe(true);
    expect(isTask(folder("readme.md", "task.yaml"))).toBe(false);
    expect(isTask(folder("body.md"))).toBe(false);
    expect(isTask(folder())).toBe(false);
  });
});

describe("taskParts", () => {
  const names = (...files: string[]) => taskParts(folder(...files)).map((part) => part.name);

  it("puts body first and comments last, and keeps the order of the others", () => {
    expect(
      names("a.md", "body.md", "comments.md", "design.md", "history.jsonl", "task.yaml", "z.md"),
    ).toEqual(["body", "a", "design", "z", "comments"]);
    expect(names("body.md", "task.yaml")).toEqual(["body"]);
  });

  it("gives each part its path, and leaves out what is not Markdown", () => {
    expect(taskParts(folder("body.md", "shot.png", "task.yaml"))).toEqual([
      { name: "body", path: "tasks/a/body.md" },
    ]);
  });
});

describe("neighbours", () => {
  /** The names before and after `name`. */
  const around = (name: string, ...files: string[]) => {
    const { previous, next } = neighbours(folder(...files), `tasks/a/${name}`);
    return [previous?.name, next?.name];
  };

  it("gives the file before and after in the reply's order", () => {
    const files = ["b.md", "a.txt", "c.md"];
    expect(around("b.md", ...files)).toEqual([undefined, "a.txt"]);
    expect(around("a.txt", ...files)).toEqual(["b.md", "c.md"]);
    expect(around("c.md", ...files)).toEqual(["a.txt", undefined]);
    expect(around("b.md", "b.md")).toEqual([undefined, undefined]);
  });

  it("passes over images at either end and between", () => {
    const files = ["a.png", "b.md", "c.png", "d.png", "e.md", "f.png"];
    expect(around("b.md", ...files)).toEqual([undefined, "e.md"]);
    expect(around("e.md", ...files)).toEqual(["b.md", undefined]);
  });

  it("gives none for a file that is not in the reply", () => {
    expect(around(".hidden.md", "a.md", "b.md")).toEqual([undefined, undefined]);
  });
});
