// The time as the daemon's notifications see it (4e5c), so that a test can move minutes and hours by
// hand. None of its calls keeps a daemon that stops alive.
export interface Clock {
  /** Now, in ms since 1970. */
  now(): number;
  /** Call `f` once, after `ms`; what it returns cancels that. */
  after(ms: number, f: () => void): () => void;
  /** Call `f` every `ms`; what it returns ends that. */
  every(ms: number, f: () => void): () => void;
}

export const realClock: Clock = {
  now: () => Date.now(),
  after(ms, f) {
    const t = setTimeout(f, ms).unref();
    return () => clearTimeout(t);
  },
  every(ms, f) {
    const t = setInterval(f, ms).unref();
    return () => clearInterval(t);
  },
};
