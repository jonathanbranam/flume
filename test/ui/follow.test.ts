// @vitest-environment jsdom
// When an open page asks whether something changed and how many requests wait on the human, and when it
// draws what it loaded.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type About, type Following, follow, isSelecting, type Load } from "../../ui/src/follow.ts";
import { stopClock, type TestClock } from "./clock.ts";

let time: TestClock;
let visible = true;
let stop = () => {};
/** The questions so far, and how to answer the last one. */
let asked: {
  about: About;
  signal: AbortSignal;
  answer: (load?: Load) => void;
  fail: () => void;
}[];

const turns = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const pass = async (ms: number) => {
  time.advance(ms);
  await turns();
};
const last = () => asked.at(-1) as (typeof asked)[number];
/** A load that ends only when it is given up. */
const unanswered =
  (given: AbortSignal[]): Load =>
  (signal) =>
    new Promise((_, failed) => {
      given.push(signal);
      signal.addEventListener("abort", () => failed(new Error("no answer")));
    });
const answer = async (load?: Load) => {
  last().answer(load);
  await turns();
};
const fail = async () => {
  last().fail();
  await turns();
};
/** How long after the last answer the next question comes. */
async function pause(): Promise<number> {
  const before = asked.length;
  for (let s = 1; s <= 60; s++) {
    await pass(1000);
    if (asked.length > before) return s;
  }
  return Number.POSITIVE_INFINITY;
}
function show(yes: boolean) {
  visible = yes;
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  time = stopClock();
  asked = [];
  numberAnswered = false;
  visible = true;
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => (visible ? "visible" : "hidden"),
  });
  document.body.innerHTML = "<main><p>some text</p></main><p>outside</p>";
});
afterEach(() => {
  stop();
  document.getSelection()?.removeAllRanges();
  Reflect.deleteProperty(document, "visibilityState");
});

let page: Following;
/** Whether questions for the number alone are answered at once and left out of `asked`. */
let numberAnswered = false;
function open(kept: boolean, numberPause?: number) {
  page = follow(
    (about, signal) => {
      if (numberAnswered && !about.page) return Promise.resolve(undefined);
      return new Promise((done, failed) => {
        const fail = () => failed(new Error("no answer"));
        signal.addEventListener("abort", fail);
        asked.push({ about, signal, answer: done, fail });
      });
    },
    { kept, numberPause },
  );
  stop = page.stop;
}

/** Starts a page that shows a file, `kept` from before or just loaded: `asked` has what is asked about that. */
async function start(kept = false) {
  numberAnswered = true;
  open(kept);
  if (kept) return;
  await turns();
  page.join();
}

/** What each question was about. */
const about = () =>
  asked.map(({ about }) => [about.number && "number", about.page && "page"].filter(Boolean).join());

