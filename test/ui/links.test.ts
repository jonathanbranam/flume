import { describe, expect, it } from "vitest";
import type { FileEntry, Kind } from "../../ui/src/api.ts";
import { splitFrontMatter } from "../../ui/src/frontmatter.tsx";
import { type Context, resolveLink, resolveWiki } from "../../ui/src/links.ts";
import { parsePlace } from "../../ui/src/paths.ts";
import { search, ticketFile } from "../../ui/src/search.ts";

const file = (path: string, kind: Kind = "markdown"): FileEntry => ({
  repo: "web",
  path,
  kind,
  changed: "2026-12-01T00:00:00Z",
});

const files = [
  file("README.md"),
  file("docs/design/cli.md"),
  file("docs/design/daemon.md"),
  file("docs/notes/a b.md"),
  file("docs/notes/cli.md"),
  file("docs/shot.png", "image"),
  file("tasks/ui-picker-yatv/body.md"),
  file("tasks/ui-picker-yatv/comments.md"),
  file("tickets/ui-documents-hpcm.md"),
];
const context: Context = { repo: "web", path: "docs/design/daemon.md", files };

describe("links of a document", () => {
  it("opens relative and repo-relative paths in the same repo", () => {
    const page = { type: "page", href: "/docs/web/docs/design/cli.md" };
    expect(resolveLink("cli.md", context)).toEqual(page);
    expect(resolveLink("./cli.md", context)).toEqual(page);
    expect(resolveLink("docs/design/cli.md", context)).toEqual(page);
    expect(resolveLink("../notes/a%20b.md#two", context)).toEqual({
      type: "page",
      href: "/docs/web/docs/notes/a%20b.md#two",
    });
    expect(resolveLink("../notes", context)).toEqual({
      type: "page",
      href: "/docs/web/docs/notes/",
    });
  });

  it("leaves URLs as they are and missing files as text", () => {
    expect(resolveLink("https://example.com/x", context).type).toBe("external");
    expect(resolveLink("gone.md", context).type).toBe("missing");
    expect(resolveLink("../../../other/x.md", context).type).toBe("missing");
  });

  it("resolves wiki targets, a bare name only when one file has it", () => {
    expect(resolveWiki("docs/design/cli", context)).toEqual({
      type: "page",
      href: "/docs/web/docs/design/cli.md",
    });
    // The one beside the document wins over a second file of the name.
    expect(resolveWiki("cli", context)).toMatchObject({ href: "/docs/web/docs/design/cli.md" });
    expect(resolveWiki("cli", { ...context, path: "README.md" }).type).toBe("missing");
    expect(resolveWiki("README#The Ask", context)).toMatchObject({
      href: "/docs/web/README.md#the-ask",
    });
    expect(resolveWiki("nothing", context).type).toBe("missing");
  });
});

describe("addresses", () => {
  it("reads the repo, the path and whether it is a folder", () => {
    expect(parsePlace("/docs")).toEqual({ path: "", folder: true });
    expect(parsePlace("/docs/web")).toEqual({ repo: "web", path: "", folder: true });
    expect(parsePlace("/docs/web/docs/")).toEqual({ repo: "web", path: "docs", folder: true });
    expect(parsePlace("/docs/web/a%20b.md")).toEqual({
      repo: "web",
      path: "a b.md",
      folder: false,
    });
  });
});

describe("finding a file", () => {
  it("matches letters of the name in order, with gaps, before letters of the path", () => {
    expect(search("dmn", files)[0]?.path).toBe("docs/design/daemon.md");
    expect(search("picker", files)[0]?.path).toBe("tasks/ui-picker-yatv/body.md");
    expect(search("zzz", files)).toEqual([]);
    expect(search("d", files).length).toBeLessThanOrEqual(7);
  });

  it("knows a ticket by its ID, with or without a prefix", () => {
    expect(ticketFile("yatv", files)?.path).toBe("tasks/ui-picker-yatv/body.md");
    expect(ticketFile("fl-hpcm", files)?.path).toBe("tickets/ui-documents-hpcm.md");
    expect(ticketFile("plan", files)).toBeUndefined();
  });
});

describe("front matter", () => {
  it("is the leading --- block, and only that", () => {
    expect(splitFrontMatter("---\na: 1\n---\nbody\n")).toEqual({ front: "a: 1\n", body: "body\n" });
    expect(splitFrontMatter("text\n---\na: 1\n---\n").front).toBeUndefined();
    expect(splitFrontMatter("---\n\nno end\n").front).toBeUndefined();
  });
});
