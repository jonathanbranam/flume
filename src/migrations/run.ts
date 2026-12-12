// Runs the missing migrations for flume serve (fl-n7wu), each as one commit. Everything that could
// stop git from bringing the files back is refused before the first change; the record is written
// first, so an interrupted run shows as an uncommitted record. Spec: design/specs/migrations.md.
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, posix } from "node:path";
import { FLUME_YAML, parseDir, readDir } from "../core/layout.ts";
import { git, gitError, noIdentity } from "../daemon/git.ts";
import { CONFLICT, pendingMigrations, recordPath, recordState, withEntry } from "./format.ts";
import { MIGRATIONS, type MigrationSet } from "./index.ts";
import type { Changes, Migration } from "./types.ts";

const list = (paths: string[]): string =>
  paths
    .slice(0, 20)
    .map((p) => `\n  ${p}`)
    .join("") + (paths.length > 20 ? `\n  and ${paths.length - 20} more` : "");

const entries = (z: string): string[] => z.split("\0").filter((s) => s !== "");
const isDsStore = (path: string) => posix.basename(path) === ".DS_Store";
/** What is at `file`, a link itself; undefined for nothing, also when a folder of the path is a file. */
const stat = (file: string) => {
  try {
    return lstatSync(file, { throwIfNoEntry: false });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOTDIR") return undefined;
    throw e;
  }
};

/** `path` and each folder above it, nearest first. */
function upwards(path: string): string[] {
  const parts = path.split("/");
  return parts.map((_, i) => parts.slice(0, parts.length - i).join("/"));
}
/** The path of `set` that is `path` or a folder above it. */
const cover = (path: string, set: { has(p: string): boolean }): string | undefined =>
  upwards(path).find((p) => set.has(p));

/** The folder and file that hold everything a migration may touch, as git arguments. */
const scope = (dir: string): string[] => (dir === "." ? ["."] : [dir, FLUME_YAML]);

/** The one command that puts the files back as they were committed. It deletes nothing. */
function restoreHelp(repo: string, dir: string): string {
  let yaml = existsSync(join(repo, FLUME_YAML));
  try {
    yaml ||= git(repo, ["ls-tree", "--name-only", "HEAD", "--", FLUME_YAML]).trim() !== "";
  } catch {}
  const paths = yaml ? scope(dir) : [dir];
  let lock = ".git/index.lock";
  try {
    lock = git(repo, ["rev-parse", "--path-format=absolute", "--git-path", "index.lock"]).trim();
  } catch {}
  return [
    "Do not commit the files as they are. This command puts them back as they were:",
    `  git -C '${repo.replaceAll("'", "'\\''")}' stash push --include-untracked -- ${paths.join(" ")}`,
    "It deletes nothing: what it takes away is kept in a git stash, with anything you made or edited there since.",
    "Look in it first (git stash show --include-untracked --stat) and drop it only if nothing in it is yours.",
    `If git says ${lock} exists and no git command is running, delete that file first.`,
    "Then run flume serve again.",
  ].join("\n");
}

/** Throws unless git could undo a migration and commit it: step 1 that needs no list of changes. */
function requireSafe(repo: string, dir: string): void {
  const states = { MERGE_HEAD: "merge", CHERRY_PICK_HEAD: "cherry-pick", REVERT_HEAD: "revert" };
  const folders = {
    "rebase-merge": "rebase",
    "rebase-apply": "rebase",
    sequencer: "cherry-pick or revert",
  };
  for (const [file, what] of Object.entries({ ...states, ...folders })) {
    const at = git(repo, ["rev-parse", "--path-format=absolute", "--git-path", file]).trim();
    if (existsSync(at)) throw new Error(`a git ${what} is in progress: finish or abort it first`);
  }
  try {
    git(repo, ["symbolic-ref", "-q", "HEAD"]);
  } catch {
    throw new Error("HEAD is detached: check out a branch first");
  }
  const who = noIdentity(repo);
  if (who !== undefined) throw new Error(`git has no name and email to commit with:\n${who}`);

  const top = git(repo, ["rev-parse", "--show-prefix"]).trim();
  const dirty = entries(
    git(repo, [
      ...["--literal-pathspecs", "status", "--porcelain", "-z", "--no-renames"],
      ...["--untracked-files=all", "--ignore-submodules=none", "--", ...scope(dir)],
    ]),
  )
    .map((s) => s.slice(3))
    .filter((p) => !isDsStore(p))
    .map((p) => (p.startsWith(top) ? p.slice(top.length) : p));
  if (dirty.length > 0)
    throw new Error(`these files have uncommitted changes: commit them first${list(dirty)}`);
  // A lowercase tag is assume-unchanged, S is skip-worktree: git status says nothing of either.
  const hidden = entries(
    git(repo, ["--literal-pathspecs", "ls-files", "-v", "-z", "--", ...scope(dir)]),
  )
    .filter((s) => /^[a-zS]/.test(s))
    .map((s) => s.slice(2));
  if (hidden.length > 0)
    throw new Error(
      `git hides changes in these files (assume-unchanged or skip-worktree): clear that with git update-index --no-assume-unchanged --no-skip-worktree, or git sparse-checkout disable${list(hidden)}`,
    );
}