describe("when a page asks", () => {
  it("asks 5 seconds after the last answer, one question at a time", async () => {
    await start();
    await pass(4999);
    expect(asked).toHaveLength(0);
    await pass(1);
    expect(asked).toHaveLength(1);
    await pass(9000);
    expect(asked).toHaveLength(1);
    await answer();
    expect(await pause()).toBe(5);
  });

  it("asks at once for a page that was kept", async () => {
    await start(true);
    expect(asked).toHaveLength(1);
  });

  it("gives up a question after 10 seconds", async () => {
    await start(true);
    await pass(9999);
    expect(last().signal.aborted).toBe(false);
    await pass(1);
    expect(last().signal.aborted).toBe(true);
    expect(await pause()).toBe(10);
  });

  it("gives up a load after 30 seconds, as a failure, and asks again", async () => {
    await start(true);
    const given: AbortSignal[] = [];
    await pass(9000);
    await answer(unanswered(given));
    await pass(29_999);
    expect(given.map((signal) => signal.aborted)).toEqual([false]);
    await pass(1);
    expect(given.map((signal) => signal.aborted)).toEqual([true]);
    expect(await pause()).toBe(10);
    await answer(unanswered(given));
    await pass(30_000);
    expect(await pause()).toBe(20);
    let drawn = 0;
    await answer(async () => () => drawn++);
    expect(drawn).toBe(1);
    expect(await pause()).toBe(5);
  });

  it("gives up a load when the page is hidden", async () => {
    await start(true);
    const given: AbortSignal[] = [];
    await answer(unanswered(given));
    show(false);
    expect(given.map((signal) => signal.aborted)).toEqual([true]);
    await pass(60_000);
    show(true);
    expect(asked).toHaveLength(2);
  });

  it("waits longer after each failure in a row, and 5 seconds again after an answer", async () => {
    await start(true);
    const pauses: number[] = [];
    for (let i = 0; i < 4; i++) {
      await fail();
      pauses.push(await pause());
    }
    expect(pauses).toEqual([10, 20, 30, 30]);
    await answer();
    expect(await pause()).toBe(5);
    await answer(() => Promise.reject(new Error("the load fails")));
    expect(await pause()).toBe(10);
  });

  it("waits ten times as long as a load took, from 5 to 30 seconds", async () => {
    await start(true);
    for (const [took, expected] of [
      [0, 5],
      [400, 5],
      [900, 9],
      [3000, 30],
      [20_000, 30],
    ] as const) {
      let loaded = (_: () => void) => {};
      let drawn = 0;
      await answer(
        () =>
          new Promise((done) => {
            loaded = done;
          }),
      );
      await pass(took);
      loaded(() => drawn++);
      await turns();
      expect([took, drawn]).toEqual([took, 1]);
      expect([took, await pause()]).toEqual([took, expected]);
    }
  });

  it("asks nothing while hidden, and at once when shown again", async () => {
    await start();
    show(false);
    await pass(60_000);
    expect(asked).toHaveLength(0);
    show(true);
    expect(asked).toHaveLength(1);
    // A question or a load under way when the page is hidden ends there.
    show(false);
    expect(last().signal.aborted).toBe(true);
    await pass(60_000);
    show(true);
    expect(asked).toHaveLength(2);
    let drawn = 0;
    let loaded = (_: () => void) => {};
    await answer(
      () =>
        new Promise((done) => {
          loaded = done;
        }),
    );
    show(false);
    loaded(() => drawn++);
    await turns();
    expect(drawn).toBe(0);
    await pass(60_000);
    expect(asked).toHaveLength(2);
    show(true);
    expect(asked).toHaveLength(3);
  });

  it("asks at once when back on the network, and when the browser brings the page back", async () => {
    await start(true);
    await fail();
    window.dispatchEvent(new Event("online"));
    expect(asked).toHaveLength(2);
    // The question from before has no answer to come.
    window.dispatchEvent(new Event("online"));
    expect(asked[1]?.signal.aborted).toBe(true);
    expect(asked).toHaveLength(3);
    await answer();
    window.dispatchEvent(new Event("pageshow"));
    expect(asked).toHaveLength(3);
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    expect(asked).toHaveLength(4);
    await answer();
    expect(await pause()).toBe(5);
  });

  it("does nothing after it is stopped", async () => {
    await start(true);
    let drawn = 0;
    const { answer: late } = last();
    stop();
    late(async () => () => drawn++);
    await turns();
    show(false);
    show(true);
    window.dispatchEvent(new Event("online"));
    await pass(60_000);
    expect([asked.length, drawn, time.waiting()]).toEqual([1, 0, []]);
  });
});

