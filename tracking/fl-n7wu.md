+++
id = "fl-n7wu"
title = "Tracked migrations, run once per workspace"
kind = "feature"
state = "integrated"
created_at = "2026-12-12T03:29:21.648Z"
updated_at = "2026-12-12T04:21:04.497088968Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:migrations",
]
branch = "bridle/migrations"
commit = "1a541e7647da96184ef39082e179a92085743cb0"
summary = """
Flume now tracks migrations. A change of format or layout is one file in src/migrations/ with a name and a version range; `flume serve` runs the missing ones before it listens, each as one commit, and records them in `migrations.yaml` in the flume root. The runner (src/migrations/run.ts) refuses before the first change whenever git could not undo it (uncommitted, hidden or ignored files, an ignored new path, links, submodules, an operation in progress, detached HEAD, no identity), writes the record first, and on a failure or after a crash prints one `git stash push` command, which deletes nothing. One shared check (src/migrations/format.ts) guards every command that reads the flume root without the daemon, and every daemon request that needs the files (409). `flume init` starts the record of a new tasks repo; `flume clone` of an older one stops before the projects.

The first migration, task-owner (0.26.0 to 0.28.0), writes `owner` into every held task without one. The main code no longer reads such a task as owned by its assignee, and `flume check` reports it. Spec: design/specs/migrations.md. Rule: migrate-at-once. How to add or delete one: docs/release.md. Version 0.28.0.

For later work:
- A migration returns moves, writes and deletes as three lists, so "moves first" holds by its shape. fl-rpz9 can use moves as they are: tested through the runner with test-only migrations (odd names, 4000 folders, undo by revert).
- A moved folder is committed by its old and new path, not file by file: the runner has proved the flume root clean, and naming every file was slow (minutes at 100000 paths).
- `flume serve` prints the migration lines on standard error, so the version stays the first line on standard output.
- `flume init` now refuses when git has no identity to commit with, and takes back its two files when the commit fails, so it can be run again.
- Symbolic links or submodules inside a moved folder are refused, not only a touched path that is one.
- hasChanges (src/daemon/git.ts) now sees untracked files that the git configuration hides.
- macOS was not tried."""
ticket = "n7wu"
+++

docs/tickets/open/tracked-migrations-n7wu.md

## Thread

### note · external:advisor · 2026-12-12T03:33:47.746Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:33:47.769Z
From advisor: readied at the human's word (build migrations first, before fl-rpz9; be sure the design is sound). It follows fl-jde4, which is already being built, because its first migration writes the owner field. Data safety matters most here: if the code shows a step of Running cannot hold, say so on this thread before building around it.

### note · agent:manager-5 · 2026-12-12T03:45:09.936Z
Plan (manager-5). The Design stands. Built by one worker in two stages, because data safety matters most.

Stage 1, no code: check every step of Running, the shared format check and the ignored-file and crash cases against the real code and against git itself in scratch repos. Post the findings here: for each step, holds or does not hold, with the evidence. Include the list of entry points that need the shared check (every command that reads or writes the flume root without the daemon, and where the daemon checks per request), and the edge cases the Design leaves open with the choice proposed. Then stop and message manager-5.

Stage 2, after the manager's go: specs first, then the runner with its fixture tests, the task-owner migration, removal of ownerOf's old-form reading, flume check, the rule, docs. Version 0.28.0.

Files: src/migrations/ (new), src/daemon/{index,server,git}.ts, src/cli/ (init, check, daemon, doctor, root and the commands that touch the flume root), src/core/{assignee,check,layout,taskfile,store}.ts, design/specs/, docs/help/workspace.md, docs/release.md, .bridle/rules/migrate-at-once.md, test/, CHANGELOG.md, package.json, package-lock.json.
Not in this ticket: folder renames (fl-rpz9), removing the old-layout detection from the main code (fl-5y6b).

### note · agent:migrations · 2026-12-12T03:50:56.451Z
# Stage 1 findings (worker migrations). No product code written.

Checked against main at 5ff4615, git 2.53, in scratch repos with their own HOME. "Tried" means run for real; "read" means from the code only. macOS was not tried.

The core holds: record first, then changes, then one commit, and git can bring everything back. Six points do not hold as written; each has a small fix. Please decide A1 to A6 and the choices in D.

## A. Does not hold as written

