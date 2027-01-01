import { execFileSync, spawn } from "node:child_process";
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

/** As git(), without holding up this process; `stop` ends it, and `done` then fails. */
export function gitInBackground(
  cwd: string,
  args: string[],
): { done: Promise<string>; stop: () => void } {
  const child = spawn("git", args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
  const out: Buffer[] = [];
  const err: Buffer[] = [];
  child.stdout.on("data", (d: Buffer) => out.push(d));
  child.stderr.on("data", (d: Buffer) => err.push(d));
  const done = new Promise<string>((resolveDone, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => {
      if (code === 0) return resolveDone(Buffer.concat(out).toString("utf8"));
      const said = Buffer.concat(err).toString("utf8").trim();
      reject(new Error(said || `git ${args[0]} ended with ${signal ?? code}`));
    });
  });
  return { done, stop: () => child.kill("SIGKILL") };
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

/** The branch checked out in `dir`; "" when none is (a detached HEAD). */
export function currentBranch(dir: string): string {
  try {
    return git(dir, ["symbolic-ref", "-q", "--short", "HEAD"]).trim();
  } catch {
    return "";
  }
}

/** The default branch of `origin`, as the clone on disk knows it (no network); undefined when not known. */
export function originHead(dir: string): string | undefined {
  const prefix = "refs/remotes/origin/";
  try {
    const ref = git(dir, ["symbolic-ref", "-q", `${prefix}HEAD`]).trim();
    return ref.startsWith(prefix) ? ref.slice(prefix.length) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * How many commits of `from` the clone does not know `origin`'s `branch` to have (all of them when
 * it knows no such branch there); 0 when `from` names no commit.
 */
export function commitsAhead(dir: string, branch: string, from = `refs/heads/${branch}`): number {
  const count = (...args: string[]) =>
    Number(git(dir, ["rev-list", "--count", ...args, "--"]).trim());
  try {
    return count(`refs/remotes/origin/${branch}..${from}`);
  } catch {
    try {
      return count(from);
    } catch {
      return 0;
    }
  }
}

/** Check out `branch` (one only `origin` has is made to track it); git's error text on failure. */
export function checkoutBranch(dir: string, branch: string): string | undefined {
  if (branch.startsWith("-")) return `not a branch name: ${branch}`;
  try {
    git(dir, ["checkout", "-q", branch, "--"]);
    return undefined;
  } catch (e) {
    return gitError(e);
  }
}

/** The environment in which git and ssh fail instead of asking for a password or passphrase. */
function unattendedEnv(dir: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GIT_TERMINAL_PROMPT: "0",
    // What git says is read by flume (a conflict is told at once), so not in the human's language.
    LC_ALL: "C",
    GIT_ASKPASS: "",
    SSH_ASKPASS: "",
    SSH_ASKPASS_REQUIRE: "never",
    GCM_INTERACTIVE: "never",
  };
  let ssh = process.env.GIT_SSH_COMMAND;
  if (!ssh) {
    try {
      ssh = git(dir, ["config", "--get", "core.sshCommand"]).trim();
    } catch {}
  }
  // GIT_SSH names a program that may not know ssh's options: leave it in charge.
  if (ssh || !process.env.GIT_SSH) env.GIT_SSH_COMMAND = `${ssh || "ssh"} -o BatchMode=yes`;
  return env;
}

export interface PushResult {
  ok: boolean;
  /** The remote has commits this computer does not. */
  conflict?: boolean;
  /** One line saying why it failed. */
  reason?: string;
}

/**
 * Push `branch` to the branch of the same name on `origin`, and nothing else: never forced, never
 * asking for anything, and ended after `timeoutMs`. Does not block; `stop` ends it early.
 */
export function pushBranch(
  dir: string,
  branch: string,
  timeoutMs: number,
): { done: Promise<PushResult>; stop: () => void } {
  const ref = `refs/heads/${branch}`;
  const args = ["push", "--porcelain", "--no-follow-tags", "origin", `${ref}:${ref}`];
  // detached: a session of its own, so ssh has no terminal to ask on and all of it can be ended.
  const child = spawn("git", args, {
    cwd: dir,
    env: unattendedEnv(dir),
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (d) => {
    stdout += d;
  });
  child.stderr.on("data", (d) => {
    stderr += d;
  });
  const stop = () => {
    try {
      if (child.pid) process.kill(-child.pid, "SIGKILL");
    } catch {}
  };
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    stop();
  }, timeoutMs);
  const done = new Promise<PushResult>((resolveDone) => {
    const end = (r: PushResult) => {
      clearTimeout(timer);
      resolveDone(r);
    };
    child.once("error", (e) => end({ ok: false, reason: e.message }));
    child.once("close", (code) => {
      if (code === 0) return end({ ok: true });
      if (timedOut) return end({ ok: false, reason: "the push did not finish in time" });
      if (/\[rejected\] \((fetch first|non-fast-forward)\)/.test(stdout))
        return end({
          ok: false,
          conflict: true,
          reason: "origin has commits this computer does not",
        });
      const lines = `${stderr}\n${stdout}`.split("\n").map((l) => l.trim());
      const line = lines.find((l) => l.startsWith("!")) ?? lines.find((l) => l !== "");
      // A URL's user and password are not for the screen.
      const reason = (line ?? `git push exited ${code}`)
        .replace(/:\/\/[^/@\s]+@/g, "://")
        .replace(/\s+/g, " ");
      end({ ok: false, reason });
    });
  });
  return { done, stop };
}
