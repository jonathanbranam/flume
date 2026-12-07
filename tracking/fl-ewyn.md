+++
id = "fl-ewyn"
title = "docs/release.md: keep the Added:/Changed:/Fixed: prefix on CHANGELOG bullets"
kind = "docs"
state = "open"
created_at = "2026-12-07T19:19:45.786Z"
updated_at = "2026-12-07T19:26:54.154263300Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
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
