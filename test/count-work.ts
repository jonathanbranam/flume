// Counts the work flume does (dmqu), so that a test can limit it without a clock: the processes it
// starts, by stand-ins for git, ps and tmux, and the files it opens in this process.
import { execFileSync } from "node:child_process";
import fs, { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { delimiter, join } from "node:path";

const PROGRAMS = ["git", "ps", "tmux"] as const;
type Program = (typeof PROGRAMS)[number];

export interface Processes {
  /** What PATH has to be for the stand-ins to be found first. */
  path: string;
  /** The calls since the last clear, each as its program and arguments. */
  calls(program?: Program): string[];
  clear(): void;
  /** Hold each call whose last argument is `last` until `release`. */
  hold(last: string): void;
  release(): void;
}

/** Where the real program is; undefined when this computer has none. */
function real(program: string): string | undefined {
  try {
    return execFileSync("sh", ["-c", `command -v ${program}`], { encoding: "utf8" }).trim();
  } catch {
    return undefined;
  }
}

/** Make the stand-ins in the folder `dir`: each writes a line to a log and becomes the real program. */
export function standIns(dir: string): Processes {
  const log = join(dir, "calls.log");
  const held = join(dir, "held");
  const bin = join(dir, "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(log, "");
  for (const program of PROGRAMS) {
    const at = real(program);
    if (!at) continue;
    const script = `#!/bin/sh
{ printf '%s' '${program}'; printf ' %s' "$@" | tr '\\n' ' '; echo; } >> '${log}'
for last; do :; done
while [ -f '${held}' ] && [ "$(cat '${held}')" = "$last" ]; do sleep 0.02; done
exec '${at}' "$@"
`;
    writeFileSync(join(bin, program), script);
    chmodSync(join(bin, program), 0o755);
  }
  return {
    path: `${bin}${delimiter}${process.env.PATH}`,
    calls: (program) =>
      readFileSync(log, "utf8")
        .split("\n")
        .filter((l) => l !== "" && (!program || l.startsWith(`${program} `))),
    clear: () => writeFileSync(log, ""),
    hold: (last) => writeFileSync(held, last),
    release: () => {
      if (existsSync(held)) rmSync(held);
    },
  };
}

/** Put the stand-ins first in this process's PATH while `work` runs. */
export async function withStandIns<T>(p: Processes, work: () => Promise<T> | T): Promise<T> {
  const before = process.env.PATH;
  process.env.PATH = p.path;
  try {
    return await work();
  } finally {
    process.env.PATH = before;
  }
}

/** The files under `dir` that this process opens while `work` runs, each as often as it is opened. */
export async function filesOpened(dir: string, work: () => Promise<unknown> | unknown) {
  const opened: string[] = [];
  // readFileSync opens its file with openSync: that is one file opened.
  let inside = false;
  const names = ["openSync", "readFileSync"] as const;
  const before = Object.fromEntries(names.map((n) => [n, fs[n]]));
  for (const name of names) {
    const own = fs[name] as (...args: unknown[]) => unknown;
    Object.assign(fs, {
      [name]: (...args: unknown[]) => {
        if (inside) return own(...args);
        if (String(args[0]).startsWith(dir)) opened.push(String(args[0]));
        inside = true;
        try {
          return own(...args);
        } finally {
          inside = false;
        }
      },
    });
  }
  syncBuiltinESMExports();
  try {
    await work();
  } finally {
    Object.assign(fs, before);
    syncBuiltinESMExports();
  }
  return opened;
}
