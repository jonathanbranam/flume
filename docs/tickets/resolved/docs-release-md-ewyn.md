---
id: fl-ewyn
title: "docs/release.md: keep the Fixed: prefix on CHANGELOG bullets; .gitignore check.log and check.exit"
kind: docs
created: 2026-12-07
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-d5cx]
resolved: 2026-12-07T19:37:02Z
---

## The ask

fl-d5cx (508f952) moved CHANGELOG lines under ### headings, correctly, but its example also dropped the 'Fixed:' prefix from the bullet. scripts/release.js (line 30) drops the ### lines and copies bullets verbatim, so without the prefix the released sections (and flume help changelog) lose the kind of each change. Every released section so far has it ('- Fixed: ... (fl-m5j7)'). The orchestrator's brief on fl-d5cx said to drop the prefix only if the heading replaces it; release.js shows it doesn't.

Change: in docs/release.md step 2, the bullet keeps its prefix matching the heading ('### Fixed' then '- Fixed: flume help bug prints ... (fl-ubb3)'); say why in one line (release drops the headings). Internal lines: '- Internal: ...'.

Acceptance: the example, under release.js, yields a released line like the existing 0.5.x ones. Docs only, no bump. Haiku.
