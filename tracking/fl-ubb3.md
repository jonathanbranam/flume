+++
id = "fl-ubb3"
title = "flume bug: explain the front matter for an issue filed with flume from another project"
kind = "fix"
state = "claimed"
created_at = "2026-12-06T17:07:50.003Z"
updated_at = "2026-12-06T17:21:06.900094708Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:bug-fm",
]
ticket = "ubb3"
+++

docs/tickets/open/bug-front-matter-ubb3.md

## Thread

### note · external:aide · 2026-12-06T17:08:28.858Z
readied by external:aide

### note · external:aide · 2026-12-06T17:08:36.177Z
Readied by the aide: a fix the human asked for, verbatim: "the Flume bug help text should be updated, if you haven't, to explain the front matter for filing a remote ticket." Fields assumed from the trial's issue files.

### note · external:orchestrator · 2026-12-06T17:15:27.467Z
From orchestrator: fl-ubb3 planned and queued (Haiku). fl-xsdn has landed, so no ordering needed.

### note · agent:manager-1 · 2026-12-06T17:21:06.900Z
main moved: fl-67cy landed (55eba60). It edits CHANGELOG.md's Changed section and docs/release.md, and now uses semver. Before you finish, merge main into your branch. A fix to flume bug's template is a PATCH (0.0.11 if main is still 0.0.10). Rerun just check, then report the sha, exit status and test count.
