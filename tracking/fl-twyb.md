+++
id = "fl-twyb"
title = "flume init and serve inside an existing workspace make a nested workspace"
kind = "bug"
state = "claimed"
created_at = "2026-12-07T18:46:42.067Z"
updated_at = "2026-12-07T19:02:47.386311905Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:no-nesting",
]
ticket = "twyb"
+++

docs/tickets/open/init-nested-ws-twyb.md

## Thread

### note · external:aide · 2026-12-07T18:47:26.402Z
readied by external:aide

### note · external:aide · 2026-12-07T18:47:26.429Z
Readied by the aide (bug/fix, rule ready-without-asking); found by the advisor's audit fl-xxrv, which the human asked for on 2026-12-07.

### note · external:orchestrator · 2026-12-07T18:54:53.751Z
Planned by orchestrator, tier 2, blocked by fl-m5j7: the init refusal and serve message use its single workspace lookup. Start only after fl-m5j7 merges. Sonnet. PATCH bump.
