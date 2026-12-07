// The one reader of standard input (fl-ydw3). Standard input can be a non-blocking pipe, where a
// read with nothing waiting fails with EAGAIN: wait and read again, until end of input.
import { readSync } from "node:fs";

/** Standard input could not be read: an ordinary failure (exit 1), not a usage error. */
export class StdinError extends Error {}

const nap = new Int32Array(new SharedArrayBuffer(4));

export function readStdin(): string {
  const chunks: Buffer[] = [];
  const buf = Buffer.alloc(65536);
  for (;;) {
    try {
      const n = readSync(0, buf);
      if (n === 0) return Buffer.concat(chunks).toString("utf8");
      chunks.push(Buffer.from(buf.subarray(0, n)));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EAGAIN")
        throw new StdinError(`cannot read standard input: ${(e as Error).message}`);
      Atomics.wait(nap, 0, 0, 5);
    }
  }
}
