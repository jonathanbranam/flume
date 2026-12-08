import type { ChildProcess } from "node:child_process";

/**
 * Resolves with the lines `flume serve` has printed up to and including its address line (the one
 * starting with http://). Serve prints the version line first, and the lines may arrive in one
 * chunk or several, so this reads until a complete address line has arrived. Rejects if serve
 * exits first.
 */
export function serveLines(child: ChildProcess): Promise<string[]> {
  return new Promise<string[]>((res, rej) => {
    let out = "";
    child.stdout?.on("data", (d: Buffer | string) => {
      out += String(d);
      const m = out.match(/^http:\/\/\S+\n/m);
      if (m?.index === undefined) return;
      res(
        out
          .slice(0, m.index + m[0].length)
          .trimEnd()
          .split("\n"),
      );
    });
    child.once("exit", (code) => rej(new Error(`serve exited ${code}`)));
  });
}

/** The address `flume serve` printed: the line starting with http://. */
export async function serveAddress(child: ChildProcess): Promise<string> {
  return (await serveLines(child)).at(-1) ?? "";
}
