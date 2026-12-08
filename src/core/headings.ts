// The headings of a Markdown file flume writes: one H1 at the top, no skipped levels (fl-y725).
import { commentOpen, FENCE, HEADING } from "./layers.ts";

export interface Heading {
  level: number;
  words: string;
  /** 0-based line in the text. */
  line: number;
  /** Whether only blank lines, comments and front matter come before it. */
  atTop: boolean;
}

const FRONT = /^---\r?\n(?:[\s\S]*?\r?\n)?---(?:\r?\n|$)/;

/** The headings of `text`, leaving out front matter, code fences and HTML comments. */
export function headings(text: string): Heading[] {
  const skipped = (FRONT.exec(text)?.[0].match(/\n/g) ?? []).length;
  const lines = text.split(/\r?\n/);
  const out: Heading[] = [];
  let fence = "";
  let comment = false;
  let atTop = true;
  for (let i = skipped; i < lines.length; i++) {
    const line = lines[i] as string;
    const h = !fence && !comment ? HEADING.exec(line) : null;
    if (h) {
      const words = (h[2] ?? "").replace(/(^|[ \t])#+$/, "").trim();
      out.push({ level: (h[1] as string).length, words, line: i, atTop });
      atTop = false;
      continue;
    }
    const wasComment = comment;
    const f = comment ? null : FENCE.exec(line);
    if (fence) {
      if (f && (f[1] as string).startsWith(fence) && (f[2] as string).trim() === "") fence = "";
    } else if (f) fence = f[1] as string;
    else comment = commentOpen(line, comment);
    if (line.trim() !== "" && !wasComment && !line.trim().startsWith("<!--")) atTop = false;
  }
  return out;
}

const startsWithH1 = (text: string): boolean => {
  const first = headings(text)[0];
  return first?.level === 1 && first.atTop;
};

const h1Line = (title: string) => `# ${title.replace(/\s+/g, " ").trim()}`;

/** `text` under the H1 `title`, or as written when it already starts with an H1. */
export function withTitle(title: string, text: string): string {
  return startsWithH1(text) ? text : `${h1Line(title)}\n\n${text}`;
}

/** `text` with its top H1 changed from `old` to `title`; undefined when the H1 is not `old`. */
export function retitled(text: string, old: string, title: string): string | undefined {
  const first = headings(text)[0];
  if (!startsWithH1(text) || h1Line(first?.words ?? "") !== h1Line(old)) return undefined;
  const lines = text.split("\n");
  const at = (first as Heading).line;
  lines[at] = `${h1Line(title)}${(lines[at] as string).endsWith("\r") ? "\r" : ""}`;
  return lines.join("\n");
}

/** What is wrong with the headings: no H1, else a second H1 and the first skipped level. */
export function headingProblems(text: string): string[] {
  const all = headings(text);
  if (!all.some((h) => h.level === 1)) return ["has no H1"];
  const out: string[] = [];
  const second = all.filter((h) => h.level === 1)[1];
  if (second) out.push(`has more than one H1 (line ${second.line + 1})`);
  const skip = all.find((h, i) => h.level > (all[i - 1]?.level ?? 0) + 1);
  if (skip) out.push(`skips a heading level (line ${skip.line + 1})`);
  return out;
}
