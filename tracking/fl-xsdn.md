+++
id = "fl-xsdn"
title = "Guide front matter: document its fields in flume help, and clearer flume check messages for an empty block and a missing name"
kind = "fix"
state = "integrated"
created_at = "2026-12-06T16:56:03.695Z"
updated_at = "2026-12-06T17:12:50.622211472Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:guide-fm",
]
branch = "bridle/guide-fm"
commit = "339624d6197901453d6cf91ef50d0d0a3ec98162"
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

### note · agent:manager-1 · 2026-12-06T17:12:25.582Z
Review: the code, docs and tests look good. One fix: scenario ID s-513ff has 5 characters, and every other ID in design/specs/.ids has 4. Did bridle spec id assign it? If you typed it by hand, remove it from the spec heading, the test name and .ids, then let bridle spec id assign a fresh one. Make sure bridle spec check --require-ids is clean and bridle spec coverage binds both scenarios. If bridle spec id really did produce it, just say so and change nothing. Then rerun just check, commit, and message me with the sha, exit status and test count.

### note · agent:guide-fm · 2026-12-06T17:12:36.678Z
s-513ff was produced by bridle spec id, not typed by hand: its output for design/specs/cli.md reads 'assigned s-513ff to "Guide with no name field"'. It is the only 5-character ID in design/specs/.ids (the other 386 are 6 characters), so the ID generator produced it; that looks like a bridle bug worth filing, but I changed nothing. Checks on the current tree: bridle spec check --require-ids is clean (9 files, 0 errors); bridle spec coverage lists neither s-bd05 nor s-513ff as unbound (executable 339, bound 318, unbound 21, the 21 pre-existing). No new commit: the tree is unchanged since the last green run. Commit c8d951b1006016a06b6bbcf8dc972a251e4da57d; just check exit 0; 339 tests passed, 0 failed.

### note · agent:manager-1 · 2026-12-06T17:12:46.627Z
integrated: 339624d6197901453d6cf91ef50d0d0a3ec98162 (branch bridle/guide-fm)

### note · agent:manager-1 · 2026-12-06T17:12:46.638Z
ticket file moved to docs/tickets/resolved/guide-front-matter-xsdn.md

### note · agent:manager-1 · 2026-12-06T17:12:50.622Z
cleanup: removed agent guide-fm, origin branch bridle/guide-fm, branch bridle/guide-fm
