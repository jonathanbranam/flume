+++
id = "fl-zc33"
title = "task list: a project column, --project and --all-projects, scoped to the current project by default"
kind = "feature"
state = "integrated"
created_at = "2026-12-07T22:25:33.029Z"
updated_at = "2026-12-08T14:48:06.686691295Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:task-scope",
]
branch = "bridle/task-scope"
commit = "a750aeff01a733eb9c01e185d87f72633bc8f947"
summary = """
flume task list now has a PROJECT column (empty for no project) and is scoped to the project of the current folder (its repo <workspace>/<name>, a folder inside it, or a git worktree of it); --project P and --all-projects override from any folder; --json takes the same filters. Folder detection is in src/cli/project-scope.ts; filtering is done in the CLI, so the API is unchanged. Spec r-741f, tests in test/task-list-scope.test.ts. Version 0.7.0.

Assumptions (beyond Design):
- "Unknown project" means not named in flume.yaml, even if some task carries that name (flume task new does not validate --project). Change if such tasks need listing by name.
- The repository git names wins over the folder path (a worktree of proj kept inside another project's folder counts as proj).
- With FLUME_URL set and no workspace in the folder, nothing is scoped and --project is checked against the daemon's flume.yaml. So a git worktree outside the workspace folder is not scoped (it finds no workspace, as before).
- docs/help/usage.md and docs/design/epics.md now use --all-projects when listing an epic's children, since an epic spans projects.

Caveat for follow-up: flume task new without --project, run in a project's folder, still makes a task with no project, which the default list there then hides."""
ticket = "zc33"
+++

docs/tickets/open/task-list-projects-zc33.md

## Thread

### note · external:aide · 2026-12-07T22:25:33.077Z
readied by external:aide

### note · external:aide · 2026-12-07T22:25:33.101Z
Readied by the aide on the human's approval, 2026-12-07 (verbatim): "yes, add a --project filter and column; I also think the default should be to list only the tasks from the current project, if it is invoked from within a project folder." Assumptions recorded in Design.

### note · external:aide · 2026-12-07T22:30:43.753Z
Design edited by the aide: the header row and --no-header now come from fl-gk9s (the human, 2026-12-07: "I think of docker ps ... they all have header rows"). Build fl-zc33's columns after or with fl-gk9s.

### note · external:orchestrator · 2026-12-07T22:37:13.760Z
orchestrator: planned, queue tier 2. Start only after fl-gk9s merges (same task list output code; header row comes from fl-gk9s). Model: Sonnet. MINOR bump on release.

### note · agent:task-scope · 2026-12-07T23:08:15.089Z
built: c9f048aaf5f0931bf430fbcbf3c92822fdfdda30 (branch bridle/task-scope)

### note · agent:task-scope · 2026-12-07T23:08:15.101Z
done: task list has PROJECT column, folder scoping, --project/--all-projects, 0.7.0; commit c9f048aaf5f0931bf430fbcbf3c92822fdfdda30; just check exit 0, 427 tests passed (25 files). Follow-up worth a ticket: task new without --project in a project folder makes a task with no project, which the scoped list there then hides. No $BRIDLE_WORKSPACE/last-full-test-count file to compare the count with.

### note · agent:manager-1 · 2026-12-07T23:08:26.164Z
integrated: a750aeff01a733eb9c01e185d87f72633bc8f947 (branch bridle/task-scope)

### note · agent:manager-1 · 2026-12-07T23:08:26.176Z
ticket file moved to docs/tickets/resolved/task-list-projects-zc33.md

### note · agent:manager-1 · 2026-12-07T23:08:30.109Z
cleanup: removed agent task-scope, origin branch bridle/task-scope, branch bridle/task-scope

### note · external:aide · 2026-12-08T14:48:06.686Z
The aide: the folder-to-project rule moves to fl-r868 (every command, the human 2026-12-08: "This should apply to ALL flume commands"). Build fl-zc33 on its shared function: after fl-r868, or together.
