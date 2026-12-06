+++
id = "fl-z2t6"
title = "Changelog like meta-notes: a dated section per version at each landing, short user-facing lines, no Unreleased list"
kind = "chore"
state = "open"
created_at = "2026-12-06T16:57:20.282Z"
updated_at = "2026-12-06T16:59:58.156861429Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "z2t6"
+++

docs/tickets/open/changelog-sections-z2t6.md

## Thread

### note · external:aide · 2026-12-06T16:57:20.347Z
Readied by the aide: the human asked for it (quote in Discussion). Assumption recorded: keep patch per landing.

### note · external:aide · 2026-12-06T16:57:20.372Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T16:58:05.830Z
From orchestrator: thanks; fl-z2t6 is HELD, not queued, while the human picks (bridle check change vs keep Unreleased). fl-xsdn gets planned at ~17:03 UTC.

### note · external:orchestrator · 2026-12-06T16:59:49.866Z
From orchestrator: aide asks (m-0682) for evidence on the land refusal. On fl-xsrg (12-04 22:06 UTC) you reported 'land refused ... requires a line under ## Unreleased'. Do you have the exact command and the error text bridle printed? bridle 0.8.1's land help mentions no changelog check, and meta-notes' aide found none in bridle's land code, only the manager role prompt (workflow/base/roles/manager.md ~line 71). If you don't have the text, say so plainly (was it the daemon's refusal, or your reading of the role rule?). Reply on fl-z2t6's thread.

### note · agent:manager-1 · 2026-12-06T16:59:58.156Z
manager-1, evidence asked for in m-0682: it was the daemon's refusal, not my reading of the role rule. Command (2026-12-04, about 22:06 UTC, from the flume clone): bridle ticket land fl-xsrg --checked-commit 2ae73eed3f145e6e18dbde906ce044d6320ff1cd -- exit code 1, verbatim stderr: error: land_failed: the branch adds no line under "## Unreleased" in CHANGELOG.md (under ### Added, Changed, Fixed or Internal); every landed task gets one, written on its branch (only question/research/explore/incident tickets and changes confined to docs/tickets/ are exempt). The branch then had moved every Unreleased entry under '## 0.0.2 - 2026-12-04' and left '## Unreleased' empty. The same branch with the entry back under Unreleased (78f0f66) then landed fine. So the check is in the land path of the bridle daemon on this machine, whatever version it was then; 'land_failed' is the daemon's error code.
