// @vitest-environment jsdom
// When an open page asks whether something changed, and when it draws what it loaded.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { follow, type Load } from "../../ui/src/follow.ts";
import { stopClock, type TestClock } from "./clock.ts";

let time: TestClock;
let visible = true;
let stop = () => {};
/** The questions so far, and how to answer the last one. */
let asked: { signal: AbortSignal; answer: (load?: Load) => void; fail: () => void }[];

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

function start(atOnce = false) {
  stop = follow(
    (signal) =>
      new Promise((done, failed) => {
        const fail = () => failed(new Error("no answer"));
        signal.addEventListener("abort", fail);
        asked.push({ signal, answer: done, fail });
      }),
    atOnce,
  );
}

describe("when a page asks", () => {
  it("asks 5 seconds after the last answer, one question at a time", async () => {
    start();
    await pass(4999);
    expect(asked).toHaveLength(0);
    await pass(1);
    expect(asked).toHaveLength(1);
    await pass(9000);
    expect(asked).toHaveLength(1);
    await answer();
    expect(await pause()).toBe(5);
  });

  it("asks at once for a page that was kept", () => {
    start(true);
    expect(asked).toHaveLength(1);
  });

  it("gives up a question after 10 seconds", async () => {
    start(true);
    await pass(9999);
    expect(last().signal.aborted).toBe(false);
    await pass(1);
    expect(last().signal.aborted).toBe(true);
    expect(await pause()).toBe(10);
  });

  it("gives up a load after 30 seconds, as a failure, and asks again", async () => {
    start(true);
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
    start(true);
    const given: AbortSignal[] = [];
    await answer(unanswered(given));
    show(false);
    expect(given.map((signal) => signal.aborted)).toEqual([true]);
    await pass(60_000);
    show(true);
    expect(asked).toHaveLength(2);
  });

  it("waits longer after each failure in a row, and 5 seconds again after an answer", async () => {
    start(true);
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
    start(true);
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
    start();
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
    start(true);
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
    start(true);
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
    start();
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
    start();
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
    start(true);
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

  it("draws 200 ms after the page stood still", async () => {
    start(true);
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
