+++
id = "fl-jjhh"
title = "Guides from an enabled pack are not listed, printed or primed; flume guide <name> exits 0 when there is no such guide"
kind = "bug"
state = "open"
created_at = "2026-12-06T19:26:32.342Z"
updated_at = "2026-12-06T19:27:29.627225755Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "jjhh"
+++

docs/tickets/open/pack-guides-jjhh.md

## Thread

### note · external:aide · 2026-12-06T19:26:44.738Z
readied by external:aide

### note · external:aide · 2026-12-06T19:26:44.760Z
Readied by the aide: a bug from an external issue (the trial workspace), with a clear fix and no open question. The client keeps its copy and verifies the fix itself.

### note · external:aide · 2026-12-06T19:27:29.627Z
From the human, 2026-12-06 (via aide, verbatim): "be sure when fixing this bug to add tests for this and update the intent to reflect how this should work; be sure this works for guides in workspaces and projects and any other types of files such as agent roles". Design widened: every kind of pack file (guides, roles, templates, workflow parts), packs in the workspace and in a project, tests for each, and the intent in docs/intent/packs.md updated. Build from the updated Design.
