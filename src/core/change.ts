// A change to a task is recorded whole, or not at all (m2fg, i-2902). While a change is open, what
// flume writes through these functions is noted; when the change fails, the notes are undone.
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, sep } from "node:path";

/** The change failed (`cause`), and these files or folders could not be put back. */
export class NotPutBack extends Error {
  readonly files: string[];
  constructor(files: string[], cause: unknown) {
    super(`these files could not be put back: ${files.join(", ")}`, { cause });
    this.files = files;
  }
}

/** One thing that was written, with its path at that time; no bytes: the file is not there. */
type Note =
  | { file: string; before: Buffer | undefined; after: Buffer | undefined; mode?: number }
  | { made: string }
  | { from: string; to: string };

/**
 * The notes of the open change. A variable of the module is safe only because a change runs in one
 * go: whole() refuses one that gives a promise, and one inside another.
 */
let open: Note[] | undefined;

/** The bytes of a file; undefined when it is not there. */
function bytesOf(file: string): Buffer | undefined {
  try {
    return readFileSync(file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw e;
  }
}

const same = (a: Buffer | undefined, b: Buffer | undefined): boolean =>
  a === undefined || b === undefined ? a === b : a.equals(b);

/** Do `write`, which leaves in `file` what `after` makes of its bytes, and note it. */
function noted(
  file: string,
  write: () => void,
  after: (before: Buffer | undefined) => Buffer | undefined,
): void {
  if (!open) {
    write();
    return;
  }
  const before = bytesOf(file);
  const mode = before && statSync(file).mode;
  try {
    write();
  } catch (e) {
    // It may have broken off halfway: what the file holds now is what was written.
    let now: Buffer | undefined;
    try {
      now = bytesOf(file);
    } catch {}
    open.push({ file, before, after: now, mode });
    throw e;
  }
  open.push({ file, before, after: after(before), mode });
}

export function writeFile(file: string, text: string, encoding: BufferEncoding = "utf8"): void {
  noted(
    file,
    () => writeFileSync(file, text, encoding),
    () => Buffer.from(text, encoding),
  );
}

export function appendFile(file: string, text: string): void {
  noted(
    file,
    () => appendFileSync(file, text),
    (before) => Buffer.concat([before ?? Buffer.alloc(0), Buffer.from(text)]),
  );
}

export function removeFile(file: string): void {
  noted(
    file,
    () => rmSync(file),
    () => undefined,
  );
}

/** Make a folder and those above it that are missing. */
export function makeFolder(folder: string): void {
  const missing: string[] = [];
  if (open)
    for (let f = folder; !existsSync(f) && f !== dirname(f); f = dirname(f)) missing.unshift(f);
  try {
    mkdirSync(folder, { recursive: true });
  } finally {
    for (const made of missing) if (existsSync(made)) open?.push({ made });
  }
}

export function moveFolder(from: string, to: string): void {
  renameSync(from, to);
  open?.push({ from, to });
}

/** `path` when it is, or is in, the folder `from`: the same in `to`. */
const moved = (path: string, from: string, to: string): string =>
  path === from || path.startsWith(from + sep) ? join(to, path.slice(from.length)) : path;

/** Where what had `path` at note `at` is after all the moves of the change. */
function placeNow(notes: Note[], path: string, at: number): string {
  let p = path;
  for (const n of notes.slice(at + 1)) if ("from" in n) p = moved(p, n.from, n.to);
  return p;
}

/** Where it was before any of them. */
function placeBefore(notes: Note[], path: string, at: number): string {
  let p = path;
  for (const n of notes.slice(0, at).reverse()) if ("from" in n) p = moved(p, n.to, n.from);
  return p;
}

/** Move every folder back, or none. */
function moveBack(notes: Note[]): boolean {
  const moves = notes.filter((n) => "from" in n).reverse();
  for (const [i, { from, to }] of moves.entries()) {
    try {
      // This fails when something is at the old place, but for an empty folder.
      renameSync(to, from);
    } catch {
      for (const m of moves.slice(0, i).reverse()) renameSync(m.from, m.to);
      return false;
    }
  }
  return true;
}

/** Undo the notes; returns the paths that could not be put back, each where it is now. */
function undo(notes: Note[]): string[] {
  const left = new Set<string>();
  // The folders first: when one cannot go back, the rest stays too, so that no task is half moved.
  if (!moveBack(notes)) {
    for (const [i, n] of notes.entries()) {
      if ("file" in n) left.add(placeNow(notes, n.file, i));
      if ("from" in n) left.add(n.from).add(placeNow(notes, n.to, i));
    }
    return [...left];
  }
  for (const [i, n] of [...notes.entries()].reverse()) {
    if ("file" in n) {
      const file = placeBefore(notes, n.file, i);
      if (left.has(file)) continue;
      try {
        const now = bytesOf(file);
        if (same(now, n.before)) continue;
        // Neither what was there nor what flume wrote: somebody else's, so it stays.
        if (!same(now, n.after)) left.add(file);
        else if (n.before === undefined) rmSync(file);
        else writeFileSync(file, n.before, { mode: n.mode });
      } catch {
        left.add(file);
      }
    } else if ("made" in n) {
      const folder = placeBefore(notes, n.made, i);
      try {
        rmdirSync(folder);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") continue;
        if (![...left].some((l) => l.startsWith(folder + sep))) left.add(folder);
      }
    }
  }
  return [...left];
}

/**
 * Do `change`. When it throws, everything it wrote through this module is undone, but for what
 * keep() kept; then the same error is thrown, or NotPutBack when something could not be put back.
 */
export function whole<T>(change: () => T): T {
  if (open) throw new Error("a change is open already: one cannot run inside another");
  open = [];
  try {
    const r = change();
    if (r instanceof Promise) {
      r.catch(() => {});
      throw new Error("a change must run in one go, not give a promise");
    }
    return r;
  } catch (e) {
    const left = undo(open);
    if (left.length > 0) throw new NotPutBack(left, e);
    throw e;
  } finally {
    open = undefined;
  }
}

/** What was written so far is recorded: nothing undoes it any more. */
export function keep(): void {
  if (open) open = [];
}

/** What the open change wrote last in each file, by where the file is now. */
function lastWritten(): Map<string, Buffer | undefined> {
  const notes = open ?? [];
  const last = new Map<string, Buffer | undefined>();
  for (const [i, n] of notes.entries())
    if ("file" in n) last.set(placeNow(notes, n.file, i), n.after);
  return last;
}

/** The files the open change wrote or removed, where they are now. */
export const writtenFiles = (): string[] => [...lastWritten().keys()];

/** Does every file still hold what the open change wrote last? True when none is open. */
export function asWritten(): boolean {
  try {
    return [...lastWritten()].every(([file, bytes]) => same(bytesOf(file), bytes));
  } catch {
    return false;
  }
}
