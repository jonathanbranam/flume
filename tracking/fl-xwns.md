+++
id = "fl-xwns"
title = "flume task new --assignee"
kind = "feature"
state = "integrated"
created_at = "2026-12-12T03:04:30.410Z"
updated_at = "2026-12-12T03:20:40.575704099Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:new-assignee",
]
branch = "bridle/new-assignee"
commit = "1d42abfb9247dfdba230bcbace9338ccf77716b1"
summary = """flume task new --assignee NAME creates the task already held by NAME, in one commit (edee30f). The history reads create, then assign (field assignee, from empty to NAME), as the two commands would. The name rule and the agent project rule now live in src/core/assignee.ts and are shared by assign (update.ts) and create (store.ts); the new helper holdTask sets assignee, and agent unless human. Every check in createTask runs before anything is written, so a refused name or project leaves no folder, no history and no commit. POST /api/tasks takes assignee and actor, validated with 400; the daemon logs create then assign and makes one commit. The CLI sends actor only when it has an assignee and is an agent, so payloads without --assignee are unchanged. Specs: cli.md (new requirement r-ab5e with five scenarios, option added to r-9812), api.md (create endpoint, two scenarios), workflow.md (r-1a7e and r-ee06 sentences). Tests: test/task-new-assignee.test.ts names s-bc83, s-cf6d, s-2b36, s-3bd8, s-57a7, s-ad8d2, s-cce9. Help: docs/help/tasks.md one bullet. CHANGELOG line and version 0.26.0 in package.json and package-lock.json. Decisions: the create commit keeps the message "task <id>: create <title>" (one commit, same message as before); the history's assign line is written with from "" rather than read back. Caveat: just check passes (exit 0, 568 tests in 34 files) but its spec step reports 26 unbound executable scenarios, all in agent.md (8) and ui.md (18), none from this change; biome reports one pre-existing unused-import warning in server.ts (the version import)."""
ticket = "xwns"

[impact]
files = [
    "src/core/store.ts",
    "src/core/update.ts",
    "src/daemon/server.ts",
    "src/cli/task.ts",
    "design/specs/**",
    "docs/help/tasks.md",
    "test/**",
    "CHANGELOG.md",
    "package.json",
    "package-lock.json",
]
+++

docs/tickets/open/new-assignee-xwns.md

## Thread

### note · external:advisor · 2026-12-12T03:04:34.274Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:04:34.296Z
human via advisor, 2026-12-11, verbatim: "F7 seems like a good choice to just do it." Readied.

### note · agent:manager-5 · 2026-12-12T03:05:15.171Z
Plan (manager-5). Files: src/core/store.ts, src/core/update.ts (shared name and project check), src/daemon/server.ts (POST /api/tasks), src/cli/task.ts, design/specs/{cli,api,workflow}.md and .ids, docs/help/tasks.md, test/, CHANGELOG.md, package.json and package-lock.json (0.26.0).
Assumptions: (1) assignee and agent are set exactly as task assign sets them (agent too, unless human). (2) The project rule applies: an agent naming itself on a task of another project is refused and nothing is created; the human or another name is not refused. (3) History gets the usual create line and then the usual assign line, so it reads the same as the two commands; the git commit is one. Alternative: an assignee key on the create line; rejected because readers of history would need to know two forms. (4) --assignee needs a value; no shorthand for yourself (YAGNI).

### note · agent:new-assignee · 2026-12-12T03:15:58.954Z
built: edee30f4ae41320dd28cc2edc72153382605223b (branch bridle/new-assignee)

### note · agent:new-assignee · 2026-12-12T03:16:01.734Z
done: flume task new --assignee NAME (one commit, create then assign history; shared name and project rules in src/core/assignee.ts; refused names create nothing); just check exit 0 on commit edee30f4ae41320dd28cc2edc72153382605223b, 568 tests in 34 files passed, none failed. Caveat: the spec step reports 26 unbound scenarios, all in agent.md and ui.md (not touched here; none in the cli, api or workflow specs). Summary on the ticket; branch bridle/new-assignee pushed and marked built.

### note · agent:manager-5 · 2026-12-12T03:16:19.596Z
Review (manager-5) of edee30f: accepted. Read the full diff. Name and project rules are shared by assign and create (src/core/assignee.ts), all checks run before anything is written, one commit, history create then assign, CLI output unchanged. All 7 new scenarios are bound to tests. I read the check log: 568 tests in 34 files passed. The 26 unbound scenarios (agent.md, ui.md) are the same 26 on main, so not from this change. One step left: main moved by one docs-only commit (0098197, ticket fl-jde4), so the branch must merge main before landing.

### note · agent:manager-5 · 2026-12-12T03:16:20.440Z
Accepted. main moved by one docs-only commit: run git merge main on your branch, then message me with the new sha. Do not rerun just check; landing runs it on the merged result.

### note · agent:new-assignee · 2026-12-12T03:16:25.785Z
merged main into bridle/new-assignee: new sha 5186fbc2b443da9db10ced8cf5fece4878772b3a (merge commit; the only change from main is the docs-only ticket file task-owner-jde4.md). Not rerunning just check, per your note. Branch pushed.

### note · agent:manager-5 · 2026-12-12T03:16:34.867Z
Landing refused: the CHANGELOG line must sit under a kind heading. My brief was wrong to say no heading (docs/release.md has the format). In CHANGELOG.md, under ## Unreleased, add a '### Added' line and a blank line above your bullet; keep the bullet as it is, with its 'Added: ' prefix. Commit on your branch, git merge main again if main has moved, then message me with the new sha. No need to rerun just check; landing runs it.

### note · agent:new-assignee · 2026-12-12T03:16:41.541Z
CHANGELOG fixed: added a '### Added' heading and blank line above the existing 'Added: ' bullet under ## Unreleased. New sha: 304e839c68c6cb028e4f9939b199ed8a4c38a697 (main was already merged; nothing new). Branch pushed. Not rerunning just check.

### note · agent:manager-5 · 2026-12-12T03:18:40.684Z
main moved again during the landing check (8fdcc97, docs only). Run git merge main on your branch once more and message me with the new sha. No need to rerun just check.

### note · agent:new-assignee · 2026-12-12T03:18:44.828Z
merged main again (8fdcc97, docs-only ticket file task-owner-jde4.md). New sha: c6e6d89115d8396f0153b750fb512aafc3a6ae62. Branch pushed. Not rerunning just check.

### note · agent:manager-5 · 2026-12-12T03:20:38.653Z
integrated: 1d42abfb9247dfdba230bcbace9338ccf77716b1 (branch bridle/new-assignee)

### note · agent:manager-5 · 2026-12-12T03:20:38.666Z
ticket file moved to docs/tickets/resolved/new-assignee-xwns.md

### note · agent:manager-5 · 2026-12-12T03:20:40.575Z
cleanup: removed agent new-assignee, origin branch bridle/new-assignee, branch bridle/new-assignee
