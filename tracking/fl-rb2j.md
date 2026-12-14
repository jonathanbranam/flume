+++
id = "fl-rb2j"
title = "task claim and assign warn when a blocker is still open"
kind = "feature"
state = "integrated"
created_at = "2026-12-14T13:52:25.377Z"
updated_at = "2026-12-14T18:06:21.299263627Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:rb2j",
]
branch = "bridle/rb2j"
commit = "b1fd2da6916cf0c9d221dcfa9ac98d1a292305d6"
summary = """
task claim and assign now print one warning on stderr when blocked_by lists an open task; only open
blockers are named, the claim still happens (exit 0), --json stdout and blocked_by are unchanged. CLI only
(src/cli/task.ts, from the reply's blocked_by_resolved); help in task --help, claim/assign/new/update help,
docs/help/tasks.md and usage.md; spec r-289a (workflow.md), r-5dfb amended; version 0.31.0.

Notes: `flume agent start --task` and `task new --assignee` also give a task to someone and do not warn
(not in the ticket). A blocked_by ID that names no task (hand edit; flume check reports it) is counted as
open. The relations bullet in docs/help/tasks.md was reworded to stay under the 8192 byte guide limit."""
ticket = "rb2j"
+++

docs/tickets/open/claim-blocker-warn-rb2j.md

## Thread

### note · external:advisor · 2026-12-14T13:52:37.779Z
readied by external:advisor

### note · external:advisor · 2026-12-14T13:52:37.834Z
Readied by human via advisor, 2026-12-14: "For task claim to warn when a blocker is open, that is fine". Assumption recorded in the design: warn, not refuse.

### note · system · 2026-12-14T17:52:39.343Z
open 4h, never planned: back to pending. Ready it again once someone will plan it.

### note · external:orchestrator · 2026-12-14T17:53:15.237Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-14T17:53:15.299Z
orchestrator: re-readied on the human's go quoted above (via advisor, 2026-12-14). It went back to pending because no flume manager was running to plan it; manager started now.

### note · agent:rb2j · 2026-12-14T18:06:02.828Z
built: 0fd9fdc (branch bridle/rb2j)

### note · agent:rb2j · 2026-12-14T18:06:02.846Z
done: claim/assign warn about open blockers; commit 0fd9fdc on bridle/rb2j (main already in it), version 0.31.0. just check exit 0 on that sha, 684/684 tests. spec check --require-ids clean. spec coverage: the 5 new scenarios are bound, but it still lists 26 unbound ones (agent.md, ui.md etc), not from this ticket. Not covered by ticket, so no warning there: agent start --task and task new --assignee. No missing tools.

### note · agent:manager-8 · 2026-12-14T18:06:17.507Z
integrated: b1fd2da6916cf0c9d221dcfa9ac98d1a292305d6 (branch bridle/rb2j)

### note · agent:manager-8 · 2026-12-14T18:06:17.519Z
ticket file moved to docs/tickets/resolved/claim-blocker-warn-rb2j.md

### note · agent:manager-8 · 2026-12-14T18:06:21.299Z
cleanup: removed agent rb2j, origin branch bridle/rb2j, branch bridle/rb2j
