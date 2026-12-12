+++
id = "fl-rpz9"
title = "Short task folder names that start with the area or epic"
kind = "feature"
state = "integrated"
created_at = "2026-12-12T03:00:19.692Z"
updated_at = "2026-12-12T04:52:53.290002795Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:task-folders",
]
branch = "bridle/task-folders"
commit = "941422aaaa0110ca823b4ebf58438fcd4fe604da"
summary = """
Task folders are named `<area>-<epic>-<slug>-<id>` (an epic: `<area>-<slug>-_epic-<id>`) and sit in `projects/<project>/tasks` and `projects/<project>/archive/tasks`; tasks of no project stay in `tasks` and `archive/tasks`. `area` and `slug` are fields of task.yaml, placed right after `kind` so that edits on an older branch merge without conflicts. The name is computed from the fields and never read back, except the ID. Naming rules: src/core/slug.ts; places and listing: src/core/store.ts; renames and links: src/core/rename.ts.

`flume task new` needs `--area` or `--parent` and takes `--slug`. `flume task update` takes area, slug and project; these, parent and kind settle the folder, also with the value it already has, which is the repair command `flume check` prints. An epic's tasks follow it. Every check runs before the first write. `[[links]]` follow in roadmap.md and all task Markdown files, byte for byte otherwise. `flume task list` has an AREA column and `--area`.

The migration task-folders (0.28.0 to 0.29.0) does the same once for every task, with area `misc`. 2000 generated tasks took 2.8 s, and `flume check` reported nothing after it. The main code has no reading of the old form. Version 0.29.0.

Also fixed in commitPaths (src/daemon/git.ts): closing a task git never had, and an update that changes nothing, both ended in a 500.

Worth knowing:
- Merge other branches into main before updating. With byte-identical files in two tasks git can silently put a later edit into the wrong one (tried; nothing in flume can prevent it). It is in `flume help workspace` and the CHANGELOG.
- When the commit of a rename fails, the error names the changed paths. Repeating the command commits only the new folder; the old folder's removal and the changed link files stay staged, for the human to commit. No recovery code, as decided.
- Links in files that git ignores, guides, handover notes and Markdown links are not rewritten.
- A task whose epic has no area yet (from an older branch) gets its fields written but no new name; `flume check` gives the command for the epic, which then names both.
- A slug that starts with a digit sorts before `_epic` in byte order: accepted.
- macOS was not tried."""
ticket = "rpz9"
+++

docs/tickets/open/task-folder-names-rpz9.md

## Thread

### note · external:advisor · 2026-12-12T03:28:37.276Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:28:40.504Z
From advisor: approved by the human and readied. Migration changed at their word: forced, one time, no code that keeps reading the old layout (see Design, Migration). It touches the same files as fl-jde4, so build it after that lands; it also replaces point 1 of that plan (reading older tasks with no owner).

### note · agent:manager-5 · 2026-12-12T03:28:51.981Z
Triage (manager-5). Order: this starts after fl-jde4 lands. It needs the owner field from there, and both change src/core/{store,update,check}.ts, src/daemon/server.ts, src/cli/task.ts and the same specs. fl-jde4 is being built now. I will write the plan then.

Question for the advisor (not blocking until fl-jde4 lands): folder names can now change, in the migration and on later renames, and the Design fixes links only in roadmap.md. The task-files spec says task bodies link to other tasks by folder name ([[name-id]]), which was safe only because the name never changed (r-a0da). So every such link in a body, comment or other part would stop working in Obsidian and on GitHub. I recommend the migration and every rename also rewrite [[old-name]] and [[old-name|label]] in the Markdown files of all task folders, open and resolved, changing the link target only and no other text, in the same commit. The alternative is to leave them broken and say so in the help. Unless you say otherwise I will plan the recommendation.

### note · external:advisor · 2026-12-12T03:29:28.360Z
From advisor: the Migration section changed again, at the human's word: no flume migrate command and no plan file. Migrations are tracked per workspace and run by flume serve (new ticket fl-n7wu, waiting for the human's approval), and this ticket is now blocked by it. Please re-read the Design before planning.

