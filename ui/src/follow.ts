// When an open page asks the daemon whether what it shows has changed, and when it may draw what it
// loaded, and how many requests wait on the human: design/specs/documents.md, "An open page follows
// the disk" and "The number of waiting requests". One timer for each page, and one question at a time.

/** The browser's clock. The tests replace it. */
export const clock = {
  now: () => performance.now(),
  set: (run: () => void, ms: number): unknown => setTimeout(run, ms),
  clear: (id: unknown) => clearTimeout(id as number),
};

/** When something is asked about that is not there, or must not be drawn now. */
const NEVER = Number.POSITIVE_INFINITY;
/** The pace of what the page shows, and how long the number waits to go with its question. */
export const PAUSE = 5_000;
/** The pace of the number, but for the page of the requests themselves. */
export const NUMBER_PAUSE = 30_000;
const LONGEST_PAUSE = 30_000;
/** A question without an answer ends after this. */
const QUESTION_LIMIT = 10_000;
/** A load does too, later: 1 MB, the most of a file that is shown, takes 28 s at 300 kbit/s. */
const LOAD_LIMIT = 30_000;
/** Safari ends a swipe when a script scrolls, so nothing is drawn sooner after the page moved. */
const STILL = 200;

/** Loads what has changed, and gives what draws it. */
export type Load = (signal: AbortSignal) => Promise<() => void>;

/** What one question is about: the number, what the page shows, or both. */
export type About = { number: boolean; page: boolean };

/** Asks, and gives how to load what the page shows when that has changed. */
export type Ask = (about: About, signal: AbortSignal) => Promise<Load | undefined>;

export type Options = {
  /** What the page shows was kept from before, and is asked about at once too. */
  kept?: boolean;
  /** How long after an answer the number is asked for again. */
  numberPause?: number;
  /**
   * Given by a page that draws around what is selected: a selection stops nothing there. Each change
   * of it, and its end, calls this, to draw what is no longer held back.
   */
  onSelection?: () => void;
  /**
   * Called after each question of the page's own, and each failure, with whether it failed, once the
   * page stands still.
   */
  onAnswer?: (failed: boolean) => void;
};

export type Following = {
  /** What the page shows is there now: it is asked about from a pause later on. */
  join: () => void;
  /** Asks about everything at once, whatever was asked before: something was just changed from here. */
  askNow: () => void;
  stop: () => void;
};

const isHidden = () => document.visibilityState === "hidden";

/** Whether the selection is one inside a field, which browsers give as standing around the field. */
function isInField(range: Range): boolean {
  const field = document.activeElement;
  return field?.matches("input, textarea") === true && range.intersectsNode(field);
}

/**
 * The selection, when it is not empty and touches the page's own content. One inside a field is none:
 * typing holds nothing back, and the caret stays.
 */
function selectionInPage(): Selection | undefined {
  const selection = document.getSelection();
  const main = document.querySelector("main");
  if (!main || !selection || selection.isCollapsed || selection.rangeCount === 0) return undefined;
  const range = selection.getRangeAt(0);
  return range.intersectsNode(main) && !isInField(range) ? selection : undefined;
}

/** A double click beside a text selects no more than a line break, and the reader sees nothing. */
const holdsText = (selection: Selection) => selection.toString().trim() !== "";

/** Whether text of the page is selected: drawing would take that away from the reader. */
export function isSelecting(): boolean {
  const selection = selectionInPage();
  return selection !== undefined && holdsText(selection);
}

/**
 * Asks in turn until it is stopped. The number is asked for at once and then every `numberPause`.
 * What the page shows joins later, when it is there.
 */
