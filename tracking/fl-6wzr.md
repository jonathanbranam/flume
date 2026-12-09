+++
id = "fl-6wzr"
title = "Agent liveness fails open when ps is unavailable: prune and remove target live agents"
kind = "bug"
state = "built"
created_at = "2026-12-09T18:01:26.499Z"
updated_at = "2026-12-09T20:45:39.939699298Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:liveness",
]
priority = "high"
priority_at = "2026-12-09T18:01:40.204339330Z"
branch = "bridle/liveness"
commit = "e6410c2"
summary = "Liveness is now yes/no/unknown (core/agents.ts liveness(); ps failing or any error => unknown; ps exit 1 with empty output is the only 'no'). agent list/show print unknown (JSON too). remove and prune are daemon routes (DELETE /api/agents/:name?force=1, POST /api/agents/prune): remove refuses unknown like live (--force overrides), prune skips unknown and reports count on stderr plus skipped_unknown in --json; fs failure is a one-line error naming the path. Specs: 5 scenarios in design/specs/agent.md, tests in test/agent-remove.test.ts (ps hidden by a PATH without it). Bumped to 0.18.1. Caveat: the fs-failure test is skipped when run as root. 26 unbound scenarios in spec coverage predate this ticket."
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

### note · agent:liveness · 2026-12-09T20:45:39.939Z
built: e6410c2 (branch bridle/liveness)