interface Plan {
  moves: { from: string; to: string }[];
  writes: { path: string; text: string }[];
  deletes: string[];
  /** What the commit holds: every path that changes, a moved folder by its old and new path. */
  commit: string[];
}

/** Check the list of changes against the files and git; throws before anything is changed. */
function plan(repo: string, dir: string, c: Changes): Plan {
  const { moves = [], writes = [], deletes = [] } = c;
  const record = recordPath(repo);
  const wrong = (why: string) => new Error(`its list of changes is wrong: ${why}`);
  const files = [...writes.map((w) => w.path), ...deletes];
  for (const p of [...moves.flatMap((m) => [m.from, m.to]), ...files]) {
    const parts = p.split("/");
    const inside = dir === "." || p.startsWith(`${dir}/`) || p === FLUME_YAML;
    if (!inside || p === record || parts.some((s) => ["", ".", "..", ".git", ".flume"].includes(s)))
      throw wrong(`${p} is not a path it may change`);
  }
  const froms = new Set(moves.map((m) => m.from));
  const tos = new Map(moves.map((m) => [m.to, m.from]));
  if (froms.size < moves.length || tos.size < moves.length) throw wrong("a path is moved twice");
  for (const { from, to } of moves) {
    if (!stat(join(repo, from))?.isDirectory()) throw wrong(`${from} is not a folder`);
    if (stat(join(repo, to))) throw wrong(`${to} exists already`);
    if (cover(posix.dirname(from), froms) || cover(posix.dirname(to), tos) || cover(to, froms))
      throw wrong(`${from} to ${to} is in another moved folder`);
  }
  const named = new Set(files);
  if (named.size < files.length) throw wrong("a file is written or deleted twice");
  /** Where a file is now, before the moves. */
  const now = (p: string) => {
    const to = cover(p, tos);
    return to === undefined ? p : `${tos.get(to)}${p.slice(to.length)}`;
  };
  for (const p of files) {
    if (cover(p, froms)) throw wrong(`${p} is in a folder that was moved`);
    if (cover(posix.dirname(p), named)) throw wrong(`${p} is in a file`);
    const s = stat(join(repo, now(p)));
    if (s?.isDirectory()) throw wrong(`${p} is a folder`);
  }
  for (const p of deletes) {
    if (p === FLUME_YAML) throw wrong(`${p} may not be deleted`);
    if (!stat(join(repo, now(p)))) throw wrong(`${p} does not exist`);
  }
  const yaml = writes.find((w) => w.path === FLUME_YAML);
  if (yaml && parseDir(yaml.text) !== dir) throw wrong(`it changes dir in ${FLUME_YAML}`);

  // Symbolic links and submodules: git does not follow the one or hold the files of the other.
  const touched = [...moves.flatMap((m) => [m.from, m.to]), ...files.map(now), record];
  const modes = entries(
    git(repo, ["--literal-pathspecs", "ls-files", "-s", "-z", "--", ...scope(dir)]),
  ).map((s) => ({ mode: s.slice(0, 6), path: s.slice(s.indexOf("\t") + 1) }));
  const linked = modes.filter((f) => f.mode === "120000" || f.mode === "160000").map((f) => f.path);
  const links = new Set(linked);
  for (const p of touched.flatMap(upwards)) {
    const s = stat(join(repo, p));
    if (s?.isSymbolicLink()) links.add(p);
  }
  const inWay = [...links].filter(
    (l) => cover(l, froms) || touched.some((p) => cover(p, new Set([l]))),
  );
  if (inWay.length > 0)
    throw new Error(`these are symbolic links or submodules, which are not migrated${list(inWay)}`);
  for (const p of touched.flatMap((t) => upwards(posix.dirname(t))))
    if (p !== "." && stat(join(repo, p))?.isDirectory() === false) throw wrong(`${p} is a file`);

  // Ignored files are in no commit: git could not bring them back.
  const ignored = entries(
    git(repo, [
      ...["--literal-pathspecs", "ls-files", "-o", "-i", "--exclude-standard", "-z"],
      ...["--", ...scope(dir)],
    ]),
  )
    .map((p) => p.replace(/\/$/, ""))
    .filter((p) => !isDsStore(p));
  const changed = new Set([...froms, ...files.map(now)]);
  const ignoredSet = new Set(ignored);
  const lost = [
    ...ignored.filter((p) => cover(p, changed)),
    ...[...changed].filter((p) => cover(posix.dirname(p), ignoredSet)),
  ];
  if (lost.length > 0)
    throw new Error(
      `git ignores these files, so it could not bring them back: move them away or commit them (git add --force)${list(lost)}`,
    );

  // The new path of each file: one that git ignores would be left out of the commit, unseen.
  const toOf = new Map(moves.map((m) => [m.from, m.to]));
  const after = new Set<string>([record]);
  const held = new Set<string>(); // moved folders git has files of
  for (const { path } of modes) {
    const from = cover(path, froms);
    if (from === undefined) continue;
    held.add(from);
    if (!isDsStore(path)) after.add(`${toOf.get(from)}${path.slice(from.length)}`);
  }
  for (const p of deletes) after.delete(p);
  for (const w of writes) after.add(w.path);
  let refused: string[] = [];
  try {
    refused = entries(
      git(repo, ["check-ignore", "-z", "--stdin"], [...after].map((p) => `${p}\0`).join("")),
    );
  } catch (e) {
    if ((e as { status?: number }).status !== 1) throw e; // 1: none is ignored
  }
  if (refused.length > 0)
    throw new Error(`git ignores the new path of these files: change .gitignore${list(refused)}`);

  const filled = new Set([...after].map((p) => cover(p, tos)));
  return {
    moves,
    writes,
    deletes,
    commit: [
      record,
      ...held,
      ...[...tos.keys()].filter((t) => filled.has(t)),
      ...files.filter((p) => !cover(p, tos)),
    ],
  };
}

