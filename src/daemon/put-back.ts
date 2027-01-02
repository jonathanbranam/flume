// A change that is taken whole or not at all (ze2a): when writing or committing it fails, the files
// and git's index are put back as they were. It knows nothing of what the change is.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { git } from "../core/git.ts";

/** The change failed (`cause`), and these files could not be put back. */
export class NotPutBack extends Error {
  readonly files: string[];
  constructor(files: string[], cause: unknown) {
    super(`these files could not be put back: ${files.join(", ")}`, { cause });
    this.files = files;
  }
}

/** The bytes of a file; undefined when it is not there. */
function bytesOf(file: string): Buffer | undefined {
  try {
    return readFileSync(file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw e;
  }
}

/** What git's index holds of `folders`, a line for each file; undefined when git does not say. */
function indexOf(root: string, folders: string[]): string[] | undefined {
  try {
    const out = git(root, [
      "--literal-pathspecs",
      ...["ls-files", "--stage", "--full-name", "-z", "--", ...folders],
    ]);
    return out.split("\0").filter((l) => l !== "");
  } catch {
    return undefined;
  }
}

const pathIn = (line: string) => line.slice(line.indexOf("\t") + 1);

/** Make the index hold of `folders` what it held `before`. */
function restoreIndex(root: string, folders: string[], before: string[]): void {
  const now = indexOf(root, folders) ?? [];
  if (now.join("\0") === before.join("\0")) return;
  // A path in a merge conflict has an entry for each stage, and git adds them beside a stage 0 that is
  // there. So every entry that differs goes out first, and then those from before come in.
  const had = new Set(before);
  const differs = now.filter((l) => !had.has(l));
  // Mode 0 takes a path out; git wants an object's name of the right length with it.
  const out = differs.map(
    (l) => `0 ${"0".repeat((l.split(" ")[1] as string).length)}\t${pathIn(l)}`,
  );
  const lines = [...out, ...before].map((l) => `${l}\0`).join("");
  git(root, ["update-index", "-z", "--index-info"], lines);
}

/**
 * Do `change`, which writes only `files` (relative to `root`) and commits no more than their
 * folders. When it throws, the files get their bytes back (one that was not there is removed), and the
 * index what it held of these folders; then the same error is thrown, or NotPutBack.
 */
export function orPutBack<T>(root: string, files: string[], change: () => T): T {
  const folders = [...new Set(files.map((f) => dirname(f)))];
  const kept = files.map((f) => ({ f, bytes: bytesOf(join(root, f)) }));
  const index = indexOf(root, folders);
  try {
    return change();
  } catch (e) {
    const lost = kept.filter(({ f, bytes }) => {
      const file = join(root, f);
      try {
        const now = bytesOf(file);
        if (bytes === undefined) rmSync(file, { force: true });
        else if (!now?.equals(bytes)) writeFileSync(file, bytes);
        return false;
      } catch {
        return true;
      }
    });
    try {
      if (index) restoreIndex(root, folders, index);
    } catch {
      // Somebody else holds git's lock. It was there before too, and then nothing was staged.
    }
    if (lost.length > 0)
      throw new NotPutBack(
        lost.map(({ f }) => f),
        e,
      );
    throw e;
  }
}
