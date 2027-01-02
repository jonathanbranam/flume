// @vitest-environment jsdom
// Where what the reader is reading went, from the page's texts before and after a change.
import { afterEach, describe, expect, it, vi } from "vitest";
import { keepingPlace, whereIs } from "../../ui/src/place.ts";

/** The text at the place marked with * before, and the one it leads to after. */
function went(before: string, after: string) {
  const old = before.split(" ").filter(Boolean);
  const at = old.findIndex((text) => text.startsWith("*"));
  const now = after.split(" ").filter(Boolean);
  const found = whereIs(
    old.map((text) => text.replace("*", "")),
    at,
    now,
  );
  return found && [found.was - at, found.is, now[found.is]];
}

describe("where the text in view went", () => {
  it.each([
    ["lines above", "a b *c d", "x y a b c d", [0, 4, "c"]],
    ["lines below", "a b *c d", "a b c x d y", [0, 2, "c"]],
    ["lines on both sides", "a b *c d", "x a b c y d", [0, 3, "c"]],
    ["lines taken away above", "a b *c d", "c d", [0, 0, "c"]],
    ["nothing changed", "a *b c", "a b c", [0, 1, "b"]],
    ["the text itself changed", "a b *c d", "a b C d", [-1, 1, "b"]],
    ["it and its neighbours deleted", "a b c *d e f", "x a b f", [-2, 2, "b"]],
    ["it is the first, and changed", "*a b", "A b", undefined],
    ["everything replaced", "a *b c", "x y z", undefined],
    ["nothing after", "a *b", "", undefined],
    ["a file above in a folder", "b.md *c.md d.md", "a.md b.md c.md d.md", [0, 2, "c.md"]],
  ])("%s", (_, before, after, expected) => {
    expect(went(before, after)).toEqual(expected);
  });

  it("finds the right one of several with the same text", () => {
    // Equal rows, with a row added above and one below.
    expect(went("h = = *= = t", "h n = = = = m t")).toEqual([0, 4, "="]);
    expect(went("h a = b = *c = d t", "h n a = b = c = d m t")).toEqual([0, 6, "c"]);
    expect(went("h a *= b = c t", "h n a = b = c m t")).toEqual([0, 3, "="]);
    expect(went("h a = b *= c t", "h n a = b = c m t")).toEqual([0, 5, "="]);
  });

  it("looks first for those that are to be held before it", () => {
    const [before, after] = [
      ["a", "b", "c", "d"],
      ["a", "d"],
    ];
    expect(whereIs(before, 1, after, [1, 2, 3])).toEqual({ was: 3, is: 1 });
    expect(whereIs(before, 1, after, [1, 2])).toEqual({ was: 0, is: 0 });
  });

  it("has nothing to find in an empty page", () => {
    expect(whereIs([], -1, ["a"])).toBeUndefined();
  });
});

describe("what stays in place while the human answers", () => {
  const request = (key: string, answer: string, lines = 3) =>
    `<article class="request" data-key="${key}"><h2>T</h2>${"<p>line</p>".repeat(lines)}${answer}</article>`;
  const BOX =
    '<div data-unit="box"><textarea></textarea></div><div data-unit="answer">buttons</div>';
  const DONE = '<div data-unit="answer">Approved.</div>';
  /** Each unit is a row of 20 under the scroll position. */
  const layOut = (html: string) => {
    document.body.innerHTML = `<main>${html}</main>`;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      const rows = [...document.querySelectorAll("h2, p, [data-unit]")];
      return new DOMRect(0, rows.indexOf(this) * 20 - window.scrollY, 100, 20);
    });
    window.scrollTo = ((_: number, y: number) => {
      Object.assign(window, { scrollY: y });
    }) as typeof window.scrollTo;
  };
  const top = (key: string, unit: string) =>
    document.querySelector(`[data-key=${key}] [data-unit=${unit}]`)?.getBoundingClientRect().top;
  const main = () => document.querySelector("main") as HTMLElement;
  afterEach(() => {
    vi.restoreAllMocks();
    Object.assign(window, { scrollY: 0 });
  });

  it("holds the box that has the focus before what stands above it", () => {
    for (const focused of [true, false]) {
      layOut(request("a", BOX) + request("b", BOX));
      window.scrollTo(0, 20);
      if (focused) document.querySelectorAll("textarea")[1]?.focus();
      const before = top("b", "box") as number;
      // A line more in the second: what is above it stays, or the box does.
      keepingPlace(() => {
        document.querySelectorAll("h2")[1]?.insertAdjacentHTML("afterend", "<p>new</p>");
      });
      expect((top("b", "box") as number) - before).toBe(focused ? 0 : 20);
    }
  });

  it("holds the line of an answer where its buttons were", () => {
    layOut(request("a", BOX) + request("b", BOX) + request("c", BOX));
    window.scrollTo(0, 60);
    const before = top("b", "answer");
    keepingPlace(() => {
      main().innerHTML = request("a", BOX) + request("b", DONE, 0) + request("c", BOX);
    }, "b\nanswer");
    expect(top("b", "answer")).toBe(before);
    expect(window.scrollY).toBe(-20);
  });
});
