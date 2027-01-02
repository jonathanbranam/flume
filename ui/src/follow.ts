// When an open page asks the daemon whether what it shows has changed, and when it may draw what it
// loaded: design/specs/documents.md, "An open page follows the disk". One timer for each page.

/** The browser's clock. The tests replace it. */
export const clock = {
  now: () => performance.now(),
  set: (run: () => void, ms: number): unknown => setTimeout(run, ms),
  clear: (id: unknown) => clearTimeout(id as number),
};

const PAUSE = 5_000;
const LONGEST_PAUSE = 30_000;
/** A question without an answer ends after this. */
const QUESTION_LIMIT = 10_000;
/** A load does too, later: 1 MB, the most of a file that is shown, takes 28 s at 300 kbit/s. */
const LOAD_LIMIT = 30_000;
/** Safari ends a swipe when a script scrolls, so nothing is drawn sooner after the page moved. */
const STILL = 200;

/** Loads what has changed, and gives what draws it. */
export type Load = (signal: AbortSignal) => Promise<() => void>;

/** Asks whether what is shown has changed: gives how to load it when it has. */
export type Ask = (signal: AbortSignal) => Promise<Load | undefined>;

const isHidden = () => document.visibilityState === "hidden";

/** The selection, when it is not empty and touches the page's own content. */
function selectionInPage(): Selection | undefined {
  const selection = document.getSelection();
  const main = document.querySelector("main");
  if (!main || !selection || selection.isCollapsed || selection.rangeCount === 0) return undefined;
  return selection.getRangeAt(0).intersectsNode(main) ? selection : undefined;
}

/** A double click beside a text selects no more than a line break, and the reader sees nothing. */
const holdsText = (selection: Selection) => selection.toString().trim() !== "";

/** Whether text of the page is selected: drawing would take that away from the reader. */
function isSelecting(): boolean {
  const selection = selectionInPage();
  return selection !== undefined && holdsText(selection);
}

/** Asks in turn until the function it returns is called; the first time at once, or after a pause. */
export function follow(ask: Ask, atOnce: boolean): () => void {
  /** The question and load under way. What comes of one that is no longer this is dropped. */
  let turn: AbortController | undefined;
  let timer: unknown;
  let failures = 0;
  let moved = Number.NEGATIVE_INFINITY;
  let selecting = isSelecting();

  const wait = (ms: number) => {
    clock.clear(timer);
    timer = clock.set(next, ms);
  };

  async function within<T>(ms: number, mine: AbortController, run: (s: AbortSignal) => Promise<T>) {
    const limit = clock.set(() => mine.abort(), ms);
    return run(mine.signal).finally(() => clock.clear(limit));
  }

  async function askAndLoad(mine: AbortController) {
    const load = await within(QUESTION_LIMIT, mine, ask);
    if (!load || turn !== mine) return PAUSE;
    const from = clock.now();
    const draw = await within(LOAD_LIMIT, mine, load);
    const pause = Math.min(Math.max((clock.now() - from) * 10, PAUSE), LONGEST_PAUSE);
    for (let left = STILL; turn === mine; ) {
      left = moved + STILL - clock.now();
      if (left <= 0) break;
      await new Promise<void>((done) => clock.set(done, left));
    }
    // With text selected it is dropped: the next question finds the same change.
    if (turn === mine && !isSelecting()) {
      // A selection without text may hold some once the page is drawn, which the reader never selected.
      selectionInPage()?.removeAllRanges();
      draw();
    }
    return pause;
  }

  async function next() {
    clock.clear(timer);
    if (turn || isHidden()) return;
    if (isSelecting()) return wait(PAUSE);
    const mine = new AbortController();
    turn = mine;
    let pause: number;
    try {
      pause = await askAndLoad(mine);
      failures = 0;
    } catch {
      if (turn === mine) failures++;
      pause = Math.min(PAUSE * 2 ** failures, LONGEST_PAUSE);
    }
    if (turn !== mine) return;
    turn = undefined;
    wait(pause);
  }

  const drop = () => {
    const dropped = turn;
    turn = undefined;
    clock.clear(timer);
    dropped?.abort();
  };

  const onVisibility = () => (isHidden() ? drop() : void next());
  const onOnline = () => {
    drop(); // What was asked before has no answer to come.
    void next();
  };
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) void next();
  };
  const onSelection = () => {
    const was = selecting;
    selecting = isSelecting();
    if (was && !selecting) void next();
  };
  const onScroll = () => {
    moved = clock.now();
  };
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("selectionchange", onSelection);
  window.addEventListener("online", onOnline);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("scroll", onScroll, { passive: true });

  if (atOnce) void next();
  else wait(PAUSE);

  return () => {
    drop();
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("selectionchange", onSelection);
    window.removeEventListener("online", onOnline);
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener("scroll", onScroll);
  };
}
