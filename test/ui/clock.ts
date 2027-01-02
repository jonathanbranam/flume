// A clock that stands still until the test moves it, in place of the pages' own.
import { clock } from "../../ui/src/follow.ts";

export interface TestClock {
  /** Moves it on, and runs what is due on the way, in its order. */
  advance(ms: number): void;
  /** How long until each thing that is waiting. */
  waiting(): number[];
}

export function stopClock(): TestClock {
  let now = 1_000_000;
  let last = 0;
  const due = new Map<number, { at: number; run: () => void }>();
  const next = (until: number) =>
    [...due].filter(([, { at }]) => at <= until).sort(([, a], [, b]) => a.at - b.at)[0];
  clock.now = () => now;
  clock.set = (run, ms) => {
    due.set(++last, { at: now + ms, run });
    return last;
  };
  clock.clear = (id) => void due.delete(id as number);
  return {
    advance(ms) {
      const until = now + ms;
      for (let one = next(until); one; one = next(until)) {
        const [id, { at, run }] = one;
        due.delete(id);
        now = at;
        run();
      }
      now = until;
    },
    waiting: () => [...due.values()].map(({ at }) => at - now).sort((a, b) => a - b),
  };
}
