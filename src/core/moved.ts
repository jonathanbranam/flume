// "## Using flume" moved from workflow.md to orientation.md in 0.14.0 (fl-apm6). Overlays written
// before then must keep working after a git pull, so their section is read as orientation.md's.
import { headings } from "./headings.ts";
import type { Layer } from "./layers.ts";

export const MOVED_MESSAGE =
  "## Using flume moved to orientation.md in 0.14.0; move this section there";

const TAG = /(?:^|[ \t])@([A-Za-z][A-Za-z0-9_-]*)$/;
const heading = (words: string) => {
  const tag = TAG.exec(words);
  return { name: (tag ? words.slice(0, tag.index) : words).trim().toLowerCase(), tag: tag?.[1] };
};
const blank = (lines: string[]) => lines.every((l) => l.trim() === "");

interface Split {
  /** The workflow layer without the section; undefined when nothing but its H1 was left. */
  workflow?: Layer;
  /** The section as a layer of orientation.md, its headings one level up, keeping line numbers. */
  moved?: Layer;
  /** The section was tagged @remove: the orientation below it is dropped. */
  removes?: boolean;
}

/**
 * Take each overlay's "## Using flume" out of the workflow layers (lowest first). Left alone: a
 * file that replaces the whole workflow, and a section of a workflow that has its own "Using
 * flume" (a replacing file brought one, such as an installed copy of an older built-in workflow).
 */
export function splitMoved(layers: Layer[]): Split[] {
  let own = false;
  return layers.map((layer): Split => {
    const found = headings(layer.text).map((h) => ({ ...h, ...heading(h.words) }));
    const top = found.find((h) => h.level === 1);
    const at = found.findIndex((h) => h.level === 2 && h.name === "using flume");
    const section = found[at];
    if (top?.tag === "replace") {
      own = section !== undefined;
      return { workflow: layer };
    }
    if (section?.tag === "add") own = true;
    if (own || !section || top?.name !== "flume workflow") return { workflow: layer };

    const lines = layer.text.split(/\r?\n/);
    const next = found.slice(at + 1).find((h) => h.level <= 2);
    const end = next?.line ?? lines.length;
    // @remove takes nothing under it; otherwise leave it for the merge to report.
    if (section.tag === "remove" && !blank(lines.slice(section.line + 1, end)))
      return { workflow: layer };

    const inside = new Set(found.filter((h) => h.line >= section.line).map((h) => h.line));
    const text = lines
      .slice(section.line, end)
      .map((l, i) => (inside.has(section.line + i) ? l.replace("#", "") : l))
      .join("\n");
    // Blank lines stand for the section, so the rest keeps its line numbers.
    const rest = lines.map((l, i) => (i >= section.line && i < end ? "" : l));
    const empty = blank(rest.filter((_, i) => i !== top.line));
    return {
      workflow: empty ? undefined : { ...layer, text: rest.join("\n") },
      moved: { file: layer.file, text, lineOffset: section.line },
      removes: section.tag === "remove",
    };
  });
}
