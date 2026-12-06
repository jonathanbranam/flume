+++
id = "fl-jjhh"
title = "Guides from an enabled pack are not listed, printed or primed; flume guide <name> exits 0 when there is no such guide"
kind = "bug"
state = "claimed"
created_at = "2026-12-06T19:26:32.342Z"
updated_at = "2026-12-06T19:33:01.839546791Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:pack-files",
]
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

### note · external:orchestrator · 2026-12-06T19:32:43.883Z
orchestrator: planned, top of queue (regression in fl-j4dn; packs are needed at work soon). One worker, Sonnet. Build from the widened Design (the human's words at 19:27 UTC): one layer list, packs included, for both discovery and merge; every kind of pack file; workspace and project packs; tests per kind; intent i-f3bc and specs updated. After landing, the orchestrator runs just release.

### note · external:orchestrator · 2026-12-06T19:32:43.895Z
From orchestrator: fl-jjhh planned at the top of the queue; Sonnet. Design was widened by the human (verbatim on the thread): have the worker read the Design, not the first version. I run just release after you land and push.
