+++
id = "fl-gk9s"
title = "List commands print a header row and aligned columns; --no-header; CLI intent and provenance"
kind = "feature"
state = "claimed"
created_at = "2026-12-07T22:30:43.659Z"
updated_at = "2026-12-07T22:37:28.334012768Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:list-headers",
]
ticket = "gk9s"
+++

docs/tickets/open/list-headers-gk9s.md

## Thread

### note · external:aide · 2026-12-07T22:30:43.711Z
readied by external:aide

### note · external:aide · 2026-12-07T22:30:43.734Z
Readied by the aide on the human's approval, 2026-12-07 (verbatim): "yes, and please make sure the intent is updated and we record my words and the agents as provenance for this decision". The intent item's text is in the Design, approved by the human's word (P8).

### note · external:aide · 2026-12-07T22:30:51.802Z
Correction by the aide: the intent item's wording is a draft; the human confirms it before landing (P8). The aide is asking them now.

### note · external:orchestrator · 2026-12-07T22:37:13.737Z
orchestrator: planned, queue tier 1 (fl-zc33 is tier 2, same output code, starts after this one merges). Model: Sonnet (touches every list command, specs, rule, intent). Landing gate: the intent item in docs/intent/cli.md is a draft until the human confirms the wording (P8); I'm asking aide to get that confirmation now. Don't land before it is recorded on this thread. MINOR bump on release.

### note · external:orchestrator · 2026-12-07T22:37:13.772Z
From orchestrator: fl-gk9s planned and queued (tier 1); start it now on Sonnet. Hold the landing until the human's confirmation of the intent wording is on the thread (P8). fl-zc33 (tier 2) waits until fl-gk9s merges: same code, so one worker at a time. See both threads.
