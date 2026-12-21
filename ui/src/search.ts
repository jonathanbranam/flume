// Finding a file by a few letters of its name, in order, with gaps allowed. Names and paths only.
import type { FileEntry } from "./api.ts";
import { baseName } from "./paths.ts";

export const MAX_RESULTS = 7;

const WORD_BREAK = /[\s/._-]/;

/** How well the letters of `query` are found in `text`, in order; null when they are not. */
export function score(query: string, text: string): number | null {
  const hay = text.toLowerCase();
  const first = query[0];
  if (!first) return null;
  let best: number | null = null;
  for (let start = hay.indexOf(first); start >= 0; start = hay.indexOf(first, start + 1)) {
    let total = 0;
    let previous = start - 1;
    let found = true;
    for (const [n, letter] of [...query].entries()) {
      const at = n === 0 ? start : hay.indexOf(letter, previous + 1);
      if (at < 0) {
        found = false;
        break;
      }
      if (at === 0 || WORD_BREAK.test(hay.charAt(at - 1))) total += 8;
      if (n > 0) total += at === previous + 1 ? 10 : -Math.min(at - previous - 1, 6);
      previous = at;
    }
    if (found && (best === null || total > best)) best = total;
  }
  return best;
}

/** The best matches: those in a file's name before those that need its folders too. */
export function search(typed: string, files: FileEntry[], max = MAX_RESULTS): FileEntry[] {
  const query = typed.toLowerCase().replace(/\s+/g, "");
  if (!query) return [];
  const found: { file: FileEntry; rank: number; points: number }[] = [];
  for (const file of files) {
    const name = score(query, baseName(file.path));
    const points = name ?? score(query, file.path);
    if (points !== null) found.push({ file, rank: name === null ? 1 : 0, points });
  }
  found.sort(
    (a, b) =>
      a.rank - b.rank ||
      b.points - a.points ||
      a.file.path.length - b.file.path.length ||
      b.file.changed.localeCompare(a.file.changed),
  );
  return found.slice(0, max).map((match) => match.file);
}

/**
 * The file of the ticket whose ID was typed (yatv or fl-yatv): a Markdown file named ...-ID.md, or
 * the body of a task whose folder is named ...-ID.
 */
export function ticketFile(typed: string, files: FileEntry[]): FileEntry | undefined {
  // An ID never holds i, l, o, 0 or 1, so most short words are not taken for one.
  const id = /^(?:[a-z]{1,6}-)?([a-hjkmnp-z2-9]{4})$/.exec(typed.trim().toLowerCase())?.[1];
  if (!id) return undefined;
  const own = new RegExp(`-${id}\\.md$`);
  const body = new RegExp(`(^|/)[^/]*-${id}/body\\.md$`);
  return files.find((file) => body.test(file.path)) ?? files.find((file) => own.test(file.path));
}