describe("the number of waiting requests (r-b19b)", () => {
  /** Answers each question at once for so many seconds, and gives when each came and what it was about. */
  async function watch(seconds: number, how: () => Promise<void> = answer) {
    const seen: string[] = [];
    let done = 0;
    for (let s = 0; s <= seconds; s++) {
      if (s > 0) await pass(1000);
      for (; done < asked.length; done++) {
        seen.push(`${s} ${about()[done]}`);
        await how();
      }
    }
    return seen;
  }
  const select = (yes: boolean) => {
    const selection = document.getSelection() as Selection;
    if (yes) selection.selectAllChildren(document.querySelector("main p") as Element);
    else selection.removeAllRanges();
    document.dispatchEvent(new Event("selectionchange"));
  };

  it("is asked for at once, before the page is there, and then every 30 seconds", async () => {
    open(false);
    expect(about()).toEqual(["number"]);
    await answer();
    await pass(29_999);
    expect(asked).toHaveLength(1);
    await pass(1);
    expect(about()).toEqual(["number", "number"]);
  });

  it("is asked for every 5 seconds where the page says so", async () => {
    open(false, 5000);
    await answer();
    expect(await pause()).toBe(5);
    await answer();
    expect(await pause()).toBe(5);
  });

  it("goes in one question with the page's own", async () => {
    open(true);
    expect(about()).toEqual(["number,page"]);
    await answer();
    asked = [];
    const both = await watch(65);
    expect(both.filter((one) => one.includes("number"))).toEqual([
      "30 number,page",
      "60 number,page",
    ]);
    expect(both).toHaveLength(13);
  });

  it("waits for the page's question for up to 5 seconds, and no longer", async () => {
    for (const [loaded, expected] of [
      [28, "33 number,page"],
      [20, "30 number,page"],
    ] as const) {
      open(false);
      await answer();
      await pass(loaded * 1000);
      page.join();
      asked = [];
      const times = await watch(15);
      const first = times.find((one) => one.includes("number")) as string;
      expect(first.replace(/^\d+/, (s) => `${Number(s) + loaded}`)).toBe(expected);
      stop();
      asked = [];
    }
    // A load that took long puts the page's next question off for 30 seconds.
    open(true);
    await answer(async () => {
      await pass(6000);
      return () => {};
    });
    await turns();
    asked = [];
    expect(await watch(34)).toEqual(["24 number", "30 page"]);
  });

  it("goes on while text is selected, alone", async () => {
    open(true);
    await answer();
    select(true);
    asked = [];
    expect(await watch(65)).toEqual(["30 number", "60 number"]);
    select(false);
    expect(about().at(-1)).toBe("page");
  });

  it("asks nothing while hidden, and for all at once when shown again", async () => {
    open(true);
    await answer();
    show(false);
    await pass(120_000);
    expect(asked).toHaveLength(1);
    show(true);
    expect(about()).toEqual(["number,page", "number,page"]);
    stop();
    open(false);
    await answer();
    asked = [];
    show(false);
    show(true);
    expect(about()).toEqual(["number"]);
  });

  it("never waits longer than 30 seconds after failures, which count for both", async () => {
    open(false);
    for (let i = 0; i < 4; i++) {
      await fail();
      expect(await pause()).toBe(30);
    }
    stop();
    asked = [];
    open(true);
    expect(await watch(130, fail)).toEqual([
      ...["0 number,page", "10 page", "30 number,page", "60 number,page"],
      ...["90 number,page", "120 number,page"],
    ]);
  });

  it("does not make the page's own question wait less when only that fails", async () => {
    open(true);
    const failing = () =>
      asked.at(-1)?.about.page
        ? answer(() => Promise.reject(new Error("the load fails")))
        : answer();
    const pages = (await watch(100, failing)).filter((one) => one.includes("page"));
    expect(pages.map((one) => Number.parseInt(one, 10))).toEqual([0, 10, 30, 60, 90]);
  });

  it("drops the question under way when the reader leaves", async () => {
    open(false);
    stop();
    expect(last().signal.aborted).toBe(true);
    await pass(60_000);
    expect(asked).toHaveLength(1);
  });
});

