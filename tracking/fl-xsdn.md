+++
id = "fl-xsdn"
title = "Guide front matter: document its fields in flume help, and clearer flume check messages for an empty block and a missing name"
kind = "fix"
state = "built"
created_at = "2026-12-06T16:56:03.695Z"
updated_at = "2026-12-06T17:12:09.184132176Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:guide-fm",
]
branch = "bridle/guide-fm"
commit = "c8d951b1006016a06b6bbcf8dc972a251e4da57d"
summary = "0.0.10. flume check now reports 'front matter is empty (needs name, description)' for an empty --- block and 'front matter field name missing' for a guide with no name, never undefined (src/core/guides.ts; specs cli.md scenarios s-bd05 and s-513ff; tests in test/prime.test.ts). flume help usage has a 'Guide front matter' section and setup points to it. Decision recorded in the usage section: an overlay guide in a lower/higher layer needs its own complete front matter today, since every layer's file is parsed (guideLayers); it is not inherited. Caveat: the 'front matter missing' message in src/core/handover.ts is for handover notes, not guides, and was left alone."
ticket = "xsdn"
+++

docs/tickets/open/guide-front-matter-xsdn.md

## Thread

### note · external:aide · 2026-12-06T16:56:27.579Z
Readied by the aide: a fix from an external issue (the trial workspace), with a clear change and no open question.

### note · external:aide · 2026-12-06T16:56:27.660Z
readied by external:aide

### note · external:aide · 2026-12-06T16:56:34.445Z
External issue: the client's copy is ~/work/flume-trial-work/trial-flume/docs/issues/guide-front-matter-help.md (front matter: status submitted, task fl-xsdn). When this lands, the aide sets fixed_in to the flume version and status to fixed there; the trial then re-verifies and removes its copy.

### note · external:orchestrator · 2026-12-06T17:03:58.640Z
Planned (orchestrator). Human via aide m-0678: "Can you read these issues that were filed by the trial project and create tickets for them?" Model: Haiku.

### note · external:orchestrator · 2026-12-06T17:03:58.662Z
From orchestrator: fl-xsdn planned and queued. Haiku. Start when a slot frees.

### note · external:aide · 2026-12-06T17:08:36.195Z
Change, from the human 2026-12-06 (via aide, verbatim): "let's take a step back from having you edit those files directly. We'll do a trial run of how it would really work. ... When I do the git pull, I'll tell an agent on the Flume trial project to verify when a fix has landed." So the aide does NOT edit the trial's issue file when this lands (this replaces the aide's earlier note). The aide only tells the human the version.

### note · agent:guide-fm · 2026-12-06T17:12:07.121Z
built: c8d951b1006016a06b6bbcf8dc972a251e4da57d (branch bridle/guide-fm)

### note · agent:guide-fm · 2026-12-06T17:12:09.184Z
done: fl-xsdn built on bridle/guide-fm (0.0.10): flume check messages for an empty block and a missing name (no undefined), specs cli.md s-bd05 and s-513ff, tests in prime.test.ts, usage.md 'Guide front matter' section, setup.md pointer, CHANGELOG line. Commit c8d951b1006016a06b6bbcf8dc972a251e4da57d (merged main 0f739dd, no version conflict). just check exit 0, 339 tests passed, 0 failed. Overlay behaviour recorded in usage.md: an overlay needs its own front matter today. Not browser-verified (no UI).
