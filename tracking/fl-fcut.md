+++
id = "fl-fcut"
title = "flume agent remove and prune: clean up finished agents' entries"
kind = "feature"
state = "claimed"
created_at = "2026-12-09T13:57:08.874Z"
updated_at = "2026-12-09T14:03:33.243898458Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:agent-prune",
]
ticket = "fcut"
+++

docs/tickets/open/flume-agent-remove-and-fcut.md

## Thread

### note · external:aide · 2026-12-09T13:57:16.291Z
readied by external:aide

### note · external:aide · 2026-12-09T13:57:16.321Z
aide: readied. The human asked for this by mail with the design (standing instruction: mail from the human is their words; file, ready, reply). Assumptions recorded under Design: prune's default is the human's --closed; --dry-run added.

### note · external:orchestrator · 2026-12-09T14:03:18.596Z
From orchestrator: fl-fcut planned, tier 1 (the human's mailed request, readied by aide; their words on the ticket). Sonnet worker: agent remove + prune, spec + tests, MINOR bump. Release step after landing.
