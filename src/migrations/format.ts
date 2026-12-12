// Which form the files of a tasks repo are in, and the one check that they are in this flume's
// (fl-n7wu). Spec: design/specs/migrations.md.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";
import { packageVersion } from "../cli/version.ts";
import { rel } from "../core/layout.ts";
import { git } from "../daemon/git.ts";
import { MIGRATIONS, type MigrationSet } from "./index.ts";
import type { Migration } from "./types.ts";

/** The form of a tasks repo with no record: the last one before migrations were tracked. */
const UNTRACKED = "0.26.0";
const VERSION = /^\d+\.\d+\.\d+$/;

/** Below 0, 0 or above 0: versions compare part by part, as numbers. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [a.split(".").map(Number), b.split(".").map(Number)];
  return [0, 1, 2].map((i) => (x[i] ?? 0) - (y[i] ?? 0)).find((d) => d !== 0) ?? 0;
}

/** The record's path, relative to the tasks repo. */
export const recordPath = (repo: string): string => rel(repo, "migrations.yaml");

const newest = (set: MigrationSet) => set.migrations.at(-1) as Migration;

/** The record's text with the entry for `m` added (the start entry comes first when there is none). */
export function withEntry(text: string, m: Migration): string {
  const at = `at: ${new Date().toISOString().slice(0, 19)}Z, flume: ${packageVersion()}`;
  const before = text === "" ? startText(UNTRACKED) : text.endsWith("\n") ? text : `${text}\n`;
  return `${before}- {name: ${m.name}, from: ${m.from}, to: ${m.to}, ${at}}\n`;
}

/** A new record: the files are in the form of `to` (default: this flume's). */
export function startText(to: string = newest(MIGRATIONS).to): string {
  const at = `${new Date().toISOString().slice(0, 19)}Z`;
  return `# The migrations these files have had. Flume writes this; do not edit it.\n- {name: start, to: ${to}, at: ${at}, flume: ${packageVersion()}}\n`;
}

/** The format version the record gives; throws when the record is damaged. */
function formatVersion(repo: string, set: MigrationSet): string {
  const path = recordPath(repo);
  if (!existsSync(join(repo, path))) return UNTRACKED;
  const damaged = (why: string) =>
    new Error(
      `${path} is damaged: ${why}. Nothing was changed. git log -- ${path} shows its versions`,
    );
  const doc = parseDocument(readFileSync(join(repo, path), "utf8"), { schema: "failsafe" });
  const list = doc.errors.length > 0 ? undefined : doc.toJS();
  if (!Array.isArray(list) || list.length === 0) throw damaged("it is not a list of migrations");
  const oldest = set.migrations[0] as Migration;
  let last = "";
  for (const [i, e] of list.entries()) {
    const { name, to } = (e ?? {}) as Record<string, unknown>;
    if (typeof name !== "string" || typeof to !== "string" || !VERSION.test(to))
      throw damaged(`entry ${i + 1} has no name or no version`);
    if ((i === 0) !== (name === "start"))
      throw damaged("start must be its first entry and no other");
    if (i > 0 && compareVersions(to, last) <= 0)
      throw damaged(`its versions do not rise (${to} after ${last})`);
    last = to;
    if (i === 0) continue;
    const known = set.migrations.find((m) => m.name === name);
    if (known && known.to !== to)
      throw damaged(`it has ${name} to ${to}, but this flume's ${name} is to ${known.to}`);
    if (!known && compareVersions(to, oldest.from) > 0 && compareVersions(to, newest(set).to) <= 0)
      throw damaged(`this flume knows no migration ${name} to ${to}`);
  }
  return last;
}

/**
 * The migrations the files still need, in order; none when they are in the current form. Throws
 * when this flume cannot bring them there.
 */
export function pendingMigrations(repo: string, set: MigrationSet = MIGRATIONS): Migration[] {
  const at = formatVersion(repo, set);
  const now = newest(set).to;
  if (compareVersions(at, now) > 0)
    throw new Error(
      `the files in ${repo} are in the form of flume ${at}, newer than this flume knows (${now}): update flume`,
    );
  const { migrations, lastWithOlder: old } = set;
  if (compareVersions(at, (migrations[0] as Migration).from) < 0)
    throw new Error(
      `the files in ${repo} are in the form of flume ${at}, older than this flume can migrate${
        old
          ? `: run flume serve of flume ${old.version} (commit ${old.commit}) once, then this one`
          : ""
      }`,
    );
  return migrations.filter((m) => compareVersions(m.to, at) > 0);
}

/** Is the record as committed, changed since, or in a merge conflict? */
export function recordState(repo: string): "committed" | "changed" | "conflict" {
  let s: string;
  try {
    s = git(repo, [
      ...["--no-optional-locks", "--literal-pathspecs", "status", "--porcelain"],
      ...["--untracked-files=all", "--", recordPath(repo)],
    ]);
  } catch {
    return "committed"; // not a git repository
  }
  if (s === "") return "committed";
  return /^(U.|.U|AA|DD) /.test(s) ? "conflict" : "changed";
}

export const CONFLICT = (repo: string) =>
  `${recordPath(repo)} has a merge conflict: keep the lines of one side, then finish the merge`;

/**
 * The shared check: throws unless the files are in this flume's form. A command that works without
 * the daemon also refuses while the record is uncommitted; the daemon itself (`daemon`) never
 * starts in that state, and needs only the file.
 */
export function requireCurrentForm(repo: string, o: { daemon?: boolean } = {}): void {
  const state = o.daemon ? "committed" : recordState(repo);
  if (state === "conflict") throw new Error(CONFLICT(repo));
  if (state === "changed")
    throw new Error(
      `${recordPath(repo)} is not committed: a migration is running or was interrupted. Wait for flume serve; if it is not running, the human starts it and it says what to do`,
    );
  const [next] = pendingMigrations(repo);
  if (next)
    throw new Error(
      `the files in ${repo} are in an older form than this flume reads (the migration ${next.name} is missing): the human must restart flume serve, which migrates them`,
    );
}
