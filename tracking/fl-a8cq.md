+++
id = "fl-a8cq"
title = "Wiki links in task bodies and parts are checked as task links: only the roadmap's should be"
kind = "bug"
state = "claimed"
created_at = "2026-12-08T18:31:14.831Z"
updated_at = "2026-12-08T18:37:11.018504308Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:wikilinks",
]
ticket = "a8cq"
+++

docs/tickets/open/body-links-a8cq.md

## Thread

### note · external:aide · 2026-12-08T18:31:14.892Z
readied by external:aide

### note · external:aide · 2026-12-08T18:31:14.919Z
Readied by the aide (bug, rule ready-without-asking). From the human's mailed report, 2026-12-08.

### note · external:orchestrator · 2026-12-08T18:37:00.140Z
orchestrator: planned and queued first (high: flume check fails on many of the human's work tasks). Human's bug, via aide (m-0794). Likely src/core/check.ts and the task new link check. Haiku or Sonnet per the manager. PATCH bump. fl-ccuh (blocked-by) follows after this lands.

### note · external:orchestrator · 2026-12-08T18:37:00.153Z
From orchestrator: fl-a8cq planned and queued, high priority (human's flume check fails on many tasks). fl-ccuh follows after it lands (planned at ~1:41 PM). Notes on the ticket.
