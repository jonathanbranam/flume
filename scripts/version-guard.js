// Fails `just check` on main when src/, base/, workflows/ or bin/ changed since the last commit that
// changed the version in package.json. Other branches are skipped: a worker bumps the version on its
// branch as part of landing, so a mid-work check must not fail for not having bumped yet.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const WATCHED = ["src", "base", "workflows", "bin"];

function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  return { status: r.status, out: (r.stdout ?? "").trim() };
}

export function checkVersionGuard(cwd = process.cwd()) {
  const branch = git(cwd, ["rev-parse", "--abbrev-ref", "HEAD"]).out;
  if (branch !== "main") {
    return { ok: true, message: `version guard: branch ${branch}, not main; skipped` };
  }
  const bump = git(cwd, ["log", "-1", "--format=%H", "-G", '"version"', "--", "package.json"]).out;
  if (!bump) {
    return { ok: false, message: "version guard: no commit changed the version in package.json" };
  }
  const changed = git(cwd, ["diff", "--name-only", bump, "HEAD", "--", ...WATCHED]).out;
  if (!changed) {
    return {
      ok: true,
      message:
        "version guard: no change to src/, base/, workflows/ or bin/ since the last version bump",
    };
  }
  return {
    ok: false,
    message: [
      `version guard: src/, base/, workflows/ or bin/ changed since the last version bump (${bump.slice(0, 7)}).`,
      "Bump the version in package.json and package-lock.json (semver: see docs/release.md) and move CHANGELOG.md's Unreleased",
      "entries under a new version heading, in the same commit (see docs/release.md).",
      "Changed files:",
      ...changed.split("\n").map((f) => `  ${f}`),
    ].join("\n"),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const result = checkVersionGuard();
  console.log(result.message);
  process.exit(result.ok ? 0 : 1);
}
