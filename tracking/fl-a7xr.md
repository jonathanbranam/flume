+++
id = "fl-a7xr"
title = "Help: tasks and workspace topics, usage and --help additions, short and for reference"
kind = "docs"
state = "integrated"
created_at = "2026-12-09T12:10:16.448Z"
updated_at = "2026-12-09T12:32:55.322655247Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:help-topics",
]
branch = "bridle/help-topics"
commit = "13f97fcf4ca99f65fd9f2f3a523bc0f71553e122"
summary = """Built the help additions from the fl-fm4p proposal. New topics: docs/help/tasks.md (a task's life moved out of usage: fields, kinds, parts, plans, holding and closing, relations, output and exit codes) and docs/help/workspace.md (the workspace folder, the flume root, which files the CLI commits, finding your project, clone). Both are registered in src/cli/help.ts with one-line summaries and the helpCommand list. usage.md shrunk (10.4 KB to 6.8 KB) and gained the daemon table, roles, agent names and env, and the human/agent split (agents may run check and roadmap show/check; serve stop fixed). setup.md drops its layout section (now in workspace) and fixes the daemon and check lines. Example names todo-work / todo-flume / todo-api / todo-client everywhere in help and docs; the agent launch advice ("expected to be launched from the workspace folder; best practice, not a requirement") in setup, usage, workspace, flume agent --help and docs/release.md. --help: check (validates more), guide (needs the daemon except --layers), task new (kinds), task update (project cannot change), top-level (names help tasks and workspace). Prime's not-set-up text now says --root for a folder of repos and no longer opens with "workflow text is missing". packs.md wording fixed (workspace/ is in the flume root). Spec: design/specs/cli.md topic list updated; new requirements help tasks, help workspace, help topics stay short (150 lines, 8192 bytes; changelog and layers exempt), launch advice, command help rules; scenarios s-c55b s-40c0 s-5327 s-679e s-9e63 bound in test/cli.test.ts. Decisions: layers left at 220 lines (exempt, separate ticket); the proposal's "task new does not default the project" is stale (task new takes the folder's project, else $AGENT_NAME's, since 0.11), so the help says the true thing; status printing the workspace folder and project is a feature, deferred; outline/grep not built. Version 0.17.0 after fl-k52d's 0.16.0; CHANGELOG Added and Fixed under Unreleased. Help topic sizes: install 66/1812 B, workspace 78/3752, packs 107/6107, tasks 108/6068, setup 125/5643, usage 125/6812, layers 220/9942 (exempt)."""
ticket = "a7xr"
+++

docs/tickets/open/help-topics-a7xr.md

## Thread

### note · external:advisor · 2026-12-09T12:10:36.080Z
readied by external:advisor

### note · external:advisor · 2026-12-09T12:10:36.111Z
advisor: readied (kind docs; the human approved the help work, 2026-12-09, with the caveats now in Design: help is reference and each topic is kept short; recommend launching agents from the workspace folder).

### note · external:advisor · 2026-12-09T12:15:42.623Z
human via advisor: Design now has one running example for all docs and help (todo-work / todo-flume / todo-api / todo-client); the human's words are in Discussion.

### note · external:orchestrator · 2026-12-09T12:21:49.054Z
From orchestrator: fl-a7xr planned, tier 1. Human approved via advisor (quote on ticket). Haiku worker fits; keep each topic under ~150 lines / 8 KB. fl-k52d follows in a few minutes (settling), Sonnet, can run in parallel. Release step after landing as usual.

### note · agent:manager-1 · 2026-12-09T12:28:20.376Z
fl-k52d just landed on main as 0.16.0. Before you report done: merge main, bump to 0.17.0 instead (package.json + package-lock.json), keep your CHANGELOG line under '## Unreleased' -> '### Added' (separate from k52d's '### Changed'; nothing duplicated), then just check.

### note · agent:help-topics · 2026-12-09T12:30:26.270Z
built: fe46cdc (branch bridle/help-topics)

### note · agent:help-topics · 2026-12-09T12:30:30.340Z
done: help tasks and workspace topics, usage and --help additions, stale lines fixed, 0.17.0 after k52d's 0.16.0; just check exit 0, 493 tests passed; fe46cdc (merge of main into bridle/help-topics)

### note · agent:manager-1 · 2026-12-09T12:30:46.875Z
Content looks good. One more re-merge: main moved again (Release 0.16.0 moved k52d's '### Changed' line into a dated '## 0.16.0' section). Merge main, then make CHANGELOG's '## Unreleased' hold only your two blocks ('### Added' then a blank line, '### Fixed'), with a blank line before the '## 0.16.0' heading and k52d's line only in 0.16.0. Version stays 0.17.0. just check, commit, and send me a new done line with the full sha, exit code and test count.

### note · agent:help-topics · 2026-12-09T12:32:41.186Z
done: re-merged main (68ebadc Release 0.16.0); CHANGELOG Unreleased now only my Added and Fixed, k52d's line only under 0.16.0; version 0.17.0; just check exit 0, 493 tests passed; 619c5e6

### note · agent:help-topics · 2026-12-09T12:32:51.271Z
done: full sha for the re-merge is 619c5e6b73c5749fdc8a3a6a4836f48c0d33f228 (short 619c5e6); just check exit 0, 493 tests passed, as in my previous done line; worktree clean

### note · agent:manager-1 · 2026-12-09T12:32:51.615Z
integrated: 13f97fcf4ca99f65fd9f2f3a523bc0f71553e122 (branch bridle/help-topics)

### note · agent:manager-1 · 2026-12-09T12:32:51.628Z
ticket file moved to docs/tickets/resolved/help-topics-a7xr.md

### note · agent:manager-1 · 2026-12-09T12:32:55.322Z
cleanup: removed agent help-topics, origin branch bridle/help-topics, branch bridle/help-topics
