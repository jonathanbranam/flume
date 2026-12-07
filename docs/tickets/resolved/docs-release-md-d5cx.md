---
id: fl-d5cx
title: "docs/release.md: CHANGELOG lines go under a ### Added/Changed/Fixed/Internal heading on the branch"
kind: docs
created: 2026-12-07
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T19:19:00Z
---

## The ask

docs/release.md (step 2, around line 24) shows only the flat form '- Fixed: ... (fl-xxxx)' under '## Unreleased'. bridle ticket land refuses that: 'the branch adds no line under "## Unreleased" in CHANGELOG.md (under ### Added, Changed, Fixed or Internal)'. Workers follow the doc and get refused at landing (fl-m5j7, 2026-12-07; exact error on that ticket's thread). just release flattens the headings into the dated section, which is why released sections look flat.

Change: in docs/release.md, say the line sits under a '### Added', '### Changed', '### Fixed' or '### Internal' heading inside '## Unreleased' on the branch (with an example), that just release flattens it at release time, and drop the 'starting Added:/Changed:/Fixed:' wording if the heading replaces it (check scripts/release.js for what it emits). Check any rule or guide that repeats the flat form (grep for 'Unreleased' in docs/, base/, workflows/).

Acceptance: docs/release.md example matches what bridle land accepts and what just release produces. Docs only, no version bump. Haiku. Out of scope: changing bridle's land check or release.js.
