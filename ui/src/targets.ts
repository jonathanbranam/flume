// What a document's links have to ask the daemon about, found by parsing it as the page does.
import remarkParse from "remark-parse";
import { unified } from "unified";
import { type Asks, linkAsks, wikiAsks } from "./links.ts";
import { type Lines, remarkPlugins } from "./plugins.ts";

type Node = {
  type: string;
  url?: string;
  data?: { hProperties?: Record<string, unknown> };
  children?: Node[];
};

const parser = unified().use(remarkParse);

export type Targets = { paths: string[]; names: string[] };

/** Every link into the repo is written with one of these. */
const MAY_LINK = /\]\(|\]:|\[\[/;

/**
 * The paths and names that the links and images of the Markdown `text` (without its front matter)
 * may mean, or those in `parts` of it; `path` is the document's own.
 */
export function targets(text: string, path: string, parts?: Lines[]): Targets {
  const paths = new Set<string>();
  const names = new Set<string>();
  const add = (asks: Asks | undefined) => {
    for (const one of asks?.paths ?? []) paths.add(one);
    if (asks?.name !== undefined) names.add(asks.name);
  };
  const walk = (node: Node) => {
    const wiki = node.data?.hProperties?.["data-wiki"];
    if (typeof wiki === "string") add(wikiAsks(wiki, path));
    else if (node.type === "link" || node.type === "image" || node.type === "definition")
      add(linkAsks(node.url ?? "", path));
    node.children?.forEach(walk);
  };
  if (MAY_LINK.test(text)) {
    const reader = parser().use(remarkPlugins(parts));
    walk(reader.runSync(reader.parse(text)) as Node);
  }
  return { paths: [...paths], names: [...names] };
}