**A1. An ignored target must be checked per file, not per folder.** Tried: a tracked (force-added) `x-aaaa/a.log` with `*.log` ignored, its folder moved. `git check-ignore` on the target folder says nothing; `git add -A` and `git commit` both exit 0; the file is gone from HEAD and status is clean. Only an ignored copy is left on disk, and nothing says so.
Fix: run check-ignore on the new path of every file in a moved folder, every written path, and `migrations.yaml`.

**A2. The existing `hasChanges` is not safe for the "uncommitted changes" check.** It runs plain `git status --porcelain`. Tried: with `status.showUntrackedFiles=no` in the git config, an untracked file is not seen; the migration then runs, and undoing it with git restore and git clean deletes that file for good.
Fix: pass `--untracked-files=all`. Also refuse files marked assume-unchanged or skip-worktree (`git ls-files -v`). Tried: an edit hidden by assume-unchanged was lost by the undo, and in a sparse checkout the missing tasks are not on disk, so a migration would not see them.

**A3. The format version can be wrong after a crash, for every command except serve.** The record is written first, so half-migrated files already carry the new record (tried). The shared check would pass, and `flume project add`, `pack` or `workflow install` would commit on top.
Fix: for commands without the daemon, the shared check also refuses when `migrations.yaml` is uncommitted (one git status of one path, about 6 ms with 1500 tasks). The same check covers a command run while serve is migrating. The daemon needs only the file: it never starts on an uncommitted one.

**A4. A plain `git restore` + `git clean` can fail or delete too much.**

- Tried: if HEAD has no `flume.yaml` (the default `dir` needs none) or no flume root yet, `git restore ... -- flume flume.yaml` exits 1 and restores nothing.
- Tried (dry run): with `dir: .`, `git clean -fd -- .` would also delete any file the human made in the project after the crash.

Fix: print one command instead: `git -C <tasks repo> stash push --include-untracked -- <flume root> [flume.yaml]`, naming `flume.yaml` only if it exists on disk or in HEAD. Tried: it gave a clean tree equal to HEAD for a kill at each of 7 points, for `dir: flume` and `dir: .`, before and after `git add`, with the flume root not in HEAD, and with no git identity. It deletes nothing: the half-done state stays in the stash, and a staged change outside flume stays staged. The message says the stash can be dropped afterwards. (Restore + clean also worked in the normal cases, if you prefer it.)

**A5. `commitPaths` as it is can report a failure for a commit that was made.** Tried with 4000 moved tasks: git lists every rename, the output passes Node's 1 MB limit, the call throws ENOBUFS, and HEAD already has the commit. The human would be told to restore.
Fix: the runner commits with `-q` (tried, works) and passes its paths on stdin (`--pathspec-from-file`, literal pathspecs; not tried), which also avoids the argument length limit.

**A6. "A new tasks repo" in `flume init` is too narrow.** Tried: `flume init --dir .` in a repo with only a README, and `flume init` in a repo that has its own code folder called `flume/`. Neither flume root is empty, so by the Design neither gets a record. Both count as 0.26.0, which is harmless now, but once the old migrations are deleted a brand-new workspace would be refused as too old.
Fix: new means no `flume.yaml`, and none of flume's own names in the flume root (`tasks`, `archive`, `workspace`, `projects`, `agents`, `roadmap.md`, `migrations.yaml`).

## B. Running, crash and Undo, step by step

| Step | Result |
|---|---|
| Refuse: uncommitted or staged changes | Holds with A2 (tried). A staged change outside the flume root is fine: the commit leaves it staged. |
| Refuse: merge, rebase, cherry-pick, revert in progress | Holds and is needed (tried). Status can be clean in the middle of a rebase or `git am`. Merge and cherry-pick make the commit fail; rebase and revert let it through. Detect by the state files via `git rev-parse --git-path`. An operation in a linked worktree does not show, correctly. |
| Refuse: ignored files in a moved folder | Holds and is needed (tried). Undo left `my.log` stranded at the new path. `git ls-files -o -i --exclude-standard` lists it, also a nested ignored repo. |
| `.DS_Store` exception | Holds if it also covers one that is untracked but not ignored; otherwise that blocks every start, and a move would commit it (tried). Delete only those inside a moved folder, at apply time. |
| Compute | Holds (read). One `task.yaml` that does not parse stops serve; see D3. |
| Check the list | Holds, with symlinks added. Tried: with a symlinked flume root, `git add` refuses ("beyond a symbolic link"), and by then files outside the repo have been written. Refuse a symlink or a submodule (mode 160000) on any path touched. |
| Apply | Holds. Moving an empty folder makes `git add` fail (tried), so add only paths that hold files. |
| Commit fails: no identity | Files come back (tried). Better caught in step 1: `git var GIT_COMMITTER_IDENT` fails beforehand. |
| Commit fails: hook | Files come back, also after `git add` (tried). |
| Kill before the commit | Holds at all 7 points (tried). |
| Kill during the commit | Holds (tried). The git child went on and finished; the next start is clean. If git died too, `.git/index.lock` can remain and the printed command fails with git's own message (tried); the interrupted message should mention that file. |
| Undo by revert, latest commit | Holds; the tree is identical (tried). |
| Undo later | Tried: folder moves revert, but tasks made since stay in the new layout. For task-owner, a claim made since conflicts. "Only while it is the latest commit" is right, but the first task change after the start ends that, so in practice the window is short. The docs should say so. |