function apply(repo: string, m: Migration, p: Plan): void {
  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  const record = recordPath(repo);
  const had = existsSync(join(repo, record)) ? readFileSync(join(repo, record), "utf8") : "";
  put(record, withEntry(had, m));
  for (const { from, to } of p.moves) {
    for (const f of readdirSync(join(repo, from), { recursive: true, encoding: "utf8" }))
      if (posix.basename(f) === ".DS_Store") rmSync(join(repo, from, f));
    mkdirSync(dirname(join(repo, to)), { recursive: true });
    renameSync(join(repo, from), join(repo, to));
  }
  for (const d of p.deletes) rmSync(join(repo, d));
  for (const w of p.writes) put(w.path, w.text);
}

/** One commit of exactly the plan's paths; they go by standard input, as there may be many. */
function commit(repo: string, m: Migration, p: Plan): void {
  const head = () => {
    try {
      return git(repo, ["rev-parse", "-q", "--verify", "HEAD"]);
    } catch {
      return "";
    }
  };
  const before = head();
  const paths = p.commit.map((x) => `${x}\0`).join("");
  const given = ["--pathspec-from-file=-", "--pathspec-file-nul"];
  try {
    git(repo, ["--literal-pathspecs", "add", "-A", ...given], paths);
    const message = `flume: migration ${m.name} (${m.from} to ${m.to})`;
    git(repo, ["--literal-pathspecs", "commit", "-q", "-m", message, ...given], paths);
  } catch (e) {
    // An error can come after the commit was made (a hook that runs after it, for one).
    if (head() === before || recordState(repo) !== "committed") throw e;
  }
}

/**
 * Bring the files of the tasks repo to this flume's form. Throws with a message for the human when
 * it cannot; `say` gets one line for each migration done.
 */
export function migrate(
  repo: string,
  say: (line: string) => void,
  set: MigrationSet = MIGRATIONS,
): void {
  const dir = readDir(repo);
  const state = recordState(repo);
  if (state === "conflict") throw new Error(CONFLICT(repo));
  if (state === "changed")
    throw new Error(
      `${recordPath(repo)} is not committed: a migration was interrupted. Nothing was changed now.\n${restoreHelp(repo, dir)}`,
    );
  for (const m of pendingMigrations(repo, set)) {
    const name = `migration ${m.name} (${m.from} to ${m.to})`;
    let p: Plan;
    try {
      requireSafe(repo, dir);
      p = plan(repo, dir, m.compute(repo, dir));
    } catch (e) {
      throw new Error(`${name} did not start and changed nothing: ${gitError(e)}`);
    }
    try {
      apply(repo, m, p);
      commit(repo, m, p);
    } catch (e) {
      throw new Error(
        `${name} failed and is not committed: ${gitError(e)}\n${restoreHelp(repo, dir)}`,
      );
    }
    say(`${name} done`);
  }
}