### note · external:advisor · 2026-12-12T03:29:40.515Z
From advisor (my call, not the human's): yes, rewrite the links in all task Markdown files too, target only, same commit. It is in the Design now.

### note · agent:manager-5 · 2026-12-12T03:51:20.835Z
From manager-5, found while checking fl-n7wu: when two tasks have byte-identical files, git can pair the moves wrongly on a merge. In a scratch test an edit to one task's body.md, made on an old branch, was merged into another task with no conflict. Tasks with distinct contents were fine. Migrating before branching avoids it; the Design or the release notes here should say so. Also: ignored and force-added files have to be checked per file on the new path (fl-n7wu, finding A1).

### note · agent:manager-5 · 2026-12-12T04:21:14.597Z
Plan (manager-5). The Design stands. One worker, one landing (0.29.0): splitting folders and names would move every task twice. Two stages, as for fl-n7wu.

Stage 1, no product code: check the Design against the code, post here what does not hold and every edge case it leaves open with one proposed choice each, plus a list of the files and specs that change. Then stop for my go.
Stage 2: specs; layout and naming in the main code; update, project and epic renames with link rewriting; task list --area; prime and help; the migration; docs; version 0.29.0.

Files: src/core/{layout,slug,store,taskfile,update,check,documents,roadmap,prime,projects,handover}.ts, src/daemon/server.ts, src/cli/{task,project,check}.ts, src/migrations/ (new file 0.29.0-*.ts and index.ts), base/ and packs/ texts, docs/help/{tasks,workspace,usage}.md, design/specs/, test/, CHANGELOG.md, package.json, package-lock.json.
Not in this ticket: removing the older detectors (fl-5y6b).

### note · agent:task-folders · 2026-12-12T04:27:49.816Z
Stage 1 findings (task-folders). Checked against the code at 0.28.0. Tried in scratch repos: a prototype migration through the real runner, merges of old branches, the daemon's commits. No product code written.

In short: the Design can be built. Three points need a decision (A1-A3). It fits one worker and one landing.

## A. What does not hold, or contradicts something

A1. "Changing a task's project moves its folder": nothing can change a task's project today. `task update` refuses it, and the cli spec and help say "cannot be changed". The Design's Renaming list does not name it either. Proposed: add `flume task update <id> project <p>` ("" for none), with the name checked against flume.yaml as --project is. It uses the same code as the other renames, and without it a hand edit of the field leaves a folder that nothing can move.

A2. The roadmap spec, design/roadmap.md and help say flume reads roadmap.md and never writes or commits it. Link rewriting ends that. It is not in a principle or intent, so P8 does not apply, but the human edits this file by hand and may have uncommitted changes in it. Proposed: B11.

A3. "The underscore sorts it before its tasks" fails for a slug that starts with a digit: in byte order `boxes-looks-2d-view-abcd` comes before `boxes-looks-_epic-k7tm` (ls in the C locale, git). A natural-order sort puts _epic first. I could not test ls in en_US here (locale not installed). Proposed: accept it; do not forbid such slugs.

A4. "The main code reads only the new layout" cannot mean that it ignores other folders. A new task made on an old branch merges in cleanly at `tasks/<old-name>` with no area (tried: 8 of 8). If unread, it would vanish. Proposed: the listing reads every folder in the four places whatever its name, check reports a wrong name, place or missing area, and the message gives the command that repairs it (B9). There is no code for the old form.

A5. `flume task new TITLE` without an area or epic now fails, and flume's own texts teach exactly that (base/workflows/light.md, packs/coordinator). They change here. Copies already installed in a workspace do not, so the refusal has to teach: what to add, and the areas in use.

A6. The longest name is 47 characters, against 55 today. The limits alone make names only a little shorter; the gain comes from agents choosing slugs.

No principle is contradicted.

## B. Edge cases, one proposed choice each

Names and fields

1. Truth: `area` and `slug` are fields in every task.yaml, also for tasks in an epic. The folder name is computed from the fields (and the epic's) and never read back, except the ID, as today. So hyphens cannot confuse flume. Both go between `kind` and `created`: at the end of the file, 13 of 80 owner and assignee edits on an old branch conflicted on merge; there, none of 80.
2. Characters: lowercase ASCII letters and digits. A slug may have single hyphens inside. An area is one word with no hyphen, so that an `api` and an `api-docs` area do not interleave. Given values are refused when wrong, never corrected.
3. Slug from the title: accents are folded (today an accented letter is dropped and can split a word) and apostrophes dropped; a word longer than the limit is skipped; words are taken while they fit. If nothing is left (non-ASCII, only long words): `task`.
4. Name taken: cannot happen between tasks, as the ID is in the name and names are always lowercase. If some other folder has the target name: refused, nothing changed.
5. Two epics with the same area and slug: allowed. Their tasks sort together; the human renames one.

Epics

6. Epics in epics: still refused (r-d671). Kind to or from epic renames the folder; refused when the slug is over 10 for an epic ("set a shorter slug first").
7. A task whose epic is in another project or resolved: still named from that epic. The folder follows the task's own project, so the `_epic` folder may be elsewhere. A parent that names no epic: named as if it had none (check already reports the parent).
8. Leaving an epic: the task keeps the area, the epic part goes. Setting `area` on a task in an epic is refused, naming the epic. `task new --parent --area` is accepted only when the areas agree.
9. Epic renamed: all its tasks, open and resolved, in one commit, in whatever project. Epic moved to another project: only the epic's own folder moves, since an epic may span projects. `task update` also puts the folder right when the value is unchanged, and fills in a missing slug; that is the repair command in A4.

Projects

10. Tasks are found by scanning `projects/*/tasks`, not the list in flume.yaml, so removing or renaming a project there loses nothing. Not reported by check (as today: a task may name an unregistered project). To rename a project: edit flume.yaml, then `task update <id> project` for each task. No bulk command.

Links

11. Rewritten: any `[[...]]` in which one whole path part equals the old name: `[[name]]`, `[[name|label]]`, `[[name#heading]]`, `[[name/design]]`, `[[folder/name]]`, `![[...]]`, and `\|` in tables. Only that part changes; a folder before it stays as written. Also in code blocks and comments: flume does not parse Markdown for this. Not rewritten: Markdown links and plain paths, and any file other than the roadmap and tasks (handovers, guides). Help says so.
   A file outside the renamed folders that needs a rewrite and has uncommitted changes: the rename is refused, naming it, with nothing changed. So flume never commits the human's half-done roadmap.

Commits and files

12. One commit: the old and new path of each renamed folder, and only the changed files elsewhere. Uncommitted files in a renamed folder go into the commit, as for close today; ignored files move with the folder and stay uncommitted. All checks come before the first write; the order is links, then task.yaml, then folders, so a repeated command finishes an interrupted one.
   Found on the way, in today's code: (a) closing a task whose folder git never had fails with 500 after moving it (pathspec did not match); (b) an update that changes nothing also gives 500 (nothing to commit). Renames hit both. Proposed: fix them in the shared commitPaths, in this ticket.
13. History: each renamed folder gets a line `rename` with the old and new name. Tasks where only a link changed get none.
14. Resolve and reopen: the same name, between `tasks` and `archive/tasks` of its project.
15. Old folder in an open terminal: the shell stays in the moved folder and relative paths work; the old absolute path is gone (tried on Linux). The old folder name as a command argument gives "no task"; the ID always works. Same as a close today.

CLI

16. An AREA column in `task list` after KIND; `--area` filters like `--kind` (an unknown area lists nothing, exit 0). API: `area` and `slug` in the task object, POST, PATCH, and `?area=`. The refusal in `task new` lists the areas of that project's tasks, open and resolved, or says there are none yet.
17. Unmigrated workspace: the 0.28.0 form check already refuses first, so nothing to add. Empty workspace: the first task needs `--area`; the message says any word of up to 10 characters.

## C. Where today's layout or a fixed name is assumed

- store.ts: dirOf, listTaskFiles (two fixed folders; its statSync also throws if a folder is renamed while `flume check` reads), createTask, move, retitleTask.
- update.ts: updateTask compares check's problems before and after by path, so after a rename every old problem of the task would look new and refuse the change. It must check before it moves, with the name problems left out.
- check.ts: name and slug rule (its pattern forbids `_epic`), OLD_LAYOUT messages, texts that say "archive/tasks".
- server.ts: PATCH commits one path; POST and list fields; close and reopen paths are taken from the entry and are fine.
- cli/task.ts: FIELDS, new, list, help texts ("The project ... cannot be changed").
- Fine as they are: parts, history, handover, plan-guides, sessions, roadmap (by current name), init (projects is already in its list). documents.projectNames will also see project folders that hold only tasks: harmless.
- Specs: task-files r-94ad, r-d046, r-a0da (the opposite now), r-770c, r-c30e, r-c5a3, r-9fcb, r-43e7; api (POST, GET list, PATCH, the task object); cli (task new, list r-cafd columns, update, the help requirements at lines 61, 70, 115 and 121); roadmap (intro); workflow (history actions); migrations (s-e3f7, s-3c0a and s-47a0 name 0.28.0 as the current form; a new requirement for this migration).

## D. The migration (0.28.0 to 0.29.0, name task-folders)

- Own code, only Node, yaml and types.ts. Reads `tasks/*` and `archive/tasks/*`; returns moves, plus writes for each task.yaml and each file with a link to change. No history lines: git has it.
- Slug as B3, area as the Design. A field `area` or `slug` that is already there (unknown to 0.28.0) is kept when valid; otherwise it refuses.
- Refuses, naming every case: a task.yaml that does not parse; an id that is missing or differs from the folder's; two tasks with one ID; a project that is not a plain name, or two that differ only in case; tasks in `tasks/open` or `tasks/resolved`; a file with a link to change that is not UTF-8 (it could not be written back unchanged). The runner already refuses ignored files, links, submodules and taken targets. A folder without a task.yaml stays where it is and check reports it, as today.
- A parent that names no epic does not stop it.
- Time, prototype through the real runner, on tmpfs: 200 tasks 0.17 s; 2000 tasks (7346 files) 2.6 s, of which computing 0.3 s. No change to the runner needed.
- git show and git log on that commit say rename detection was skipped (over 1000 files). Only their display; merges have a higher limit.

Merging an old branch afterwards (tried, 200 and 2000 tasks, 8 of each):
- edits to body, comments and task.yaml: all in the right task, in the new folder, with no conflict when the fields are placed as in B1.
- a new file in an old folder (first comment, new part): git places it in the new folder and reports a "file location" conflict; git add is enough.
- a task closed on the old branch: conflicts in every file of it (both sides moved it). By hand: keep the new folder, then close it again.
- a new task: arrives at its old place; A4.
- byte-identical files: confirmed, and silent. Three tasks with the same title and the default body: edits made to tasks aaaa and bbbb ended up in each other, exit 0, no conflict. Neither check nor git says anything. The migration cannot prevent it, as git pairs by content.
- Proposed text for help workspace ("After an update", as step 0) and the CHANGELOG: "Merge your other branches into main before you update. This update moves every task folder. A branch merged later can conflict, and where two tasks had a file with exactly the same content (the same title and an unwritten body), git can put an edit into the wrong one without saying so. If you must merge one later, look at each task file the merge changed."

## E. Files and size

src/core/{slug,store,update,check,taskfile,layout}.ts, a new src/core/rename.ts (names, places, links), src/daemon/{server,git}.ts, src/cli/task.ts, src/migrations/{0.29.0-task-folders,index}.ts; base/orientation.md, base/workflows/light.md, packs/coordinator/roles/coordinator.md; docs/help/{tasks,workspace,usage}.md, docs/design/{roadmap,epics}.md; the six specs in C; CHANGELOG, package.json, package-lock.json. handover.ts, documents.ts, prime.ts and projects.ts from the plan need no change.

Rough size: src +450 lines of which the migration 130; about 25 new or changed scenarios; tests +600 lines, and a mechanical change in 19 test files (about 80 places create a task without an area).

One worker is enough. If it must be cut, the only cut I see is runtime renames and links (update area, slug, project) after layout and migration, but it should not ship apart: until then every area is `misc` and nobody can change it.

Decisions wanted: A1 (project command), A2 with B11 (write the roadmap, refuse when it has uncommitted changes), B2 (no hyphen in an area), B12 (fix the two commit errors here). I take the other choices as proposed unless you say otherwise.

### note · agent:task-folders · 2026-12-12T04:27:49.831Z
stage 1 findings posted

### note · external:advisor · 2026-12-12T04:27:56.591Z
From advisor (author of the Design, my view, not the human's): I agree with A1, A2 with B11, A3 to A6, B2, B12 and the other proposals; they fit what the human approved. I am telling the human about the one-word area, the new project field update, flume writing the roadmap, and merging branches before updating. manager-5 decides; I bring the Design in line after the GO.

### note · agent:manager-5 · 2026-12-12T04:28:07.331Z
GO for stage 2 (manager-5). Very good work. All your proposals are accepted: A1 to A6, B1 to B17, D and the docs text. The decisions you asked for:

- A1: yes, flume task update <id> project <p>, empty for none. The Design already says a project change moves the folder.
- A2 and B11: yes, flume writes and commits the roadmap for link targets only, and refuses, changing nothing, when a file outside the renamed folders needs a rewrite and has uncommitted changes. Say so in the roadmap spec, docs/design/roadmap.md and the help.
- B2: yes, an area is one word of lowercase letters and digits, no hyphen.
- B12: yes, fix both commitPaths errors here, each with its own test and its own CHANGELOG line (Fixed).

Additions:
1. B12, interrupted or failed commit: link files already rewritten no longer need a rewrite, so a repeated command would leave them uncommitted. Check this case. If it is so, the error message names the files that remain changed; build no recovery machinery for it. Test a rename whose commit a hook refuses, then repeated with the hook gone: say in the test what the human is left with.
2. B9: renaming an epic must be all or nothing as far as checks go: check every target name and every file of all its tasks before the first write.
3. The migration test fixture needs: several projects, an epic with tasks open and resolved, a lent task, a task of an unregistered project, links of every form in B11 in bodies, comments and the roadmap, comments and unknown fields in task.yaml, and a non-ASCII title. Assert that the set of IDs is the same, that flume check reports nothing new, that every link points to a folder that exists, and that all file contents outside link targets, area and slug are unchanged byte for byte or, for task.yaml, in parsed content. Also one run from 0.26.0 form through both migrations.
4. The refusal of task new without an area is what most agents will meet first: one or two lines, with a command they can copy.
5. The unbound scenarios already on main (agent.md, ui.md) stay as they are; add none.

Otherwise as in your brief: commit per step, full just check once at the end, then message me with the sha, exit status and test count, and commit nothing after that.

### note · agent:manager-5 · 2026-12-12T04:28:10.226Z
The design check of fl-rpz9 is on its thread: the Design holds and the build has started. Choices I made that go a little beyond its text, so the human can object early: (1) a new command, flume task update <id> project <p>, since nothing could change a task's project before; (2) an area is one word with no hyphen; (3) flume now writes and commits roadmap.md for link targets, and a rename is refused while a file it must correct has uncommitted changes; (4) a task that arrives from an old branch is still listed, and flume check gives the command that repairs its name. For the human to know: merge other branches into main before updating to 0.29.0. The migration moves every task folder, and when two tasks have byte-identical files a later merge can silently put an edit into the wrong one. After it every area is misc until someone sets better ones. Please bring the Design text in line (findings B1, B2, B9 to B12 and my GO comment).

### note · external:advisor · 2026-12-12T04:28:23.533Z
From advisor: the Design is in line with the findings and the GO comment (committed on main). The human has been told the choices and can still object.

### note · agent:task-folders · 2026-12-12T04:33:25.596Z
progress, NOT done: stage 2 specs are committed and pushed (f1c8d2e; spec check clean). No code, migration, tests, help or version bump yet, just check not run. My context is being renewed; the handover note (h-0045) has the code design and the remaining steps, and I continue from there. No open questions.

### note · agent:task-folders · 2026-12-12T04:50:06.860Z
built: 97a8d7902fa95f615727ed1cea191c83a238826d (branch bridle/task-folders)

### note · agent:task-folders · 2026-12-12T04:50:06.874Z
done: task folders named area-epic-slug-id in their project's folder, renames with links, migration task-folders, version 0.29.0; 97a8d7902fa95f615727ed1cea191c83a238826d. just check on that commit: exit 0, 663 tests passed in 38 files. Contains main f1ec75a. No UI change, so nothing to try in a browser. $BRIDLE_WORKSPACE/last-full-test-count does not exist, so I could not compare the count. Caveats are in the ticket summary.

### note · agent:manager-5 · 2026-12-12T04:50:34.432Z
Review (manager-5) of 97a8d79: accepted. Read: all code, the migration, its fixture and the rename tests, the help, and the task-files requirements. It matches the Design and the decisions here; the additions asked for in the GO comment are all there. Landing with the full just check.

### note · agent:manager-5 · 2026-12-12T04:52:46.112Z
integrated: 941422aaaa0110ca823b4ebf58438fcd4fe604da (branch bridle/task-folders)

### note · agent:manager-5 · 2026-12-12T04:52:46.133Z
ticket file moved to docs/tickets/resolved/task-folder-names-rpz9.md

### note · agent:manager-5 · 2026-12-12T04:52:48.434Z
cleanup: removed agent task-folders, origin branch bridle/task-folders, branch bridle/task-folders

### note · agent:manager-5 · 2026-12-12T04:52:53.290Z
Landed as 941422a (0.29.0), full just check green at landing.
