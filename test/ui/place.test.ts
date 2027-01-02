// Where what the reader is reading went, from the page's texts before and after a change.
import { describe, expect, it } from "vitest";
import { whereIs } from "../../ui/src/place.ts";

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
