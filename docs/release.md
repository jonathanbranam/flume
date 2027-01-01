# Releases and updating

`bin/flume.js` runs the TypeScript in `src/` directly (Node type stripping, Node 22.18 or newer). The
one build step is the web UI's. A git checkout of `main`, `npm ci --omit=dev` and `npm run build` are the
whole install.
Updates reach the work machine by `git clone` / `git pull` from the public GitHub repo only.

## Every landing bumps the version (semver, fl-67cy)

Each change that lands on `main` carries a version bump, in the same commit as the change. The agent
at the land step picks the bump and makes it on the branch, next to the CHANGELOG line, after merging
`origin/main`, because landing squashes the branch into one commit on `main`. The human sees the version
in `CHANGELOG.md` and in the comment that closes the task. Flume uses semver:

- **PATCH**: a fix, with no change to commands, options or behaviour a user relies on.
- **MINOR**: new commands, options or behaviour that are backward compatible.
- **MAJOR**: an incompatible change to the CLI, config, file formats or the API.

Before 1.0.0 flume is `0.x`, and an incompatible change bumps MINOR (`0.1.0` to `0.2.0`), not MAJOR.
Going to `1.0.0` is the human's call.

1. Bump `version` in `package.json` by the chosen bump (e.g. `0.0.10` to `0.0.11` for a fix), and run
   `npm install --package-lock-only` so `package-lock.json` agrees.
2. Its `CHANGELOG.md` line goes under `## Unreleased`, under a heading for its kind: `### Added`,
   `### Changed`, `### Fixed` or `### Internal`. Every landing has at least one line under such a
   heading. Each is one short user-facing line ending with the ticket, e.g.:

   ```
   ## Unreleased

   ### Fixed

   - Fixed: flume help bug prints the template with front matter (fl-ubb3)
   ```

   Each bullet starts with its kind's prefix matching its heading (`Fixed: `, `Internal: `, and so on).
   Keep it: `just release` (`scripts/release.js`) drops the `### ` lines and copies the bullets verbatim,
   so the prefix is the only thing that keeps each change's kind in the released section.

   Specs, tests and internal detail stay out; they live on the ticket and in the commit. At most two
   lines per change. Release flattens the headings: `just release` drops the `### ` lines and moves
   the bullets into the dated `## <version> - <date>` section, so released sections have no
   subheadings.

`just check` runs `scripts/version-guard.js`. On `main` it fails when `src/`, `base/`, `workflows/`,
`bin/` or `ui/` changed since the last commit that changed the version in `package.json`. Other branches are
skipped, so a worker's mid-work check does not fail for not having bumped yet; the bump is checked when
the change reaches `main`. The guard only checks that the version changed; it does not check which bump
was chosen (the agent at the land step judges that, and the human sees it, above).

## A change of format or layout ships with a migration

Rule `migrate-at-once`. Flume's main code knows only the current form of its files; `flume serve` brings
older ones to it (`design/specs/migrations.md`). To change the form:

1. Add `src/migrations/<to>-<name>.ts`, exporting a `Migration` (`src/migrations/types.ts`). `to` is the
   version this change ships in, `from` is the `to` of the migration before it. If the version changes
   before landing, change `to` and the file name with it.
2. It reads the old form with its own code and returns the folders to move and the files to write and
   delete. It imports only Node, `yaml` and `types.ts`, asks for nothing, and never changes `dir` in
   `flume.yaml`. When a file cannot be migrated it throws, naming every such file.
3. Add it to the end of the list in `src/migrations/index.ts`.
4. Remove the code that reads the old form, in the same change, and have `flume check` report a task
   file that is still in it (a merge of an older branch can bring one in).
5. Test it in `test/migrations.test.ts` on a tasks repo in its `from` form, with lent tasks, resolved
   tasks and links: after it, `flume check` reports nothing and the task IDs are the same.
6. The CHANGELOG line says that the files are migrated, and to stop every `flume serve` on the tasks
   repo and commit open changes first.

Once released, a migration is not edited, except to fix a bug in it. `just check` verifies that the
ranges touch, that no `to` is newer than `package.json`, and what the files import.

Old migrations can be deleted, oldest first, but never the newest. Then set `lastWithOlder` in
`src/migrations/index.ts` to the version and commit of the last release that had them: flume names it to
whoever comes with older files.

## Landing and releasing

The agent at a task's land step puts the change on `main`, once it has followed the process: the human
approved its proposal, and its intent and architecture text where those changed; its review found nothing
that must change; and the full check passes. The human is not asked about the landing itself.
Nobody else writes to `main`. Each landing is two commits, pushed together and never with force:

1. **The change**: the whole branch as one commit, with its version and its changelog lines.
2. **`Release <version>`**: made by `just release`, right after the full check has passed.

`just check` runs on the first commit before anything is pushed, on a local branch named `main`:
on any other branch, or on a detached checkout, the version guard is skipped. If the check fails,
nothing is pushed. The land step's instructions have the commands.

`CHANGELOG.md` has a `## <version> - <YYYY-MM-DD>` section per version, newest first, and
`## Unreleased` is empty on `main` between landings. `just release` (`scripts/release.js`) sees to
that. It touches only `CHANGELOG.md` and refuses (exit 1) when the worktree has other uncommitted
changes:

- The version in `package.json` has no section yet: `## Unreleased` becomes
  `## <version> - <today>`, a fresh empty `## Unreleased` goes above it, and it commits
  `Release <version>`.
- The version already has a section: it does nothing and exits 0. The Unreleased lines stay until the
  next bump's release.
- `## Unreleased` is empty: it does nothing and exits 0.

So exit 0 does not mean that a release was made. When another landing has taken the same version,
there is no release commit: see that both commits are there before pushing, and if not, choose the
version again.

No tags are cut for now.

## Installing and updating at work

- First install: `git clone <public flume repo>`, and stay on `main`.
- Update: `git pull` on `main`.
- After each clone or update, run `npm ci --omit=dev` (from the Artifactory mirror, outside the
  sandbox) to install the runtime dependencies, then `npm run build` for the web UI.
- First run in a workspace: `flume init [--root <task-repo>] [--dir <name>]`, then `flume serve`. An update needs no refresh step: flume's built-in text ships inside flume, and `flume serve` migrates the task repo's files when their form changed (`flume help workspace`).
- Run: `node bin/flume.js` (or `npm run flume`). `flume --version` prints `<version> (<commit>)`.

## Using `flume agent`

After the install above, no daemon is needed. Put a `flume` shim on PATH, e.g. `alias flume='node <checkout>/bin/flume.js'`
(or `ln -s <checkout>/bin/flume.js ~/bin/flume`), with `claude` and (optionally) `tmux` on PATH.
Then `flume agent --name <name> [--project <p>] [<prompt>]` starts Claude as that agent; `flume agent list` shows them.
Agents are expected to be launched from the workspace folder: best practice, not a requirement (launched there, Claude sees the whole workspace).
Spec: `design/specs/agent.md`.

## Bug reports

`flume help bug` prints a template that starts with front matter: `found_in` holds the release that
produced the bug, and `flume --version` gives the commit too. Fill it in and email it; the project
that files the issue keeps the file and updates its front matter as flume answers. Its `status`
goes drafted, submitted, accepted, fixed, verified (or dropped); the note `flume help bug` prints says
what sets each, and how to close a resolved report (commit the final status, then `git rm` the file in
a separate commit). See `design/specs/releases.md`.
