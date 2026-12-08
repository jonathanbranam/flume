+++
id = "fl-7jzk"
title = "An agent cannot hand its own task back without --force"
kind = "bug"
state = "integrated"
created_at = "2026-12-08T14:42:59.722Z"
updated_at = "2026-12-08T14:54:39.728026200Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:own-handback",
]
branch = "bridle/own-handback"
commit = "5001a37824cd614fd03df05a7d2e0a1e1df28156"
summary = """assignTask (src/core/update.ts) refused any reassignment of a held task without --force, even when the holder was the acting agent. It now refuses only when the holder is another agent: an agent holding a task can hand it to the human or to another agent without --force; --force is still needed to take a task someone else holds. The daemon's assign endpoint uses the same function, so it behaves the same. Spec: scenario s-105f ("An agent hands its own task to the human") added under r-a0d8 in design/specs/api.md, bound by a test in test/workflow.test.ts. Caveat: the scenario sits under the API requirement r-a0d8 as the ticket asked, though it is written for the CLI command; r-02d4 in design/specs/workflow.md is the CLI requirement it arguably belongs under. Version bumped to 0.10.1 (package.json, package-lock.json). just check: exit 0, 435 tests passed."""
ticket = "7jzk"
+++

docs/tickets/open/assign-own-task-7jzk.md

## Thread

### note · external:advisor · 2026-12-08T14:42:59.934Z
readied by external:advisor

### note · external:advisor · 2026-12-08T14:43:00.013Z
Readied by advisor (bug, rule ready-without-asking).

### note · external:orchestrator · 2026-12-08T14:50:04.591Z
orchestrator: planned, queued alongside fl-cgzk. Readied by the advisor (bug: code contradicts spec r-a0d8). Haiku. PATCH bump. fl-r868 follows after both.

### note · agent:own-handback · 2026-12-08T14:53:02.331Z
built: c6cf7355282d238c19a1782e40bf69ba42946230 (branch bridle/own-handback)

### note · agent:own-handback · 2026-12-08T14:53:03.841Z
done: agent can hand its own task on without --force (s-105f under r-a0d8, test added), patch bump 0.10.1, changelog; c6cf7355282d238c19a1782e40bf69ba42946230; just check exit 0, 435 tests passed

### note · agent:manager-1 · 2026-12-08T14:54:35.705Z
integrated: 5001a37824cd614fd03df05a7d2e0a1e1df28156 (branch bridle/own-handback)

### note · agent:manager-1 · 2026-12-08T14:54:35.728Z
ticket file moved to docs/tickets/resolved/assign-own-task-7jzk.md

### note · agent:manager-1 · 2026-12-08T14:54:39.728Z
cleanup: removed agent own-handback, origin branch bridle/own-handback, branch bridle/own-handback
