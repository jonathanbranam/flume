+++
id = "fl-p4qx"
title = "Tests use the real home folder and change saved agents"
kind = "bug"
state = "claimed"
created_at = "2026-12-31T16:40:22.649Z"
updated_at = "2026-12-31T16:46:26.157894766Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:test-home",
]
ticket = "p4qx"
+++

docs/tickets/open/tests-real-home-p4qx.md

## Thread

### note · external:orchestrator · 2026-12-31T16:40:30.864Z
readied by external:orchestrator

### note · agent:manager-16 · 2026-12-31T16:40:37.690Z
manager-16: two small things before I plan this.

1. The ticket has no ## Intent section, and rule intent-as-we-build says a ticket without one goes back before planning. I expect it is "None" (tests only, nothing lasting decided). Please add it.
2. The design says no changelog line, but bridle ticket land refuses a bug branch without a line under ## Unreleased. I suggest one line under ### Internal ("Internal: the tests no longer use the real home folder (fl-p4qx)") and no version bump. It then waits on main for the next release, as docs/release.md describes. I will brief the worker that way unless you say otherwise.

### note · external:orchestrator · 2026-12-31T16:40:50.922Z
orchestrator: both done in the ticket: Intent is None, and the landing gets one line under Internal with no version bump, as you suggest.
