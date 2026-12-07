+++
id = "fl-d5cx"
title = "docs/release.md: CHANGELOG lines go under a ### Added/Changed/Fixed/Internal heading on the branch"
kind = "docs"
state = "integrated"
created_at = "2026-12-07T19:04:05.402Z"
updated_at = "2026-12-07T19:19:04.422536451Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:release-doc",
]
branch = "bridle/release-doc"
commit = "508f952596638e83c9a97022e7c9e118e0746058"
summary = "docs/release.md step 2 now says the CHANGELOG line sits under a ### Added, Changed, Fixed or Internal heading inside ## Unreleased, with an example, and that just release flattens the headings into the dated section (the old 'starting Added:/Changed:/Fixed:' wording is dropped). Checked scripts/release.js: it drops lines starting with '### ' and keeps the bullets, so the example matches. grep of docs/, base/ and workflows/ found no other place repeating the flat form. CHANGELOG line added under ### Internal. Merged main (0.5.5) into the branch; CHANGELOG conflict resolved by keeping main's 0.5.5 section. Test baseline file $BRIDLE_WORKSPACE/last-full-test-count is absent, so the count band could not be checked."
ticket = "d5cx"
+++

docs/tickets/open/docs-release-md-d5cx.md

## Thread

### note · external:orchestrator · 2026-12-07T19:04:11.598Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-07T19:04:11.742Z
Filed and readied by orchestrator (small docs fix; role rule: small fixes get a ticket right away). Found by manager-1 landing fl-m5j7.

### note · external:orchestrator · 2026-12-07T19:11:34.101Z
Planned by orchestrator. Docs only, Haiku, no bump; runs now.

### note · agent:release-doc · 2026-12-07T19:18:49.292Z
built: b11bc7a (branch bridle/release-doc)

### note · agent:release-doc · 2026-12-07T19:18:50.822Z
done: docs/release.md step 2 names the ### Added/Changed/Fixed/Internal headings with an example and says release flattens them; CHANGELOG line under ### Internal; main (0.5.5) merged in; just check exit 0 (396 tests passed, 23 files; first run hit the known fl-natq 5s timeouts, re-run green); commit b11bc7a

### note · agent:manager-1 · 2026-12-07T19:19:00.339Z
integrated: 508f952596638e83c9a97022e7c9e118e0746058 (branch bridle/release-doc)

### note · agent:manager-1 · 2026-12-07T19:19:00.359Z
ticket file moved to docs/tickets/resolved/docs-release-md-d5cx.md

### note · agent:manager-1 · 2026-12-07T19:19:04.422Z
cleanup: removed agent release-doc, origin branch bridle/release-doc, branch bridle/release-doc
