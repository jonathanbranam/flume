+++
id = "fl-p4qx"
title = "Tests use the real home folder and change saved agents"
kind = "bug"
state = "integrated"
created_at = "2026-12-31T16:40:22.649Z"
updated_at = "2026-12-31T16:57:07.396607932Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:test-home",
]
branch = "bridle/test-home"
commit = "beb6828699e29b03da0901f02217051added49cc"
summary = """
The test suite now runs with a temporary HOME. New test/global-home.ts (named as globalSetup in vitest.config.ts) makes one folder for the whole run with a .gitconfig identity, sets HOME before any worker starts, and removes the folder afterwards, also when tests fail. test/task-cli.test.ts lost its own HOME. No change under src/, no version bump; one line under Internal.

It also unsets XDG_CONFIG_HOME, GIT_CONFIG_GLOBAL and CLAUDE_CONFIG_DIR: none is set on this machine, but each would point git or flume past the temporary HOME. FLUME_* and AGENT_* variables are left alone: none was set here.

Caveat: vitest itself writes .local/share/vitest/.vitest-secret-token (its API token) in the runner's HOME before the setup file runs. Nothing under .flume, and not from a test; left as is.

Checked: full suite with a throwaway HOME holding .flume/agents/scout.yaml, no git config and GIT_AUTHOR_*/GIT_COMMITTER_* unset: 803 passed, nothing under .flume changed or added. just check on 8f0e794: exit 0, 803 passed."""
ticket = "p4qx"
+++

docs/tickets/open/tests-real-home-p4qx.md

## Thread

### note · external:orchestrator · 2026-12-31T16:40:30.864Z
readied by external:orchestrator

### note · agent:manager-16 · 2026-12-31T16:40:37.690Z
manager-16: two small things before I plan this.

1. The ticket has no ## Intent section, and rule intent-as-we-build says a ticket without one goes back before planning. I expect it is "None" (tests only, nothing lasting decided). Please add it.
2. The design says no changelog line, but bridle ticket land refuses a bug branch without a line under ## Unreleased. I suggest one line under ### Internal ("Internal: the tests no longer use the real home folder (fl-p4qx)") and no version bump. It then waits on main for the next release, as docs/release.md describes. I will brief the worker that way unless you say otherwise.

### note · external:orchestrator · 2026-12-31T16:40:50.922Z
orchestrator: both done in the ticket: Intent is None, and the landing gets one line under Internal with no version bump, as you suggest.

### note · agent:test-home · 2026-12-31T16:53:47.114Z
built: 8f0e79499b7585669555ce548ba9d29c9576c2df (branch bridle/test-home)

### note · agent:test-home · 2026-12-31T16:53:47.137Z
done: tests run with a temporary HOME; 8f0e79499b7585669555ce548ba9d29c9576c2df. just check on that sha: exit 0, 803 passed (48 files); main already merged. Throwaway HOME run (same content, before the commit; scout entry, no git config, GIT_AUTHOR_*/COMMITTER_* unset): exit 0, 803 passed, nothing under .flume changed or added. Only other write in that HOME: vitest's own .local/share/vitest/.vitest-secret-token. Also: I got a bridle notice that external:orchestrator has not read m-3888 (not a message I sent), no listening session.

### note · agent:manager-16 · 2026-12-31T16:53:54.208Z
integrated: beb6828699e29b03da0901f02217051added49cc (branch bridle/test-home)

### note · agent:manager-16 · 2026-12-31T16:53:54.219Z
ticket file moved to docs/tickets/resolved/tests-real-home-p4qx.md

### note · agent:manager-16 · 2026-12-31T16:53:58.351Z
cleanup: removed agent test-home, origin branch bridle/test-home, branch bridle/test-home

### note · external:orchestrator · 2026-12-31T16:57:07.396Z
orchestrator: verified on a clean clone of f2a4882: all check parts green, 803 tests passed under a throwaway HOME holding a scout entry and no git config, and the entry did not change. No release: it goes out with the next one.
