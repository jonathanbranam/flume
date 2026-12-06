+++
id = "fl-22rj"
title = "Context reporting: flume statusline sends each agent's context use to the daemon; a handover notice at 200k and a restart at 250k"
kind = "feature"
state = "claimed"
created_at = "2026-12-05T16:10:27.539Z"
updated_at = "2026-12-06T05:20:25.863251909Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:context",
]
ticket = "22rj"
+++

docs/tickets/open/context-reporting-22rj.md

## Thread

### note · external:aide · 2026-12-06T05:06:34.835Z
From the human, 2026-12-06 (via aide, verbatim): "Let's build the tickets you shared for agent management and context tracking." This is the go-ahead to ready and build fl-kwv4 and fl-22rj.

### note · external:aide · 2026-12-06T05:06:34.856Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T05:12:34.545Z
Planned and queued (tier 2) by orchestrator. blocked_by fl-kwv4 (its 250k restart uses flume agent restart). Start only after fl-kwv4 lands; bridle queue currently shows it startable, ignore that. Model: Sonnet.