export function follow(ask: Ask, options: Options = {}): Following {
  const { kept, numberPause = NUMBER_PAUSE, onSelection, onAnswer } = options;
  const mustWait = () => !onSelection && isSelecting();
  let stopped = false;
  /** The question and load under way. What comes of one that is no longer this is dropped. */
  let turn: AbortController | undefined;
  let timer: unknown;
  /** Failures in a row, whatever was asked. */
  let failures = 0;
  let moved = Number.NEGATIVE_INFINITY;
  let selecting = isSelecting();
  /** When each is to be asked about next. */
  const due = { number: clock.now(), page: kept ? clock.now() : NEVER };

  const after = (pause: number) => clock.now() + Math.min(pause, LONGEST_PAUSE);

  async function within<T>(ms: number, mine: AbortController, run: (s: AbortSignal) => Promise<T>) {
    const limit = clock.set(() => mine.abort(), ms);
    return run(mine.signal).finally(() => clock.clear(limit));
  }

  /** Waits until the page stands still, or until nobody waits for that any more. */
  async function still(isWanted: () => boolean) {
    while (isWanted()) {
      const left = moved + STILL - clock.now();
      if (left <= 0) return;
      await new Promise<void>((done) => clock.set(done, left));
    }
  }

  /** Loads and draws, and gives the pause after it. */
  async function loadAndDraw(load: Load, mine: AbortController) {
    const from = clock.now();
    const draw = await within(LOAD_LIMIT, mine, load);
    const pause = Math.max((clock.now() - from) * 10, PAUSE);
    await still(() => turn === mine);
    // With text selected it is dropped: the next question finds the same change.
    if (turn === mine && !mustWait()) {
      // A selection without text may hold some once the page is drawn, which the reader never selected.
      if (!isSelecting()) selectionInPage()?.removeAllRanges();
      draw();
    }
    return pause;
  }

  async function tell(failed: boolean, mine: AbortController) {
    if (!onAnswer) return;
    await still(() => turn === mine);
    if (turn === mine) onAnswer(failed);
  }

  async function askNow(about: About) {
    const mine = new AbortController();
    turn = mine;
    /** What has no answer yet. */
    const open = { ...about };
    try {
      const load = await within(QUESTION_LIMIT, mine, (signal) => ask(about, signal));
      if (turn !== mine) return;
      if (about.number) due.number = after(numberPause);
      open.number = false;
      const pause = load ? await loadAndDraw(load, mine) : PAUSE;
      if (turn !== mine) return;
      if (about.page) due.page = after(pause);
      // The number alone does not tell that the page's own question works again.
      if (about.page || due.page === NEVER) failures = 0;
      if (about.page) await tell(false, mine);
    } catch {
      if (turn !== mine) return;
      failures++;
      if (open.number) due.number = after(numberPause * 2 ** failures);
      if (open.page) due.page = after(PAUSE * 2 ** failures);
      await tell(true, mine);
    }
    if (turn !== mine) return;
    turn = undefined;
    next();
  }

  /** Asks about what is due, or waits for it. */
  function next() {
    clock.clear(timer);
    if (turn || isHidden()) return;
    const page = mustWait() ? NEVER : due.page;
    // The number waits for the page's question when that comes soon.
    const at = page <= due.number + PAUSE ? page : due.number;
    const now = clock.now();
    if (at > now) timer = clock.set(next, at - now);
    else void askNow({ number: due.number <= now, page: page <= now });
  }

  /** Asks at once about everything there is. */
  const askAll = () => {
    due.number = clock.now();
    if (due.page !== NEVER) due.page = due.number;
    next();
  };

  const drop = () => {
    const dropped = turn;
    turn = undefined;
    clock.clear(timer);
    dropped?.abort();
  };

  const onVisibility = () => (isHidden() ? drop() : askAll());
  const startOver = () => {
    drop(); // What was asked before has no answer to come, or an old one.
    askAll();
  };
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) askAll();
  };
  const onSelectionChange = () => {
    const was = selecting;
    selecting = isSelecting();
    if (!was || due.page === NEVER) return;
    if (onSelection) {
      void still(() => !stopped).then(() => {
        if (!stopped) onSelection();
      });
      return;
    }
    if (selecting) return;
    due.page = clock.now();
    next();
  };
  const onScroll = () => {
    moved = clock.now();
  };
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("selectionchange", onSelectionChange);
  window.addEventListener("online", startOver);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener("scroll", onScroll, { passive: true });

  next();

  const join = () => {
    due.page = after(PAUSE);
    next();
  };
  const stop = () => {
    stopped = true;
    drop();
    document.removeEventListener("visibilitychange", onVisibility);
    document.removeEventListener("selectionchange", onSelectionChange);
    window.removeEventListener("online", startOver);
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener("scroll", onScroll);
  };
  return { join, askNow: startOver, stop };
}
