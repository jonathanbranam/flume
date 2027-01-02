// 64pz: flume makes the anchors of a document's headings itself, for the addresses it prints. They
// have to be those of the page.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { headingAnchors } from "../../src/core/requests.ts";
import { Markdown } from "../../ui/src/Markdown.tsx";

const TEXT = `# The design of \`flume task_requests\`

## A [link](https://example.com/a_b "title") and [\`code\`](x.md) in it
## See [[ui-docs-64pz|the other task]] first
## See [[ui-docs-64pz]] first
## An _important_ word, __two of them__ and ___three___
## An *important* word, **two of them** and ~~none~~
## snake_case_name and _a snake_case_ name
## \`_code_\` and \`[[a|b]]\` stay
## Escaped \\_word\\_ and \\[brackets\\] and \\*stars\\*
## A picture ![of it](shot.png) here
## Größe & Maß: 100 %
## Q &amp; A <b>bold</b>
## ???
## !!!
## Same words
## Same words
### Same words
## same-words-1
## i-5f01 A request to the human says exactly what to look at
## Closed ##

\`\`\`
# not a heading
\`\`\`
`;

describe("anchors of headings", () => {
  it("s-2cd3 the anchor is the one of the page", () => {
    const html = renderToStaticMarkup(
      <Markdown
        text={TEXT}
        context={{ repo: "web", path: "a.md", found: { files: [], folders: [] } }}
      />,
    );
    const ids = [...html.matchAll(/<h[1-6] id="([^"]*)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(20);
    expect(headingAnchors(TEXT).map((h) => h.anchor)).toEqual(ids);
  });
});
