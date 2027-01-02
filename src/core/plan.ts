/** The plan: numbered groups of numbered items, each open, done or skipped. */
export type ItemState = "open" | "done" | "skipped";

export interface PlanItem {
  id: string;
  state: ItemState;
  text: string;
  /** The reason, for a skipped item that has one. */
  reason?: string;
}

export interface PlanGroup {
  number: number;
  title: string;
  /** Names of the guides the group lists with Guide: lines. */
  guides: string[];
  items: PlanItem[];
}

const GROUP = /^## (\d+)\. (\S.*)$/;
const ITEM = /^- \[( |x|-)\] (\d+\.\d+) (\S.*)$/;
const GUIDE_LINE = /^Guide: (\S+)$/;
const GUIDE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const TITLE = /^#( |$)/;
const SKIPPED = /^ {2}Skipped: (\S.*)$/;
/** What is not allowed before the first group: signs of a group whose heading is mistyped. */
const CHECKBOX = /^\s*[-*+] \[[ xX-]?\](?!\()/;
const GUIDE_START = /^\s*Guide:/;
/** Text in backticks on one line (its first group holds the backticks), or a comment and the blank before it. */
const CODE_OR_COMMENT = /(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)|[ \t]?<!--[\s\S]*?-->/g;
const CODE_OR_COMMENT_START = /(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)|<!--/g;
const MARK: Record<string, ItemState> = { " ": "open", x: "done", "-": "skipped" };
const MARK_OF: Record<ItemState, string> = { open: " ", done: "x", skipped: "-" };

/** Where an item stands in the text: the index of its line, and of its Skipped line if it has one. */
interface ItemLines {
  line: number;
  skipped?: number;
}

export type PlanParse =
  | { ok: true; opening: string; groups: PlanGroup[]; lines: Map<PlanItem, ItemLines> }
  | { ok: false; error: string };

/** The text with each comment taken out but for its line breaks, so that every line keeps its number. */
function withoutComments(text: string): string {
  return text.replace(CODE_OR_COMMENT, (m: string, code?: string) =>
    code ? m : m.replace(/[^\n]/g, ""),
  );
}

/** Read the lines before the first group heading: an optional title, then the opening text. */
function parseHead(raw: string[]): { ok: true; opening: string } | { ok: false; error: string } {
  const text = withoutComments(raw.join("\n"));
  const refuse = (i: number, what: string) => ({
    ok: false as const,
    error: `line ${i + 1}: ${what} before the first group heading ("## 1. Name")`,
  });
  for (const m of text.matchAll(CODE_OR_COMMENT_START))
    if (!m[1]) return refuse(text.slice(0, m.index).split("\n").length - 1, "a comment not closed");
  const clean = text.split("\n");
  const first = clean.findIndex((l) => l.trim() !== "");
  const start = TITLE.test(clean[first]?.trimEnd() ?? "") ? first + 1 : 0;
  const opening: string[] = [];
  // The blank lines since the last line of text, and whether a comment left one of them.
  let blank: string[] = [];
  let left = false;
  for (let i = start; i < clean.length; i++) {
    const was = raw[i] as string;
    let line = (clean[i] as string).replace(/\r$/, "");
    if (CHECKBOX.test(line)) return refuse(i, "an item");
    if (GUIDE_START.test(line)) return refuse(i, "a Guide line");
    const cut = clean[i] !== was;
    if (cut) line = /^\s/.test(was) ? line.trimEnd() : line.trim();
    if (line.trim() === "") {
      blank.push(line);
      left ||= cut;
      continue;
    }
    opening.push(...(left ? [""] : blank), line);
    blank = [];
    left = false;
  }
  return { ok: true, opening: opening.join("\n").trim() };
}

/**
 * Parse a plan. Before the first group heading stand an optional "# Title" and the opening text, which
 * is free but for what parseHead refuses. From there on every non blank line is a group heading
 * ("## 1. Title"), a "Guide: name" line under it, an item ("- [ ] 1.1 text", with x or - for done or
 * skipped), a "  Skipped: reason" line under a skipped item, or comments that start and end on the
 * line. Items are numbered group.item in order. What is returned holds no comments.
 */
export function parsePlan(text: string): PlanParse {
  const groups: PlanGroup[] = [];
  const places = new Map<PlanItem, ItemLines>();
  const lines = text.split("\n");
  const heading = lines.findIndex((l) => GROUP.test(l.trimEnd()));
  const head = parseHead(heading < 0 ? lines : lines.slice(0, heading));
  if (!head.ok) return head;
  if (heading < 0) return { ok: false, error: "no group ('## 1. Name')" };
  for (let i = heading; i < lines.length; i++) {
    const line = (lines[i] as string).trimEnd();
    const at = `line ${i + 1}`;
    if (withoutComments(line).trim() === "") continue;
    let m = GROUP.exec(line);
    if (m) {
      if (Number(m[1]) !== groups.length + 1)
        return { ok: false, error: `${at}: group number ${m[1]} should be ${groups.length + 1}` };
      groups.push({
        number: Number(m[1]),
        title: withoutComments(m[2] as string).trim(),
        guides: [],
        items: [],
      });
      continue;
    }
    // The first line read is a group heading, so there is always a group.
    const g = groups[groups.length - 1] as PlanGroup;
    m = GUIDE_LINE.exec(line);
    if (m) {
      if (g.items.length > 0)
        return { ok: false, error: `${at}: a Guide line must come before the group's items` };
      if (!GUIDE_NAME.test(m[1] as string))
        return { ok: false, error: `${at}: '${m[1]}' is not a plain guide name` };
      if (!g.guides.includes(m[1] as string)) g.guides.push(m[1] as string);
      continue;
    }
    m = ITEM.exec(line);
    if (m) {
      const want = `${g.number}.${g.items.length + 1}`;
      if (m[2] !== want)
        return { ok: false, error: `${at}: item number ${m[2]} should be ${want}` };
      const item = {
        id: want,
        state: MARK[m[1] as string] as ItemState,
        text: withoutComments(m[3] as string).trim(),
      };
      g.items.push(item);
      places.set(item, { line: i });
      continue;
    }
    m = SKIPPED.exec(line);
    const last = g.items[g.items.length - 1];
    const place = last && places.get(last);
    if (m && place && last.state === "skipped" && place.skipped === undefined) {
      const reason = withoutComments(m[1] as string).trim();
      if (reason !== "") last.reason = reason;
      place.skipped = i;
      continue;
    }
    return {
      ok: false,
      error: `${at}: not a group ("## 1. Name"), a Guide line ("Guide: name"), an item ("- [ ] 1.1 text") or a Skipped line`,
    };
  }
  const empty = groups.find((g) => g.items.length === 0);
  if (empty) return { ok: false, error: `group ${empty.number} has no items` };
  return { ok: true, opening: head.opening, groups, lines: places };
}

/** What is wrong with a plan, or undefined when it is in the plan form. */
export function checkPlan(text: string): string | undefined {
  const r = parsePlan(text);
  return r.ok ? undefined : r.error;
}

/** The first group with an open item, or undefined when the plan is complete. */
export function currentGroup(groups: PlanGroup[]): PlanGroup | undefined {
  return groups.find((g) => g.items.some((i) => i.state === "open"));
}

/** A group as the plan prints it. */
export function formatGroup(g: PlanGroup): string {
  const lines = [`## ${g.number}. ${g.title}`, ""];
  if (g.guides.length > 0) lines.push(...g.guides.map((n) => `Guide: ${n}`), "");
  for (const i of g.items) {
    lines.push(`- [${MARK_OF[i.state]}] ${i.id} ${i.text}`.trimEnd());
    if (i.reason !== undefined) lines.push(`  Skipped: ${i.reason}`);
  }
  return `${lines.join("\n")}\n`;
}

/**
 * Mark items of the current group done or skipped (with a reason); returns the new plan text, in
 * which only the lines of those items and their Skipped lines differ.
 * Throws, changing nothing, for an item outside the current group or not in the plan.
 */
export function markItems(
  text: string,
  items: string[],
  to: "done" | "skipped",
  reason?: string,
): string {
  const r = parsePlan(text);
  if (!r.ok) throw new Error(`the plan is not in the plan form: ${r.error}`);
  const cur = currentGroup(r.groups);
  if (!cur) throw new Error("the plan is complete: no items left to mark");
  const marked = new Set<PlanItem>();
  for (const id of items) {
    const item = cur.items.find((i) => i.id === id);
    if (!item)
      throw new Error(
        `item ${id} is not in the current group (${cur.number}: ${cur.items.map((i) => i.id).join(", ")})`,
      );
    marked.add(item);
  }
  const lines = text.split("\n");
  const ending = (i: number) => (lines[i]?.endsWith("\r") ? "\r" : "");
  const skippedLine =
    to === "skipped" ? `  Skipped: ${(reason as string).replace(/\s+/g, " ").trim()}` : undefined;
  // From the last item to the first, so that an added or removed line moves no line still to edit.
  for (const item of cur.items.filter((i) => marked.has(i)).reverse()) {
    const { line, skipped } = r.lines.get(item) as ItemLines;
    const at = skipped ?? line + 1;
    const added = skippedLine === undefined ? [] : [skippedLine + ending(skipped ?? line)];
    lines.splice(at, skipped === undefined ? 0 : 1, ...added);
    lines[line] = (lines[line] as string).replace(/^- \[.\]/, `- [${MARK_OF[to]}]`);
  }
  return lines.join("\n");
}
