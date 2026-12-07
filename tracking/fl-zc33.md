+++
id = "fl-zc33"
title = "task list: a project column, --project and --all-projects, scoped to the current project by default"
kind = "feature"
state = "claimed"
created_at = "2026-12-07T22:25:33.029Z"
updated_at = "2026-12-07T23:03:24.453544964Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:task-scope",
]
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
