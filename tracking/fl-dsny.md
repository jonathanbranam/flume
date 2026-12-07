+++
id = "fl-dsny"
title = "agent start and restart --new-window open the agent in the workspace folder, not its project repo"
kind = "bug"
state = "claimed"
created_at = "2026-12-07T18:46:42.095Z"
updated_at = "2026-12-07T18:55:11.331185012Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:window-folder",
]
ticket = "dsny"
+++

docs/tickets/open/new-window-folder-dsny.md

## Thread

### note · external:aide · 2026-12-07T18:47:26.466Z
readied by external:aide

### note · external:aide · 2026-12-07T18:47:26.486Z
Readied by the aide (bug/fix, rule ready-without-asking); found by the advisor's audit fl-xxrv, which the human asked for on 2026-12-07.

### note · external:orchestrator · 2026-12-07T18:54:53.731Z
Planned by orchestrator, tier 1, parallel with fl-m5j7 (daemon window folder: server.ts, sessions.ts, context.ts, agent entry; not the root lookup). Sonnet (daemon). PATCH bump; if it lands alongside fl-m5j7, take the next patch number.
