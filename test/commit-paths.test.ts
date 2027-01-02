// The commit of a change (m2fg): it waits a moment for another git command, and a failed one leaves
// git's index as it was. Each test has a repository of its own (i-1de4).
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { whole, writeFile } from "../src/core/change.ts";
import { commitPaths, gitError } from "../src/core/git.ts";

let dir: string;
const children: ChildProcess[] = [];
const git = (...args: string[]) => execFileSync("git", args, { cwd: dir, encoding: "utf8" });
const at = (path: string) => join(dir, path);
const put = (path: string, text: string, mode = 0o644) => {
  mkdirSync(dirname(at(path)), { recursive: true });
  writeFileSync(at(path), text, { mode });
};
const index = () => git("ls-files", "--stage");
const status = () => git("status", "--porcelain").split("\n").filter(Boolean);
const commits = () => Number(git("rev-list", "--count", "HEAD").trim());
/** Run `script` in the background, in the repository. */
const meanwhile = (script: string) =>
  children.push(spawn("sh", ["-c", script], { cwd: dir, stdio: "ignore" }));
const hook = (script: string) => put(".git/hooks/pre-commit", `#!/bin/sh\n${script}\n`, 0o755);
/** A hook that runs once: during flume's commit, somebody commits `tree` of an index like git's own. */
const theirCommit = (tree: string, then = "") =>
  hook(
    `rm .git/hooks/pre-commit
cp .git/index .git/theirs
export GIT_INDEX_FILE=.git/theirs
git update-ref HEAD $(echo theirs | git commit-tree $(${tree}) -p HEAD)
${then}`,
  );
/** The error of a commit that fails, and how long it took. */
const refused = (paths: string[], from = dir): { said: string; ms: number } => {
  const start = Date.now();
  try {
    commitPaths(from, paths, "flume's");
  } catch (e) {
    return { said: gitError(e), ms: Date.now() - start };
  }
  throw new Error("the commit succeeded");
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "flume-commit-"));
  git("init", "-q", "-b", "main");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  put("t/a", "a\n");
  put("t/b", "b\n");
  put("other", "other\n");
  git("add", "-A");
  git("commit", "-qm", "fixture");
});
afterEach(() => {
  for (const c of children.splice(0)) c.kill("SIGKILL");
  rmSync(dir, { recursive: true, force: true });
});

const LOCKS = ["index", "HEAD", "refs/heads/main"];

describe("another git command is at work", () => {
  it.each(LOCKS)("a lock on %s that goes after a moment", (name) => {
    const lock = at(`.git/${name}.lock`);
    writeFileSync(lock, "");
    put("t/a", "new\n");
    meanwhile(`sleep 0.4; rm '${lock}'`);
    const start = Date.now();
    commitPaths(dir, ["t"], "flume's");
    expect(Date.now() - start).toBeGreaterThan(300);
    expect([commits(), status()]).toEqual([2, []]);
  });

  it.each(LOCKS)("a lock on %s that stays", (name) => {
    const lock = at(`.git/${name}.lock`);
    writeFileSync(lock, "");
    put("t/a", "new\n");
    const before = index();
    const { said, ms } = refused(["t"]);
    expect(said).toContain(`${name}.lock`);
    expect(ms).toBeGreaterThan(1000);
    expect(ms).toBeLessThan(3000);
    rmSync(lock);
    expect([index(), commits(), status()]).toEqual([before, 1, [" M t/a"]]);
  });

  it("a slow hook and a lock that stays: no new try when the time is up", () => {
    hook("echo ran >> .git/ran; sleep 0.5");
    writeFileSync(at(".git/HEAD.lock"), "");
    put("t/a", "new\n");
    const { said } = refused(["t"]);
    expect(said).toContain("HEAD.lock");
    const ran = readFileSync(at(".git/ran"), "utf8").trim().split("\n").length;
    expect(ran).toBeGreaterThan(1);
    expect(ran).toBeLessThan(4);
  });

  it("somebody puts a file back during the wait: it gives up", () => {
    const lock = at(".git/index.lock");
    writeFileSync(lock, "");
    meanwhile(`sleep 0.2; printf 'a\\n' > t/a; rm '${lock}'`);
    const change = () =>
      whole(() => {
        writeFile(at("t/a"), "new\n");
        writeFile(at("t/b"), "new\n");
        commitPaths(dir, ["t"], "flume's");
      });
    expect(change).toThrow(/index\.lock/);
    expect([commits(), status()]).toEqual([1, []]);
  });

  it("the other git command took the change into its own commit", () => {
    // It commits by another index, so that flume's lock is never in its way.
    writeFileSync(at(".git/index.lock"), "");
    meanwhile(
      `sleep 0.1; export GIT_INDEX_FILE=.git/theirs; git read-tree HEAD && git add -A && git commit -qm theirs && cp .git/theirs .git/index && rm .git/index.lock`,
    );
    whole(() => {
      writeFile(at("t/a"), "new\n");
      commitPaths(dir, ["t"], "flume's");
    });
    expect([commits(), git("log", "-1", "--format=%s").trim(), status()]).toEqual([
      2,
      "theirs",
      [],
    ]);
    expect(readFileSync(at("t/a"), "utf8")).toBe("new\n");
  });
});

