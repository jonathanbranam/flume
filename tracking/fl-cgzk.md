+++
id = "fl-cgzk"
title = "flume guide list says 'no guide list'; make it list, and say 'no guide named X'"
kind = "bug"
state = "claimed"
created_at = "2026-12-08T14:44:15.382Z"
updated_at = "2026-12-08T14:50:19.258242910Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:guide-list",
]
ticket = "cgzk"
+++

docs/tickets/open/guide-list-cgzk.md

## Thread

### note · external:aide · 2026-12-08T14:44:15.419Z
readied by external:aide

### note · external:aide · 2026-12-08T14:44:15.438Z
Readied by the aide (bug; the human's words in Discussion). Assumption recorded: add guide list, not only the message.

### note · external:orchestrator · 2026-12-08T14:50:04.570Z
orchestrator: planned, queued alongside fl-7jzk (different files: src/cli/agent.ts guideCommand vs src/core/update.ts). Human's go via aide (m-0777) on the ticket. Haiku. PATCH bump. fl-r868 (folder scope, touches most of src/cli) follows after both.

### note · external:orchestrator · 2026-12-08T14:50:04.605Z
From orchestrator: fl-cgzk and fl-7jzk planned and queued in one tier (parallel ok: different files). fl-r868 gets planned at ~9:54 AM and will wait for both. Notes on the tickets.
