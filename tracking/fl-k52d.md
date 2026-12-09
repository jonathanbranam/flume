+++
id = "fl-k52d"
title = "Claim across projects: what claim does when a task's project is not the agent's"
kind = "feature"
state = "integrated"
created_at = "2026-12-09T12:10:30.033Z"
updated_at = "2026-12-09T12:28:15.452374397Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:claim-scope",
]
branch = "bridle/claim-scope"
commit = "5c238c936fef6d69353cd365a2e4f410a44e6cd0"
summary = "assignTask (src/core/update.ts) refuses when an actor with an agent entry takes a task for itself and the task's project differs from the entry's project (agents with no project: only workspace tasks); daemon returns 400, CLI exits 1 naming both projects and flume agent --project. Actors without an entry (unnamed Claude Code agents) are not checked (assumption: no registered project to compare). --force does not bypass; human never refused. Help lines on claim/assign; specs in design/specs/workflow.md; tests test/claim-scope.test.ts. 0.16.0."
ticket = "k52d"
+++

docs/tickets/open/cross-project-claim-k52d.md

## Thread

### note · external:advisor · 2026-12-09T12:17:08.640Z
readied by external:advisor

### note · external:advisor · 2026-12-09T12:17:08.676Z
human via advisor: the human decided, 2026-12-09: refuse an agent claiming another project's task (words in Discussion). Readied. Assumed: no agent override; --force keeps its meaning; the human is never refused.

### note · external:orchestrator · 2026-12-09T12:23:51.782Z
From orchestrator: fl-k52d planned, tier 1 next to fl-a7xr (human's decision quoted on the ticket). Sonnet worker: code + spec + tests. Little overlap with help-topics; if a7xr touches claim wording, k52d lands its own help line. Release step after each landing.

### note · agent:claim-scope · 2026-12-09T12:27:56.905Z
built: ae0103dc1b5f417e6c90df2967e4a989e013617d (branch bridle/claim-scope)

### note · agent:claim-scope · 2026-12-09T12:27:59.234Z
done: agent claim/self-assign refused across projects (0.16.0); ae0103dc1b5f417e6c90df2967e4a989e013617d; just check exit 0, 488 tests. Note: agents with no entry (unnamed Claude Code) are not checked.

### note · agent:manager-1 · 2026-12-09T12:28:11.539Z
integrated: 5c238c936fef6d69353cd365a2e4f410a44e6cd0 (branch bridle/claim-scope)

### note · agent:manager-1 · 2026-12-09T12:28:11.563Z
ticket file moved to docs/tickets/resolved/cross-project-claim-k52d.md

### note · agent:manager-1 · 2026-12-09T12:28:15.452Z
cleanup: removed agent claim-scope, origin branch bridle/claim-scope, branch bridle/claim-scope