describe("another git command commits during flume's commit", () => {
  const subjects = () => git("log", "--format=%s").trim().split("\n");
  const change = () =>
    whole(() => {
      writeFile(at("t/a"), "new\n");
      commitPaths(dir, ["t"], "flume's");
    });

  it("and takes the change along: it is recorded", () => {
    theirCommit("git write-tree");
    change();
    expect([subjects(), status()]).toEqual([["theirs", "fixture"], []]);
    expect(git("show", "HEAD:t/a")).toBe("new\n");
    expect(readFileSync(at("t/a"), "utf8")).toBe("new\n");
  });

  it("and has nothing of the change: flume commits after it", () => {
    theirCommit("git rev-parse HEAD^{tree}");
    change();
    expect([subjects(), status()]).toEqual([["flume's", "theirs", "fixture"], []]);
  });

  it("and takes the change along, and a lock stays: it is recorded", () => {
    theirCommit("git write-tree", "touch .git/HEAD.lock .git/index.lock");
    change();
    for (const name of ["HEAD", "index"]) rmSync(at(`.git/${name}.lock`), { force: true });
    expect([subjects(), status()]).toEqual([["theirs", "fixture"], []]);
    expect(readFileSync(at("t/a"), "utf8")).toBe("new\n");
  });

  it("and takes the change along, and a hook refuses what somebody edits then", () => {
    theirCommit(
      "git write-tree",
      "echo edit > t/b; printf '#!/bin/sh\\nexit 1\\n' > .git/hooks/pre-commit; chmod +x .git/hooks/pre-commit",
    );
    change();
    expect([subjects(), git("show", "HEAD:t/a")]).toEqual([["theirs", "fixture"], "new\n"]);
    expect(readFileSync(at("t/a"), "utf8")).toBe("new\n");
    expect(readFileSync(at("t/b"), "utf8")).toBe("edit\n");
  });

  it("and a hook refuses flume's: the change is put back, their commit stays", () => {
    theirCommit(
      "git rev-parse HEAD^{tree}",
      "printf '#!/bin/sh\\necho no >&2; exit 1\\n' > .git/hooks/pre-commit; chmod +x .git/hooks/pre-commit",
    );
    expect(change).toThrow(/no/);
    expect([subjects(), status()]).toEqual([["theirs", "fixture"], []]);
    expect(readFileSync(at("t/a"), "utf8")).toBe("a\n");
  });

  it("and writes back the index from before flume's: flume stages the change again", () => {
    git("status"); // so that git writes no index for its own sake
    writeFileSync(at(".git/theirs"), readFileSync(at(".git/index")));
    const script = "#!/bin/sh\nrm .git/hooks/post-index-change; cp .git/theirs .git/index\n";
    put(".git/hooks/post-index-change", script, 0o755);
    change();
    expect([subjects(), status()]).toEqual([["flume's", "fixture"], []]);
  });

  it("git commits and then cannot write its index: it is recorded", () => {
    hook("rm .git/hooks/pre-commit .git/index.lock");
    change();
    expect([subjects(), status()]).toEqual([["flume's", "fixture"], []]);
    expect(readFileSync(at("t/a"), "utf8")).toBe("new\n");
  });
});

describe("a commit that fails", () => {
  it("a hook that refuses runs once", () => {
    hook("echo ran >> .git/ran; echo 'package.lock: the hook says no' >&2; exit 1");
    put("t/a", "new\n");
    const { said, ms } = refused(["t"]);
    expect(said).toBe("package.lock: the hook says no");
    expect(readFileSync(at(".git/ran"), "utf8")).toBe("ran\n");
    expect(ms).toBeLessThan(1000);
  });

  it.each([
    ["the top folder", "", "t"],
    ["a folder below it", "t", "."],
  ])("the index is as before, with paths from %s", (_, from, path) => {
    hook("exit 1");
    // Staged by hand before: a change, a new file, and something outside the paths.
    put("t/a", "staged\n");
    put("t/theirs", "staged\n");
    put("other", "staged\n");
    git("add", "-A");
    put("t/a", "flume's\n");
    put("t/new", "flume's\n");
    rmSync(at("t/b"));
    const before = [index(), status()];
    refused([path], join(dir, from));
    expect([index(), status()]).toEqual(before);
    expect(status()).toEqual(["M  other", "MM t/a", " D t/b", "A  t/theirs", "?? t/new"]);
  });

  it("the index is as before in a merge conflict", () => {
    const commit = (text: string) => {
      put("t/both", text);
      git("add", "t");
      git("commit", "-qm", text.trim());
    };
    commit("base\n");
    git("checkout", "-qb", "side");
    commit("side\n");
    git("checkout", "-q", "main");
    commit("main\n");
    expect(() => execFileSync("git", ["merge", "side"], { cwd: dir, stdio: "pipe" })).toThrow();
    const before = index();
    expect(before.match(/ [123]\tt\/both/g)).toHaveLength(3);
    put("t/a", "changed\n");
    put("t/new", "new\n");
    // Git makes no commit of some paths during a merge, but the paths are staged by then.
    expect(refused(["t"]).said).toContain("merge");
    expect(index()).toBe(before);
    git("fsck");
  });

  it("the index cannot be put back: what stays staged is named", () => {
    // HEAD stays locked, so the change is staged and not committed; then the index is locked too.
    writeFileSync(at(".git/HEAD.lock"), "");
    meanwhile(
      "set -C; until git diff --cached --name-only | grep -q t/new && true > .git/index.lock; do sleep 0.02; done",
    );
    put("t/a", "new\n");
    put("t/new", "new\n");
    const { said } = refused(["t"]);
    expect(said).toMatch(/\.lock[\s\S]*\nThese paths are still staged in git: t\/a, t\/new$/);
    for (const name of ["HEAD", "index"]) rmSync(at(`.git/${name}.lock`));
    expect([commits(), status()]).toEqual([1, ["M  t/a", "A  t/new"]]);
  });
});