describe("when a page draws", () => {
  const select = (selector: string) => {
    document.getSelection()?.selectAllChildren(document.querySelector(selector) as Element);
    document.dispatchEvent(new Event("selectionchange"));
  };
  const unselect = () => {
    document.getSelection()?.removeAllRanges();
    document.dispatchEvent(new Event("selectionchange"));
  };

  it("asks nothing while text of the page is selected, and at once when that ends", async () => {
    await start();
    select("main p");
    await pass(60_000);
    expect(asked).toHaveLength(0);
    unselect();
    expect(asked).toHaveLength(1);
    await answer();
    // Text outside the page's own does not count.
    select("body > p");
    expect(await pause()).toBe(5);
  });

  it("goes on while only a line break is selected, as by a double click beside a text", async () => {
    const main = document.querySelector("main") as Element;
    main.innerHTML = "<h1>Title</h1>\n<p>some text</p>";
    const selection = document.getSelection() as Selection;
    await start();
    selection.collapse(main, 1);
    selection.extend(main, 2);
    document.dispatchEvent(new Event("selectionchange"));
    expect([selection.isCollapsed, selection.toString()]).toEqual([false, "\n"]);
    expect(await pause()).toBe(5);
    // Left there, it could hold text that the reader never selected once the page is drawn.
    const ranges: number[] = [];
    await answer(async () => () => ranges.push(selection.rangeCount));
    expect(ranges).toEqual([0]);
    expect(await pause()).toBe(5);
  });

  it("drops what it loaded when text was selected meanwhile", async () => {
    await start(true);
    let drawn = 0;
    const load: Load = async () => {
      select("main p");
      return () => drawn++;
    };
    await answer(load);
    await pass(60_000);
    expect([asked.length, drawn]).toEqual([1, 0]);
    unselect();
    expect(asked).toHaveLength(2);
  });

  it("says whether a question failed only once the page stands still", async () => {
    const said: boolean[] = [];
    page = follow(
      (about, signal) =>
        new Promise((done, failed) => {
          asked.push({ about, signal, answer: done, fail: () => failed(new Error("no answer")) });
        }),
      { kept: true, onAnswer: (failed) => said.push(failed) },
    );
    stop = page.stop;
    const scroll = () => window.dispatchEvent(new Event("scroll"));
    scroll();
    await fail();
    await pass(199);
    expect(said).toEqual([]);
    await pass(1);
    expect(said).toEqual([true]);
    await pause();
    scroll();
    await answer();
    expect(said).toEqual([true]);
    await pass(200);
    expect(said).toEqual([true, false]);
  });

  it("draws 200 ms after the page stood still", async () => {
    await start(true);
    let drawn = 0;
    const scroll = () => window.dispatchEvent(new Event("scroll"));
    scroll();
    await answer(async () => () => drawn++);
    await pass(150);
    scroll();
    await pass(199);
    expect(drawn).toBe(0);
    await pass(1);
    expect(drawn).toBe(1);
  });
});

describe("what the human does on the page", () => {
  it("asks about everything at once when it is told to, and drops the question before", async () => {
    await start(true);
    const before = last();
    page.askNow();
    expect([before.signal.aborted, asked.length]).toEqual([true, 2]);
    await answer();
    expect(await pause()).toBe(5);
    expect(about().slice(0, 2)).toEqual(["number,page", "number,page"]);
  });

  it("does not count a selection inside a field, and leaves it there", async () => {
    document.body.innerHTML = "<main><p>some text</p><textarea>some words</textarea></main>";
    const field = document.querySelector("textarea") as HTMLTextAreaElement;
    const selection = document.getSelection() as Selection;
    const range = document.createRange();
    // So do browsers give it: around the field.
    range.selectNode(field);
    selection.addRange(range);
    expect(isSelecting()).toBe(true);
    field.focus();
    if (selection.rangeCount === 0) selection.addRange(range);
    expect(isSelecting()).toBe(false);
    await start(true);
    let drawn = 0;
    await answer(async () => () => drawn++);
    expect([drawn, selection.rangeCount]).toEqual([1, 1]);
    // Text of the page is selected while the field still has the focus.
    selection.selectAllChildren(document.querySelector("p") as Element);
    expect([document.activeElement, isSelecting()]).toEqual([field, true]);
  });
});
