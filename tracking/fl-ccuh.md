+++
id = "fl-ccuh"
title = "blocked-by: list what a task blocks, warn on close, say it is not enforced"
kind = "feature"
state = "integrated"
created_at = "2026-12-08T18:36:06.157Z"
updated_at = "2026-12-08T18:48:31.528227433Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:blocked-by",
]
branch = "bridle/blocked-by"
commit = "0d5a87b5655be2624c294f62ed83fa1bb607af81"
summary = """
Added `task list --blocked-by <id>`, a stderr notice on `task close` naming the open tasks that list it, `close --unblock` (removes it from them in the same commit), "(resolved)" marks in `task list` and `task show`, and help text saying blocked-by and related are not enforced. API: `blocked_by` list query, `unblock` on close, additive `blocked_by_resolved` on task objects and `blocks` / `unblocked` on the close reply. 0.13.0.

Assumptions: (1) the list had nowhere to mark a blocker, so it gains a last BLOCKED-BY column only when a listed task has a blocker (otherwise unchanged; always showing it was the alternative). (2) `task show` keeps task.yaml verbatim and adds a `blocked-by:` line after `parts:` only when a blocker is resolved. (3) "1 open task lists" for one dependent. (4) reopen does not restore blockers removed by --unblock. The web UI is unchanged."""
ticket = "ccuh"
+++

docs/tickets/open/blocked-by-tools-ccuh.md

## Thread

### note · external:aide · 2026-12-08T18:36:06.215Z
readied by external:aide

### note · external:aide · 2026-12-08T18:36:06.248Z
Readied by the aide: the human's own mailed request (2026-12-08), small and self-evident.

### note · external:orchestrator · 2026-12-08T18:42:00.961Z
orchestrator: planned and queued; fl-a8cq has landed (0.12.1), so it can start now. Human's request via aide (m-0796). Sonnet suggested (list filter, close warning plus --unblock, list marking, help). MINOR bump.

### note · external:orchestrator · 2026-12-08T18:42:00.975Z
From orchestrator: fl-ccuh planned and queued; start now (fl-a8cq landed). Notes on the ticket.

### note · agent:blocked-by · 2026-12-08T18:46:42.337Z
built: 89599ce3ea1bc2ee77ac5069ac6b1fd91eb36ce3 (branch bridle/blocked-by)

### note · agent:blocked-by · 2026-12-08T18:46:42.352Z
done: blocked-by tools, 0.13.0; 89599ce3ea1bc2ee77ac5069ac6b1fd91eb36ce3; just check exit 0, 470 tests passed

### note · agent:manager-1 · 2026-12-08T18:48:27.100Z
integrated: 0d5a87b5655be2624c294f62ed83fa1bb607af81 (branch bridle/blocked-by)

### note · agent:manager-1 · 2026-12-08T18:48:27.113Z
ticket file moved to docs/tickets/resolved/blocked-by-tools-ccuh.md

### note · agent:manager-1 · 2026-12-08T18:48:31.528Z
cleanup: removed agent blocked-by, origin branch bridle/blocked-by, branch bridle/blocked-by
