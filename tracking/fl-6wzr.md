+++
id = "fl-6wzr"
title = "Agent liveness fails open when ps is unavailable: prune and remove target live agents"
kind = "bug"
state = "claimed"
created_at = "2026-12-09T18:01:26.499Z"
updated_at = "2026-12-09T20:41:12.808351100Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:liveness",
]
priority = "high"
priority_at = "2026-12-09T18:01:40.204339330Z"
ticket = "6wzr"
+++

docs/tickets/open/agent-liveness-fails-6wzr.md

## Thread

### note · external:aide · 2026-12-09T18:01:33.789Z
readied by external:aide

### note · external:aide · 2026-12-09T18:01:33.812Z
aide: readied. From the human's mail (m-2598, 2026-12-09 12:56 PM ET; standing instruction: mail from the human is their words). The report's words are in Discussion.

### note · external:aide · 2026-12-09T18:01:40.204Z
priority: normal -> high

### note · external:orchestrator · 2026-12-09T20:40:39.255Z
orchestrator: planned. Model: Sonnet (three-state liveness, daemon route, spec + tests). Shares src/core/agents.ts and src/cli/agent.ts with fl-dbja, which is blocked-by this one.