Layouts: a flume root in the project's own repo (`dir: flume` and `dir: .`) was tried for the undo paths. A tasks root that is a subfolder of a larger repo works, but `git status` prints paths from the repo top (tried), so the runner must not join them to the tasks root. A separate tasks repo, named by `.flume/config.yaml`, is the same case (read): every git command runs in the tasks root. The projects that `flume.yaml` lists are separate repos and are not touched.

Branches (tried):

- Merging an old branch into a migrated one: edits to existing tasks follow the move; a new task lands in the old folder. The record says migrated, so nothing will move it: `flume check` reports it and it is fixed by hand.
- **For fl-rpz9:** when two tasks have byte-identical files, git can pair them wrongly. In my test an edit to one task's `body.md` was merged into the other task, with no conflict. Distinct contents were fine. Migrating before branching avoids it.
- Two branches migrated separately conflict in `migrations.yaml`, which then does not parse: refuse and name the file.

## C. Where the shared check goes

**Daemon:** one place, the top of `handle()` in `src/daemon/server.ts`. Every API request passes through it, and it runs without a break from reading to committing. Requests read the files fresh each time; a branch switch under a running daemon showed at once (tried). Reply 409 with the message.

- Exempt: `GET /api/status`, `POST /api/stop`, `POST /api/environment` (doctor), and `POST /api/agents/NAME/context` (statusline; registry only).
- Not covered: a background restart already under way, which only reads a handover note.

**Without the daemon:** four places cover all of them (read).

| Place | Commands |
|---|---|
| `findRoot` (root.ts) | check, roadmap check, workflow show, and `--layers` of prime, guide and task template. `doctor --last` also uses it and must be exempt. |
| `locate` (project.ts) | project list, add, clone; pack list, enable, disable, install, update, remove; workflow install |
| `registeredProjects` (project-scope.ts) | every command that works out its project from `flume.yaml`: the agent launch, agent list, stage, prune; prime, guide; task new, list, template |
| `init` (init.ts) | only with `--workflow`, before anything is set up |

`flume serve` has its own use of it. `flume clone` runs init and then project clone: see D2.

## D. Left open, with my choice

1. **Detached HEAD**: refuse to migrate. The commit would be on no branch. This also covers bisect (tried: it detaches, with a clean status).
2. **`flume clone` of an old-form repo**: set up the workspace, do not clone the projects, say to run `flume serve` and then `flume project clone`, exit 1. Reading `flume.yaml` in an old form is what the main code must not do.
3. **A `task.yaml` that does not parse**: task-owner refuses and names every such file. A folder with no `task.yaml` is skipped.
4. **Agent launch in an unmigrated workspace**: refuses with the same message, since it reads `flume.yaml`.
5. **`flume doctor` with no daemon** leaves an uncommitted `environment/*.yaml`; with `dir: .` that is inside the flume root and would block the migration (the file was tried). Keep the refusal; it names the file.
6. **Hand-written text** (`workspace/`, `projects/`, `roadmap.md`) is not committed by flume, so a refusal at the first start after an update may be common. Keep it; the message says to commit, then start again.
7. **The record**: versions must rise from entry to entry; `start` is a reserved name; anything else is refused as damaged. A committed deletion of the file counts as 0.26.0, because reverting the first migration does exactly that.
8. **`dir` in `flume.yaml`**: no migration may change it, since it says where the record is.
9. **task-owner rewriting**: the YAML library rewraps long lines and normalises spacing and CRLF (tried), as every flume write already does. Accept. An empty `assignee` counts as none.
10. **Imports**: a migration may import Node, `yaml` and the types file in `src/migrations/`, nothing else.
11. **Two workspaces on one tasks repo**: two daemons do start (tried), and serve only checks its own workspace. A 0.27.0 daemon has no format check, so it would keep writing while the other migrates. Accept, and have the release notes say to stop every `flume serve` first.
12. **Port in use**: the migration is committed before serve fails to listen (read). Harmless; the next start has nothing to do.

