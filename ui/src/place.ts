// Keeps what the reader is reading where it is on the screen while the page is drawn anew. It is found
// again by its text: Safari may not correct the place itself, and React reuses elements by position.

/** A paragraph, heading, list item, table row or line of code, or a file or sub-folder of a folder. */
type Unit = { text: string; box: () => DOMRect };

/** How far back to look for something that is still there. */
const BACK = 200;
/** How many neighbours tell equal texts apart. */
const NEIGHBOURS = 5;

/** The one of `places` in `after` whose neighbours are most like those of `at` in `before`. */
function likest(before: string[], at: number, after: string[], places: number[]) {
  const alike = (place: number) => {
    let count = 0;
    for (const step of [-1, 1]) {
      for (let n = step; Math.abs(n) <= NEIGHBOURS; n += step) {
        if (before[at + n] === undefined || before[at + n] !== after[place + n]) break;
        count++;
      }
    }
    return count;
  };
  let best: { place: number; count: number } | undefined;
  for (const place of places) {
    const count = alike(place);
    if (!best || count > best.count) best = { place, count };
  }
  return best?.place;
}

/**
 * Where the text at `at` of `before` is in `after`: in the unchanged start or end by its position,
 * else by its text in the changed part. When it is gone, the nearest one before it that is there.
 */
export function whereIs(
  before: string[],
  at: number,
  after: string[],
): { was: number; is: number } | undefined {
  const shorter = Math.min(before.length, after.length);
  let start = 0;
  while (start < shorter && before[start] === after[start]) start++;
  let end = 0;
  while (end < shorter - start && before.at(-1 - end) === after.at(-1 - end)) end++;
  const places = new Map<string, number[]>();
  for (let n = start; n < after.length - end; n++) {
    const text = after[n] as string;
    const same = places.get(text);
    if (same) same.push(n);
    else places.set(text, [n]);
  }
  for (let was = at; was >= Math.max(0, at - BACK); was--) {
    if (was < start) return { was, is: was };
    if (was >= before.length - end) return { was, is: was + after.length - before.length };
    const is = likest(before, was, after, places.get(before[was] as string) ?? []);
    if (is !== undefined) return { was, is };
  }
  return undefined;
}

const UNITS = [
  "main .markdown :is(p, h1, h2, h3, h4, h5, h6, li, tr)",
  "main .front tr",
  "main pre",
  "main > .list > li",
].join(", ");

/** The lines of a block of code, without the empty ones, which have no box in every browser. */
function linesOf(pre: HTMLElement): Unit[] {
  const code = pre.querySelector("code") ?? pre;
  const node = code.firstChild;
  // A block is a single text; if it ever is not, it counts as a whole.
  if (!(node instanceof Text) || node.nextSibling) {
    return [{ text: code.textContent ?? "", box: () => pre.getBoundingClientRect() }];
  }
  let from = 0;
  return node.data.split("\n").flatMap((text) => {
    const start = from;
    from += text.length + 1;
    if (text.trim() === "") return [];
    const box = () => {
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + text.length);
      return range.getBoundingClientRect();
    };
    return [{ text, box }];
  });
}

/** What can be held in its place, from the top of the page to its end. */
function units(): Unit[] {
  return [...document.querySelectorAll<HTMLElement>(UNITS)].flatMap((element) => {
    // What is folded away has no place.
    if (element.closest("details:not([open])")) return [];
    if (element.matches("pre")) return linesOf(element);
    // In a folder a file is known by its name: its time may be what changed.
    const named = element.matches(".list > li") ? element.querySelector("a > :first-child") : null;
    const text = (named ?? element).textContent ?? "";
    return [{ text, box: () => element.getBoundingClientRect() }];
  });
}

/** The first unit wholly in view below the header, else one that is partly in view. */
function firstInView(all: Unit[]): number {
  const top = document.querySelector(".parts")?.getBoundingClientRect().bottom ?? 0;
  const bottom = window.innerHeight;
  const boxOf = (n: number) => (all[n] as Unit).box();
  // They start one below the other, so that few of them have to be measured.
  let first = 0;
  for (let end = all.length; first < end; ) {
    const middle = (first + end) >> 1;
    if (boxOf(middle).top < top) first = middle + 1;
    else end = middle;
  }
  for (let n = first; n < all.length; n++) {
    const box = boxOf(n);
    if (box.top >= bottom) break;
    if (box.bottom <= bottom) return n;
  }
  if (first > 0 && boxOf(first - 1).bottom > top) return first - 1;
  return first < all.length && boxOf(first).top < bottom ? first : -1;
}

/** Draws, and scrolls so that what was first in view is where it was. `draw` has to be done at once. */
export function keepingPlace(draw: () => void): void {
  const before = units();
  const at = firstInView(before);
  // Any of these may be the nearest that is left.
  const from = Math.max(0, at - BACK);
  const tops = at < 0 ? [] : before.slice(from, at + 1).map((unit) => unit.box().top);
  const { style } = document.documentElement;
  // The browser's own correction would be added to this one.
  style.overflowAnchor = "none";
  try {
    draw();
    const after = units();
    const found = whereIs(
      before.map((unit) => unit.text),
      at,
      after.map((unit) => unit.text),
    );
    if (!found) return;
    const top = (after[found.is] as Unit).box().top;
    const moved = top - (tops[found.was - from] as number);
    if (moved !== 0) window.scrollTo(0, window.scrollY + moved);
  } finally {
    style.overflowAnchor = "";
  }
}
