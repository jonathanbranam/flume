// Parts of a document shown by themselves (umn9): what stays, and what it takes from the rest.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { WaitingRequest } from "../../ui/src/api.ts";
import { bodyOf } from "../../ui/src/load.ts";
import { Markdown } from "../../ui/src/Markdown.tsx";
import type { Lines } from "../../ui/src/plugins.ts";

const context = { repo: "web", path: "a.md", found: { files: [], folders: [] }, full: "" };
const html = (text: string, parts?: Lines[], prefix = "one-") =>
  renderToStaticMarkup(createElement(Markdown, { text, context, parts, prefix }));
/** The lines from the one that starts with `from` to the one before `to`. */
const lines = (text: string, from: string, to?: string): Lines => {
  const all = text.split("\n");
  const start = all.findIndex((line) => line.startsWith(from));
  const end = to === undefined ? all.length : all.findIndex((line) => line.startsWith(to));
  return { from_line: start + 1, to_line: end };
};
const ids = (markup: string) => [...markup.matchAll(/ id="([^"]*)"/g)].map((match) => match[1]);

const TEXT = `# Top

Before.

> [quoted]: https://example.com/quoted

## Shown

See [there], [quoted] and a note[^n].

\`\`\`md
## not a heading
\`\`\`

<b>raw</b>

- a list

## After

Another note[^m].

[there]: https://example.com/there
[^n]: The note, with a [link](https://example.com/note).
[^m]: The other note.
`;

describe("the parts of a document", () => {
  it("are all blocks of their lines and no others", () => {
    const shown = html(TEXT, [lines(TEXT, "## Shown", "## After")]);
    for (const text of ["Shown", "## not a heading", "&lt;b&gt;raw&lt;/b&gt;", "a list"])
      expect(shown).toContain(text);
    for (const text of ["Top", "Before.", "After", "Another note", "The other note."])
      expect(shown).not.toContain(text);
  });

  it("keep the links and footnotes that are defined elsewhere, also in a quote", () => {
    const shown = html(TEXT, [lines(TEXT, "## Shown", "## After")]);
    expect(shown).toContain('href="https://example.com/there"');
    expect(shown).toContain('href="https://example.com/quoted"');
    expect(shown).toContain("The note, with a");
  });

  it("are several, in the order of the text, or the whole text when none is given", () => {
    const two = [lines(TEXT, "## After"), { from_line: 3, to_line: 3 }];
    const shown = html(TEXT, two);
    expect(shown.indexOf("Before.")).toBeLessThan(shown.indexOf("Another note"));
    expect(shown).not.toContain("Shown");
    expect(html(TEXT, [])).toBe(html(TEXT));
    expect(html(TEXT)).toContain("Before.");
  });

  it("share no id with another text, and their headings have none", () => {
    const [one, other] = [html(TEXT, [], "one-"), html(TEXT, [], "other-")];
    expect(ids(one)).toContain("one-footnote-label");
    expect(ids(one).filter((id) => ids(other).includes(id))).toEqual([]);
    expect(one).not.toMatch(/<h2[^>]* id="(?!one-footnote-label)/);
    // Each footnote leads to its own note and back, though headings lead nowhere here.
    for (const [, id] of one.matchAll(/href="#([^"]*)"/g)) expect(ids(one)).toContain(id);
    expect(one).toContain('aria-describedby="one-footnote-label"');
  });

  it("have the lines of the file, also under front matter", () => {
    const text = `---\na: 1\n---\n${TEXT}`;
    const request = { text, sections: [lines(text, "## Shown", "## After")] };
    const { front, body, parts } = bodyOf(request as WaitingRequest);
    expect([front, body]).toEqual(["a: 1\n", TEXT]);
    expect(parts).toEqual([lines(TEXT, "## Shown", "## After")]);
  });
});