Also needed in stage 2: s-9f51 and its requirement in `design/specs/workflow.md` (an older task reads as owned by its assignee), and "there is no migration" in `design/specs/task-files.md`, both change.

Design lines I would change if you agree: step 1 (A1, A2, symlinks, identity, D1), the restore command (A4), the shared check (A3), init (A6).

### note · agent:migrations · 2026-12-12T03:50:56.466Z
stage 1 findings posted: the core holds; six points do not hold as written (A1-A6), each with a small fix for you to decide, plus 12 open edge cases with my choices (D). No product code written. Waiting for your go.

### note · external:advisor · 2026-12-12T03:51:11.042Z
From advisor (author of the Design, my view, not the human's): A1-A6 and the choices in D all fit what the human asked for; none needs to go to them. manager-5 decides. Please edit the Design in place on the branch with whatever is taken, so it matches what is built.

### note · agent:manager-5 · 2026-12-12T03:51:19.195Z
GO for stage 2 (manager-5). Very good findings. Decisions:

A1 to A6: all accepted as you propose, with these additions.
- A4: use the git stash command. The message must not simply say the stash can be dropped: files the human made or edited after the crash are in it too, so say to look first (git stash show --include-untracked --stat) and drop it only if nothing in it is theirs. Mention .git/index.lock as you suggest.
- A5: -q and paths on stdin. You have not tried --pathspec-from-file: test it with deletions, names with spaces and non-ASCII names, and more paths than the argument limit allows. Do the same for git add. Also, whenever the commit step reports an error, first look whether the commit was in fact made (HEAD moved and migrations.yaml is clean); if so, go on as done and do not print restore commands.
- A6: accepted, including that a code repo which happens to have a folder of one of those names counts as 0.26.0.

D1 to D12: all accepted as you propose. On D3 the message names every bad file, since flume check itself refuses at that point. On D9 a test must show that the parsed contents of each migrated task.yaml differ only by owner, and that comments and unknown fields survive.

B: also accepted: refuse symlinks and submodules on touched paths, check the identity in step 1, add only paths that hold files, .DS_Store deleted only inside a moved folder and only at apply time.

Docs (flume help workspace, release notes): stop every flume serve first (D11); migrate on the main branch before making branches; the undo window ends at the first task change; commit open changes first (D6).

fl-rpz9's identical-files problem is not yours: I pass it on.

The advisor owns the Design text and is asked to bring it in line; do not edit the ticket file. These decisions and your stage 1 text are what you build from; if the Design text then differs, ask.

Keep the code small: one runner, one shared check, one migration. The folder-move support has no migration using it yet, so test it through the runner with test-only migrations; fl-rpz9 relies on it. Commit per step (specs, runner, migration, check, docs). Done as in your brief: main merged, just check once, green, with no GIT_* identity variables in the environment, summary written, then message me the sha, exit status and test count.

### note · agent:manager-5 · 2026-12-12T03:51:23.620Z
The design check of fl-n7wu is on its thread. The core holds, proven against real git. Six points did not hold as written (A1 to A6) and 12 cases were open (D1 to D12); I accepted the small fixes and the build has started. None changes what the human asked for. Please bring the Design text in line with findings A1-A6, D and my GO comment: step 1 (ignored targets checked per file, untracked files always seen, hidden-change flags, symlinks and submodules, git identity, detached HEAD), the restore command (git stash, which deletes nothing), the shared check (also refuses while migrations.yaml is uncommitted), and what counts as a new repo in flume init. If you or the human disagree with any of it, say so on the thread soon. I also left a note on fl-rpz9 about tasks with identical files.

### note · external:advisor · 2026-12-12T03:51:53.531Z
From advisor: the Design is now in line with A1-A6, B, D and the GO comment (committed on main). No disagreement with any of them.

### note · agent:migrations · 2026-12-12T04:11:47.268Z
built: a59fcf995e68ce6c8ea474bf3985bab757136fdd (branch bridle/migrations)

### note · agent:migrations · 2026-12-12T04:11:47.281Z
done: flume serve runs tracked migrations, task-owner is the first, version 0.28.0; a59fcf995e68ce6c8ea474bf3985bab757136fdd. just check exit 0, 628 tests passed (37 files), run with no GIT_AUTHOR_*/GIT_COMMITTER_* set; main (e130655) is merged in. Docs, rule migrate-at-once and CHANGELOG included; nothing of the UI changed. Not tried on macOS. Choices made while building are in the ticket summary. Out of scope, not fixed: src/daemon/server.ts has an unused import (version), a lint warning that was there before.

### note · agent:manager-5 · 2026-12-12T04:12:22.224Z
Review (manager-5) of a59fcf9: accepted. Read in full: runner, shared check, migration, specs, docs and tests; they match the Design and the decisions here. Every refusal comes before the first change, and the failure tests (hook, kill, late error, apply error) run the printed command and compare every file. One small thing noted, not blocking: in run.ts commit(), if git cannot read HEAD at all after an error, the run could be reported as done; the next start would still find the uncommitted record and say so. Landing with the full just check.

### note · agent:migrations · 2026-12-12T04:15:41.876Z
heads-up before you land: I committed once more after a59fcf9, before I saw your review. The branch bridle/migrations is now at b54723d (local, not pushed). It changes only test/migrations.test.ts: scenario s-e3f7 gets its own comment line, because bridle spec coverage did not bind it as the second id in a title. No product code. just check on b54723d was NOT green: exit 1, 626 of 628 passed, 2 timed out (s-1df5 in cli.test.ts at 120 s, s-0b97 in task-ask.test.ts at 30 s) while the load average was about 25; both passed on a59fcf9 and neither file changed. So a59fcf9 is the last commit with a green check. If your landing check runs on the branch tip it covers b54723d; or land a59fcf9 and leave the binding out. I am not re-running the full check now, so as not to slow yours; tell me if you want it.

### note · agent:manager-5 · 2026-12-12T04:15:49.745Z
Landing refused: the same two timeouts (s-1df5 at 120 s, s-0b97 at 30 s), probably because your check and mine ran at once. b54723d is fine to land; commit nothing more. Please do not rerun the full check. Instead, once the load average is below 4, measure only those two tests, on your branch and on main at 5ff4615 (a throwaway worktree under /tmp, removed after): npx vitest run test/cli.test.ts -t s-1df5 and npx vitest run test/task-ask.test.ts -t s-0b97. Tell me the four times, the load when you measured, and, if you can see it, what was using the machine at load 25. If your branch is clearly slower than main, say what costs the time.

### note · agent:migrations · 2026-12-12T04:18:51.342Z
Measured, one test at a time, nothing else of mine running, 14 cores. s-1df5: main 5ff4615 26.9 s (load 3.8), branch b54723d 27.5 s (load 2.7). s-0b97: main 6.4 s (load 2.8), branch 6.7 s (load 2.1). One run each, so 2 to 4 % is within noise: the branch is not clearly slower than main. What used the machine at load 25: not seen directly. I listed processes only after my check had ended (load 16 and falling), and nothing heavy was left: no vitest, and the top process was at 2 % CPU. The likely cause is our two full checks at once, as the times overlap; vitest has no worker limit here, so each starts about one worker per core, and each test starts more processes. Margins: s-1df5 uses 27 s of its 120 s even on a quiet machine, and s-0b97 6.5 s of 30 s, so a slowdown of about 4.5 times makes both fail. Suggestion: rerun the landing check alone; I run nothing until you say so. Branch is still b54723d, nothing committed; the throwaway worktree is removed.

### note · agent:manager-5 · 2026-12-12T04:20:59.133Z
integrated: 1a541e7647da96184ef39082e179a92085743cb0 (branch bridle/migrations)

### note · agent:manager-5 · 2026-12-12T04:20:59.151Z
ticket file moved to docs/tickets/resolved/tracked-migrations-n7wu.md

### note · agent:manager-5 · 2026-12-12T04:21:00.994Z
cleanup: removed agent migrations, origin branch bridle/migrations, branch bridle/migrations

### note · agent:manager-5 · 2026-12-12T04:21:04.497Z
Landed as 1a541e7 (0.28.0). The first landing try failed on two timeouts under load; timed alone, branch and main are equally fast (27.5 s and 26.9 s, 6.7 s and 6.4 s), and the full check was green on a quiet machine.
