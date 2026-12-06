// The release step, run by `just release` on main right after each landing (docs/release.md).
// - package.json's version has no section in CHANGELOG.md: rename "## Unreleased" to
//   "## <version> - <today>", put a fresh empty "## Unreleased" above it, commit "Release <version>".
// - the version already has a section (a landing with no bump): do nothing; the Unreleased lines
//   stay until the next bump's release.
// - Unreleased is empty: do nothing.
// Refuses (exit 1) when the worktree has other uncommitted changes. Touches only CHANGELOG.md.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return { status: r.status, out: (r.stdout ?? "").trim(), err: (r.stderr ?? "").trim() };
}

export function release(cwd = process.cwd(), today = new Date().toISOString().slice(0, 10)) {
  const dirty = git(cwd, ["status", "--porcelain"]).out;
  if (dirty) {
    return { ok: false, message: `release: the worktree has uncommitted changes:\n${dirty}` };
  }
  const version = JSON.parse(readFileSync(join(cwd, "package.json"), "utf8")).version;
  const path = join(cwd, "CHANGELOG.md");
  const lines = readFileSync(path, "utf8").split("\n");
  const start = lines.findIndex((l) => l.trim() === "## Unreleased");
  if (start < 0) return { ok: false, message: "release: CHANGELOG.md has no '## Unreleased'" };
  let end = lines.findIndex((l, i) => i > start && l.startsWith("## "));
  if (end < 0) end = lines.length;
  const entries = lines.slice(start + 1, end).filter((l) => l.trim() && !l.startsWith("### "));
  if (entries.length === 0)
    return { ok: true, message: "release: Unreleased is empty; nothing to do" };

  const hasSection = lines.some((l) => l.startsWith(`## ${version} - `));
  if (hasSection) {
    return { ok: true, message: `release: ${version} already has a section; nothing to do` };
  }
  const message = `Release ${version}`;
  const out = [
    ...lines.slice(0, start + 1),
    "",
    `## ${version} - ${today}`,
    "",
    ...entries,
    "",
    ...lines.slice(end),
  ];
  writeFileSync(path, out.join("\n"));
  git(cwd, ["add", "CHANGELOG.md"]);
  const c = git(cwd, ["commit", "-q", "-m", message, "--", "CHANGELOG.md"]);
  if (c.status !== 0) return { ok: false, message: `release: commit failed: ${c.err}` };
  return { ok: true, message: `release: ${message}` };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const result = release();
  if (result.ok) console.log(result.message);
  else console.error(result.message);
  process.exit(result.ok ? 0 : 1);
}
