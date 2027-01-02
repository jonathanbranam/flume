// A clock that a test moves by hand, in the place of the daemon's own (4e5c).
import type { Clock } from "../src/daemon/clock.ts";

interface Due {
  at: number;
  every?: number;
  f: () => void;
}

export interface FakeClock extends Clock {
  /** Let `ms` pass: everything due by then is called, in order, each at its own time. */
  move(ms: number): void;
  /** How many calls are still to come. */
  waiting(): number;
}

export function fakeClock(start = Date.now()): FakeClock {
  let now = start;
  const due = new Set<Due>();
  const add = (d: Due) => {
    due.add(d);
    return () => void due.delete(d);
  };
  return {
    now: () => now,
    after: (ms, f) => add({ at: now + ms, f }),
    every: (ms, f) => add({ at: now + ms, every: ms, f }),
    waiting: () => due.size,
    move(ms) {
      const end = now + ms;
      for (;;) {
        const next = [...due].filter((d) => d.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        now = Math.max(now, next.at);
        if (next.every) next.at += next.every;
        else due.delete(next);
        next.f();
      }
      now = end;
    },
  };
}
