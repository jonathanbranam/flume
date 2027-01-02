// Keeps what the reader is reading where it is on the screen while the page is drawn anew. It is found
// again by its text: Safari may not correct the place itself, and React reuses elements by position.
import { isSelecting } from "./follow.ts";

/**
 * A paragraph, heading, list item, table row or line of code, or a file or sub-folder of a folder.
 * `text` is what it is known by. `request`: it is part of a request on the page of those. There the box
 * for the answer is one too, and so are its buttons, which the line of the answer takes the place of.
 */
type Unit = { text: string; request: boolean; element: HTMLElement; box: () => DOMRect };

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
 * Those in `first` are looked for before it, in their order.
 */
export function whereIs(
  before: string[],
  at: number,
  after: string[],
  first: number[] = [],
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
  const placeOf = (was: number) => {
    if (was < start) return was;
    if (was >= before.length - end) return was + after.length - before.length;
    return likest(before, was, after, places.get(before[was] as string) ?? []);
  };
  for (const was of first) {
    const is = placeOf(was);
    if (is !== undefined) return { was, is };
  }
  for (let was = at; was >= Math.max(0, at - BACK); was--) {
    const is = placeOf(was);
    if (is !== undefined) return { was, is };
  }
  return undefined;
}

const UNITS = [
  "main .markdown :is(p, h1, h2, h3, h4, h5, h6, li, tr)",
  "main .front tr",
  "main pre",
  "main > .list > li",
  "main .request > :is(h2, p)",
  "main .request [data-unit]",
].join(", ");

/** The lines of a block of code, without the empty ones, which have no box in every browser. */
function linesOf(pre: HTMLElement): Pick<Unit, "text" | "box">[] {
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

/** Whether a unit of `element` can be seen: what a long text is cut off at lies over the next one. */
function isShown(element: HTMLElement): (unit: Pick<Unit, "box">) => boolean {
  const cut = element.closest(".folded")?.getBoundingClientRect().bottom;
  return (unit) => cut === undefined || unit.box().top < cut;
}

/** What can be held in its place, from the top of the page to its end. */
function units(): Unit[] {
  return [...document.querySelectorAll<HTMLElement>(UNITS)].flatMap((element) => {
    // What is folded away has no place.
    if (element.closest("details:not([open])")) return [];
    // In a folder a file is known by its name: its time may be what changed.
    const named = element.matches(".list > li") ? element.querySelector("a > :first-child") : null;
    const found = element.matches("pre")
      ? linesOf(element)
      : [
          {
            text: element.dataset.unit ?? (named ?? element).textContent ?? "",
            box: () => element.getBoundingClientRect(),
          },
        ];
    // Requests have lines in common, such as who asks: each line is known with its request.
    const key = element.closest<HTMLElement>(".request")?.dataset.key;
    return found.filter(isShown(element)).map(({ text, box }) => ({
      text: key === undefined ? text : `${key}\n${text}`,
      request: key !== undefined,
      element,
      box,
    }));
  });
}

/** From below the header to the end of the window. */
const view = () => ({
  top: document.querySelector(".parts")?.getBoundingClientRect().bottom ?? 0,
  bottom: window.innerHeight,
});

/** The first unit wholly in view below the header, else one that is partly in view. */
function firstInView(all: Unit[]): number {
  const { top, bottom } = view();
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

/** The box that has the focus, when it is in view: the human is typing there. */
function focusedBox(all: Unit[]): number[] {
  const { top, bottom } = view();
  const focused = document.activeElement;
  const n = all.findIndex(({ element, box }) => {
    if (element.dataset.unit !== "box" || !element.contains(focused)) return false;
    const { top: from, bottom: to } = box();
    return to > top && from < bottom;
  });
  return n < 0 ? [] : [n];
}

/**
 * What is held before the unit at `at`, the first in view, on the page of the requests: there a whole
 * request goes while the next one is read. First the selected text in view, then all from `at` to the
 * end of the view.
 */
function heldFirst(all: Unit[], at: number): number[] {
  if (!all[at]?.request) return [];
  const { top, bottom } = view();
  const held: number[] = [];
  const range = isSelecting() && document.getSelection()?.getRangeAt(0);
  if (range) {
    const selected = all.findIndex(({ element, box }) => {
      if (!range.intersectsNode(element)) return false;
      const { top: from, bottom: to } = box();
      return to > top && from < bottom;
    });
    if (selected >= 0) held.push(selected);
  }
  for (let n = at; n < all.length && (all[n] as Unit).box().top < bottom; n++) held.push(n);
  return held;
}

/**
 * Draws, and scrolls so that what is read stays where it was. `draw` has to be done at once. The unit
 * known by `held` stays before all else, and then the box that has the focus.
 */
export function keepingPlace(draw: () => void, held?: string): void {
  const before = units();
  const at = firstInView(before);
  const named = held === undefined ? -1 : before.findIndex((unit) => unit.text === held);
  const first = [...(named < 0 ? [] : [named]), ...focusedBox(before), ...heldFirst(before, at)];
  // Any of these may be the one that is left.
  const tops = new Map<number, number>();
  for (const n of first) tops.set(n, (before[n] as Unit).box().top);
  for (let n = at; n >= Math.max(0, at - BACK); n--) tops.set(n, (before[n] as Unit).box().top);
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
      first,
    );
    if (!found) return;
    const top = (after[found.is] as Unit).box().top;
    const moved = top - (tops.get(found.was) as number);
    if (moved !== 0) window.scrollTo(0, window.scrollY + moved);
  } finally {
    style.overflowAnchor = "";
  }
}
