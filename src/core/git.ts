import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

/** Run git in `cwd`; `input` is its standard input. Returns its output, of any size; throws when it fails. */
export function git(cwd: string, args: string[], input?: string): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    input,
    maxBuffer: Number.POSITIVE_INFINITY,
  });
}

/** What git said when it failed (its standard error), else the error's message. */
export const gitError = (e: unknown): string => {
  const x = e as { stderr?: string; message: string };
  return (x.stderr || x.message).trim();
};

/** Why git has nobody to commit as in `dir`, in git's words; undefined when it has. */
export function noIdentity(dir: string): string | undefined {
  try {
    git(dir, ["var", "GIT_AUTHOR_IDENT"]);
    git(dir, ["var", "GIT_COMMITTER_IDENT"]);
    return undefined;
  } catch (e) {
    return gitError(e);
  }
}

export interface Project {
  /** The main checkout: the first entry of the worktree list. */
  mainCheckout: string;
  /** The shared git folder, the same from every worktree. */
  commonDir: string;
}

/** The project that `cwd` is in (main checkout, a worktree of it, or a folder inside), or undefined. */
export function findProject(cwd: string): Project | undefined {
  try {
    const commonDir = git(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
    const list = git(cwd, ["worktree", "list", "--porcelain"]);
    const first = list.split("\n").find((l) => l.startsWith("worktree "));
    if (!first) return undefined;
    return { mainCheckout: resolve(first.slice("worktree ".length)), commonDir };
  } catch {
    return undefined;
  }
}

/** Is `dir` inside a git work tree? */
export function inRepo(dir: string): boolean {
  try {
    return git(dir, ["rev-parse", "--is-inside-work-tree"]).trim() === "true";
  } catch {
    return false;
  }
}

const LITERAL = "--literal-pathspecs";
const zList = (out: string): string[] => out.split("\0").filter((s) => s !== "");

/**
 * Commit exactly `paths` (relative to `dir`, including removed ones) as one commit, or make none
 * when nothing in them changed. Never pushes.
 */
export function commitPaths(dir: string, paths: string[], message: string): void {
  // git refuses a path that neither it nor the disk has, such as the old folder of a task it never had.
  const known = paths.filter(
    (p) => existsSync(join(dir, p)) || git(dir, [LITERAL, "ls-files", "-z", "--", p]) !== "",
  );
  if (known.length > 0) git(dir, [LITERAL, "add", "-A", "--", ...known]);
  const diff = ["diff", "--cached", "--name-only", "-z", "--no-renames", "--relative"];
  const changed = git(dir, [LITERAL, ...diff, "--", ...paths]);
  if (changed === "") return;
  const given = ["--pathspec-from-file=-", "--pathspec-file-nul"];
  git(dir, [LITERAL, "commit", "-m", message, ...given], changed);
}

/**
 * Of `files` (relative to `dir`), those flume may rewrite and commit: the ones git ignores are left
 * out. Throws when one has uncommitted changes, so that flume never commits somebody's open edit.
 */
export function rewritable(dir: string, files: string[]): string[] {
  let ignored = new Set<string>();
  try {
    const input = files.map((f) => `${f}\0`).join("");
    ignored = new Set(zList(git(dir, ["check-ignore", "-z", "--stdin"], input)));
  } catch (e) {
    if ((e as { status?: number }).status !== 1) throw e; // 1: none is ignored
  }
  const kept = files.filter((f) => !ignored.has(f));
  if (kept.length === 0) return [];
  const top = git(dir, ["rev-parse", "--show-prefix"]).trim();
  const status = ["status", "--porcelain", "-z", "--no-renames", "--untracked-files=all"];
  const dirty = zList(git(dir, [LITERAL, ...status, "--", ...kept])).map((s) =>
    s.slice(3 + top.length),
  );
  if (dirty.length > 0)
    throw new Error(
      `links in ${dirty.join(", ")} must change with the folder name, but it has uncommitted changes: commit them first. Nothing was changed`,
    );
  return kept;
}

/** Does `path` (relative to `dir`) have uncommitted changes or untracked files? */
export function hasChanges(dir: string, path: string): boolean {
  // --untracked-files: the git configuration may hide them.
  return git(dir, ["status", "--porcelain", "--untracked-files=all", "--", path]).trim() !== "";
}

/** `git clone [--branch B] URL DEST`; returns undefined on success, else git's error text. Never pushes. */
export function cloneRepo(url: string, dest: string, branch?: string): string | undefined {
  const args = ["clone", "-q", ...(branch ? ["--branch", branch] : []), "--", url, dest];
  try {
    execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return undefined;
  } catch (e) {
    return gitError(e);
  }
}

/** The URL of remote `origin` in `dir`, or undefined. */
export function originUrl(dir: string): string | undefined {
  try {
    return git(dir, ["config", "--get", "remote.origin.url"]).trim() || undefined;
  } catch {
    return undefined;
  }
}
