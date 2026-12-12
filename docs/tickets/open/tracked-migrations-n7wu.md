---
id: fl-n7wu
title: Tracked migrations, run once per workspace
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-jde4]
related: [fl-rpz9, fl-5y6b]
---

## The ask

Flume keeps migrations apart from its main code, and each tasks repo records which ones it has had. A change of format or layout ships as one migration; the main code only knows the current form, from the same release on.

## Design

### A migration

Each has a **name** and a **version range**, and turns a tasks repo in the form of `from` into the form of `to`:

    name: project-task-folders
    from: 0.28.0      the form it reads
    to:   0.29.0      the release that brings the new form

- It applies to a workspace whose format version is at least `from` and lower than `to`. Versions compare as numbers, part by part.
- Ranges touch: each `from` is the `to` of the migration before it, so there is exactly one next migration for any supported workspace, and no gap or overlap. `just check` verifies this, and that no `to` is newer than `package.json`.
- `to` is the version of the release the migration ships in, and is final when the change lands. If the version changes on the way to landing, `to` changes with it. A flume that has not landed is never served on a real workspace.
- A release that changes no format has no migration, and its workspaces keep the format version they have.
- One file each, `src/migrations/<to>-<name>.ts`. It reads the old form with its own code and imports nothing from flume's main code, which may change under it; a test enforces that. Once released it is not edited, except to fix a bug in it.
- It asks for no input, so it always runs unattended.
- It covers the flume root and `flume.yaml`. The workspace's `.flume` folder and the agent registry in the home folder are not covered.

### The record

`migrations.yaml` in the flume root, committed, append-only. The last entry's `to` is the workspace's **format version**; nothing else states it.

    - {name: start, to: 0.26.0, at: 2026-12-12T03:30:00Z, flume: 0.28.0}
    - {name: task-owner, from: 0.26.0, to: 0.28.0, at: ..., flume: 0.28.0}

- No file means 0.26.0, the last format before tracking. The first migration then writes the `start` entry too.
- `flume init` writes a `start` entry with the newest format only for a new tasks repo: no `flume.yaml`, and a flume root that is missing or empty. For an existing one (also through `flume clone`) it writes no record and changes nothing in an old form; `flume serve` migrates it.
- Every recorded migration that this flume still has must match it by name and `to`. A known name with another `to`, or a name this flume should know and does not, is refused, never run again.

### Running

`flume serve` runs the missing migrations in order before it listens, after its check that no other daemon serves the workspace. It prints each one's name and range. For each:

1. **Refuse, changing nothing**, with the files named, when:
   - the flume root or `flume.yaml` has uncommitted changes, or the repo is in the middle of a merge, rebase, cherry-pick or revert;
   - a folder to be moved, or a file to be changed, holds ignored files (git could not restore them), or a target path is ignored. A `.DS_Store` is the exception: it is deleted.
2. **Compute**: the migration reads the files and returns a list of changes. An error here changes nothing.
3. **Check the list**: folder moves come first, then writes and deletes, which use the paths after the moves. A move's target must not exist. A write may replace a file. At most one write or delete per path. Nothing outside the flume root and `flume.yaml`.
4. **Apply**: the entry in `migrations.yaml` is written first, then the changes, then one commit of exactly those paths.

If applying or committing fails, `flume serve` stops, says so, and prints the git commands that restore the files, including removing the new ones. The human runs them; flume never does. After a crash the next start finds `migrations.yaml` uncommitted: it says a migration was interrupted, not to commit, and prints the same commands.

### Everything else refuses

One shared function compares the workspace's format version with the newest this flume knows. It is used by `flume serve`, by every command that reads or writes the flume root without the daemon, and by the daemon on every request that does (a branch switch can change the files under it). Exempt: `flume serve stop`, `flume status`, `flume doctor` and the help.

- **Older, with migrations for it**: restart `flume serve`, which migrates.
- **Older than the oldest `from`**: names the version and commit of the last flume that can migrate it.
- **Newer**: update flume.

Old migrations can be deleted, oldest first, but the newest always stays. Deleting some updates the one constant holding that version and commit.

### Branches

When the tasks repo is the project's own repo, the migration is a commit on the branch that is checked out. Migrate on the main branch and merge it into the others before flume is used on them. `flume check` reports task files that are not in the current form, so old ones brought in by a merge are seen. The release notes and `flume help workspace` say this.

### Undo

`git revert`, newest migration first, with `flume serve` stopped, and only while it is the latest commit on the flume root. The record goes back with it. Then run the older flume: the newer one migrates again.

### First migration: task-owner

This ticket ships one small real migration, to prove the runner before fl-rpz9 moves folders. It writes `owner` into every task, open and resolved, that has an assignee, no owner and no `asked_for` (fl-jde4: a lent task with no owner stays that way). The main code that reads such a task as owned by its assignee is removed.

It also fails, changing nothing, if it finds a layout older than 0.26.0 (tasks in `tasks/open` or `tasks/resolved`), and names the folders. fl-5y6b can then remove that detection from the main code.

### Tests

- For every migration, a fixture of a tasks repo in its `from` form, with lent tasks, resolved tasks and links. Each is migrated to the newest form, after which `flume check` reports nothing and the set of task IDs is the same.
- A failure in each step of Running, a kill between applying and committing, a second run that does nothing, the three refusals, init on an existing repo, and a branch switch under a running daemon.

### Rule

`.bridle/rules/migrate-at-once.md`: a change of format or layout ships with a migration, and the main code stops reading the old form in the same change. `docs/release.md` points to it and says how to add one.

### Accepted

- No lock against two `flume serve` starting at the same moment on one tasks repo. The second fails on step 1 or 3, or at the commit, and git has everything.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "I'd like to force migrations asap and drop the code asap for older features and layouts". The advisor proposed a temporary `flume migrate` command, removed once every workspace had run it. The human (verbatim): "I'd rather see the repo tracking and running migrations so we can delete the mainline code asap".

Bridle does this already: `.bridle/migrations.toml` lists the applied migrations, with a log beside it.

On the advisor's first draft (a list of applied migrations, no versions), the human, 2026-12-11 (verbatim): "Migrations must be named and defined for version ranges
Build migrations first as a ticket and be sure the design is sound".

An independent design review (a subagent of the advisor, 2026-12-11) read the code and found the core sound, with ten gaps. Taken: init on an existing repo, ignored files, a changed `to`, a crash while applying, moves before writes, lent tasks with no owner, layouts older than 0.26.0, branches, deleting old migrations, one shared check. Not taken: a lock file (YAGNI, see Accepted). It did not run the scenarios.
