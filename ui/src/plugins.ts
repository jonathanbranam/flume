// Changes to the parsed document, made after the whole text is parsed (never before).
import remarkGfm from "remark-gfm";
import { slugify } from "./links.ts";

type Node = {
  type: string;
  value?: string;
  url?: string;
  tagName?: string;
  data?: { hProperties?: Record<string, unknown> };
  properties?: Record<string, unknown>;
  children?: Node[];
};

const WIKI = /\[\[([^[\]|\n]+?)(?:\|([^[\]\n]+?))?\]\]/g;

function splitWiki(value: string): Node[] {
  const out: Node[] = [];
  let end = 0;
  for (const match of value.matchAll(WIKI)) {
    const [all, target = "", label] = match;
    if (match.index > end) out.push({ type: "text", value: value.slice(end, match.index) });
    out.push({
      type: "link",
      url: "",
      data: { hProperties: { "data-wiki": target.trim() } },
      children: [{ type: "text", value: (label ?? target).trim() }],
    });
    end = match.index + all.length;
  }
  if (end < value.length) out.push({ type: "text", value: value.slice(end) });
  return out;
}

/** Turns [[target]] and [[target|label]] in text (not in code or links) into marked links. */
export function remarkWikiLinks() {
  const walk = (node: Node) => {
    if (!node.children || node.type === "link" || node.type === "linkReference") return;
    node.children = node.children.flatMap((child) => {
      if (child.type === "text") return splitWiki(child.value ?? "");
      walk(child);
      return [child];
    });
  };
  return walk;
}

const HTML_BLOCK_PARENTS = new Set(["root", "blockquote", "listItem", "footnoteDefinition"]);

/** Raw HTML is shown as the text it is: a block of it as a code block, which keeps its lines. */
export function remarkHtmlAsText() {
  const walk = (node: Node) => {
    node.children = node.children?.map((child) => {
      if (child.type === "html") {
        const type = HTML_BLOCK_PARENTS.has(node.type) ? "code" : "text";
        return { type, value: child.value };
      }
      walk(child);
      return child;
    });
  };
  return walk;
}

/** What a document is parsed with, to show it and to find where its links lead. */
export const remarkPlugins = [remarkGfm, remarkWikiLinks, remarkHtmlAsText];

const textOf = (node: Node): string =>
  node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join("");

/** Gives each heading an id, so that #section links and the Contents sheet can reach it. */
export function rehypeHeadingIds() {
  return (tree: Node) => {
    const used = new Set<string>();
    const walk = (node: Node) => {
      if (node.type === "element" && /^h[1-6]$/.test(node.tagName ?? "") && !node.properties?.id) {
        const slug = slugify(textOf(node)) || "section";
        let id = slug;
        for (let n = 1; used.has(id); n++) id = `${slug}-${n}`;
        used.add(id);
        node.properties = { ...node.properties, id };
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}
