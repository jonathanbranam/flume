import { describe, expect, it } from "vitest";
import type { FileEntry, Kind, Lookup } from "../../ui/src/api.ts";
import { splitFrontMatter } from "../../ui/src/frontmatter.tsx";
import { type Context, resolveLink, resolveWiki } from "../../ui/src/links.ts";
import { parsePlace } from "../../ui/src/paths.ts";
import { search, ticketFile } from "../../ui/src/search.ts";
import { targets } from "../../ui/src/targets.ts";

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
const found: Lookup = {
  files: files.map(({ path, kind }) => ({ path, kind })),
  folders: ["docs", "docs/design", "docs/notes", "tasks", "tasks/ui-picker-yatv", "tickets"],
};
const context: Context = { repo: "web", path: "docs/design/daemon.md", found };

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
    expect(resolveWiki("#The Ask", context)).toEqual({ type: "anchor", href: "#the-ask" });
    expect(resolveWiki("../../../x#y", context).type).toBe("missing");
  });
});

describe("links of a text outside its own page", () => {
  const full = "/docs/web/docs/design/daemon.md";

  it("open the full document at a heading, or are text where there is none", () => {
    const at = { ...context, full };
    expect(resolveLink("#part", at)).toEqual({ type: "page", href: `${full}#part` });
    expect(resolveWiki("#The Ask", at)).toEqual({ type: "page", href: `${full}#the-ask` });
    expect(resolveLink("cli.md", at)).toEqual(resolveLink("cli.md", context));
    for (const target of [
      resolveLink("#part", { ...context, full: "" }),
      resolveWiki("#The Ask", { ...context, full: "" }),
    ])
      expect(target.type).toBe("missing");
  });
});

describe("what a document's links ask about", () => {
  const ask = (text: string) => targets(text, "docs/design/daemon.md");

  it("is every path a link, image, definition or wiki link may mean", () => {
    const both = (path: string) => [`docs/design/${path}`, path];
    expect(ask("[a](x.md#h) ![b](p.png?raw=1)").paths).toEqual([...both("x.md"), ...both("p.png")]);
    expect(ask("[a][1]\n\n[1]: <a b.md>\n").paths).toEqual(both("a b.md"));
    expect(ask("[a](../notes/a%20b.md)")).toEqual({ paths: ["docs/notes/a b.md"], names: [] });
    expect(ask("[a](/docs/x.md)").paths).toEqual(["docs/x.md"]);
    expect(ask("| a |\n|---|\n| [[cli\\|label]] [[cli]] |\n")).toMatchObject({ names: ["cli"] });
    expect(ask("[[cli#Part|label]]")).toEqual({
      paths: ["cli", "cli.md", "docs/design/cli", "docs/design/cli.md"],
      names: ["cli"],
    });
    expect(ask("[[notes/cli]]").names).toEqual([]);
  });

  it("is only what the parts hold, when only parts are shown", () => {
    const text = "[a](/a.md)\n\n## B\n\n[b](/b.md) [c][c]\n\n## D\n\n[[d]]\n\n[c]: /c.md\n";
    const part = targets(text, "x.md", [{ from_line: 3, to_line: 6 }]);
    expect(part).toEqual({ paths: ["b.md", "c.md"], names: [] });
    expect(targets(text, "x.md", []).names).toEqual(["d"]);
  });

  it("is nothing in code, and nothing for links that leave the repo or stay on the page", () => {
    const none = { paths: [], names: [] };
    expect(ask("`[a](x.md)` `[[b]]`\n\n```\n[a](x.md)\n[[b]]\n```\n")).toEqual(none);
    expect(ask("[a](https://example.com/x.md) <https://example.com> [b](#part) [[#part]]")).toEqual(
      none,
    );
    expect(ask("[a](../../../../x.md) plain text")).toEqual(none);
    expect(ask("[top](/) and [[.]]").paths).not.toContain("");
  });

  it("asks for a name as the page reads it, however it is encoded", () => {
    for (const href of ["<100% \u00e9.md>", "100%25%20%C3%A9.md", "<100%%20\u00e9.md>"])
      expect(ask(`[a](${href})`).paths).toContain("100% \u00e9.md");
    const files = [{ path: "100% \u00e9.md", kind: "markdown" as const }];
    const at = { repo: "web", path: "README.md", found: { files, folders: [] } };
    expect(resolveLink("100%25%20%C3%A9.md", at).type).toBe("page");
  });
});

describe("addresses", () => {
  it("reads the repo, the path and whether it is a folder", () => {
    expect(parsePlace("/docs")).toEqual({ path: "", folder: true });
    expect(parsePlace("/waiting")).toEqual({ path: "", folder: true, waiting: true });
    expect(parsePlace("/docs/waiting")).toMatchObject({ repo: "waiting", path: "" });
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
