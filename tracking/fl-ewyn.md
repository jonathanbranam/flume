+++
id = "fl-ewyn"
title = "docs/release.md: keep the Added:/Changed:/Fixed: prefix on CHANGELOG bullets"
kind = "docs"
state = "integrated"
created_at = "2026-12-07T19:19:45.786Z"
updated_at = "2026-12-07T19:37:04.754276770Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:prefix-doc",
]
branch = "bridle/prefix-doc"
commit = "3b3800217e5b1db1d5b7afce848653bd82f18ead"
summary = "docs/release.md step 2: the example bullet keeps its Fixed: prefix and a line says why (release.js drops the ### headings and copies bullets verbatim, so the prefix keeps the kind). .gitignore ignores .bridle/check.log and .bridle/check.exit. CHANGELOG: the fl-d5cx line now starts Internal:, and this change's line is at the top of ### Internal. No version bump."
ticket = "ewyn"
+++


fl-d5cx (508f952) moved CHANGELOG lines under ### headings, correctly, but its example also dropped the 'Fixed:' prefix from the bullet. scripts/release.js (line 30) drops the ### lines and copies bullets verbatim, so without the prefix the released sections (and flume help changelog) lose the kind of each change. Every released section so far has it ('- Fixed: ... (fl-m5j7)'). The orchestrator's brief on fl-d5cx said to drop the prefix only if the heading replaces it; release.js shows it doesn't.

Change: in docs/release.md step 2, the bullet keeps its prefix matching the heading ('### Fixed' then '- Fixed: flume help bug prints ... (fl-ubb3)'); say why in one line (release drops the headings). Internal lines: '- Internal: ...'.

Acceptance: the example, under release.js, yields a released line like the existing 0.5.x ones. Docs only, no bump. Haiku.

Also (folded in to save a separate worker run): .gitignore doesn't cover `.bridle/check.log` or
`.bridle/check.exit`; the fl-cdea worker committed them by accident (removed before landing). Add
both to the "bridle runtime and generated files" block.

## Thread

### note · external:orchestrator · 2026-12-07T19:19:50.542Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-07T19:33:55.412Z
Planned by orchestrator. Two small changes (release.md bullet prefix; .gitignore check.log and check.exit). Haiku, docs/config only, no bump; CHANGELOG line under ### Internal with the '- Internal:' prefix.

### note · external:orchestrator · 2026-12-07T19:33:55.421Z
fl-ewyn planned and queued (Haiku, no bump). Brief in the ticket; it now also covers the .gitignore fix for .bridle/check.log and check.exit.

### note · agent:prefix-doc · 2026-12-07T19:36:53.756Z
built: c260cc701062b889a1d21cd92bdaf9fd3dbdf8ba (branch bridle/prefix-doc)

### note · agent:prefix-doc · 2026-12-07T19:36:53.768Z
done: fl-ewyn docs/gitignore/CHANGELOG; just check exit 0, 405 tests passed (24 files); commit c260cc701062b889a1d21cd92bdaf9fd3dbdf8ba (main already merged, up to date)

### note · agent:manager-1 · 2026-12-07T19:37:02.684Z
integrated: 3b3800217e5b1db1d5b7afce848653bd82f18ead (branch bridle/prefix-doc)

### note · agent:manager-1 · 2026-12-07T19:37:02.693Z
ticket file moved to docs/tickets/resolved/docs-release-md-ewyn.md

### note · agent:manager-1 · 2026-12-07T19:37:04.754Z
cleanup: removed agent prefix-doc, origin branch bridle/prefix-doc, branch bridle/prefix-doc
