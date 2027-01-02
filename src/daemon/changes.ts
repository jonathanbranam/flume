// Whether what a page shows has changed (bnkg): versions of files and folders, made from a look at the
// disk. No git, no watcher, nothing remembered: design/specs/documents.md, "Whether something changed".
import { createHmac, randomBytes } from "node:crypto";
import { type Dirent, readdirSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { isHidden, isPlain, sampleOf, within } from "../core/showable.ts";

/** Made anew with each daemon: nobody can work out what a version was made from. */
const KEY = randomBytes(32);

/**
 * A version made from what was found. The path is always in it, also when nothing was found: equal
 * versions of two paths would tell that neither is there.
 */
export const version = (...found: unknown[]) =>
  createHmac("sha256", KEY).update(JSON.stringify(found)).digest("base64url").slice(0, 22);

/** The real place of `path` ("" is the top); undefined when it is not there, outside or under .git. */
function placeOf(dir: string, path: string): string | undefined {
  if (path === "") return dir;
  if (!isPlain(path)) return undefined;
  try {
    const place = realpathSync(join(dir, path));
    const real = within(dir, place);
    return real === undefined || real.split("/").includes(".git") ? undefined : place;
  } catch {
    return undefined;
  }
}

/** The time and size of what is at `place`, to the nanosecond. */
function look(place: string) {
  try {
    const stat = statSync(place, { bigint: true });
    const is = stat.isFile() ? "file" : stat.isDirectory() ? "folder" : "other";
    return { is, time: `${stat.mtimeNs}`, size: `${stat.size}`, inode: `${stat.ino}` };
  } catch {
    return undefined;
  }
}

/** What is in the folder and not hidden, by name; undefined when it is no folder of the repo. */
function entriesOf(dir: string, folder: string): Dirent[] | undefined {
  const place = placeOf(dir, folder);
  if (place === undefined) return undefined;
  try {
    return readdirSync(place, { withFileTypes: true })
      .filter((entry) => !isHidden(entry.name))
      .sort((a, b) => (a.name < b.name ? -1 : 1));
  } catch {
    return undefined;
  }
}

/** Another one when the file's text, size or time changed, or another file took its place. */
export function fileVersion(dir: string, path: string): string {
  const place = placeOf(dir, path);
  const found = place === undefined ? undefined : look(place);
  return version("file", dir, path, found?.is === "file" ? found : null);
}

/** Another one when a file came to the folder or left it. */
export function namesVersion(dir: string, folder: string): string {
  const entries = entriesOf(dir, folder);
  const names = entries?.filter((entry) => !entry.isDirectory()).map((entry) => entry.name);
  return version("names", dir, folder, names ?? null);
}

/**
 * Another one when something in the folder came, went or changed. A sub-folder counts with its time
 * and its sample: the sample tells when the first file comes to it deeper down, or the last one goes.
 */
export function folderVersion(dir: string, folder: string): string {
  const under = (name: string) => (folder === "" ? name : `${folder}/${name}`);
  const top = placeOf(dir, folder) ?? "";
  const found = entriesOf(dir, folder)?.map((entry) => {
    const path = under(entry.name);
    // Only a link can lead elsewhere; finding the real place of each file would cost the most.
    const place = entry.isSymbolicLink() ? placeOf(dir, path) : join(top, entry.name);
    const { is, time, size } = (place !== undefined && look(place)) || {};
    if (is === "file") return [entry.name, time, size];
    return entry.isDirectory() ? [entry.name, time, sampleOf(dir, path)] : [entry.name];
  });
  return version("folder", dir, folder, found ?? null);
}
