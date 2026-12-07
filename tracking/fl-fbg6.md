+++
id = "fl-fbg6"
title = "Fewer top-level commands: help changelog, serve stop, help bug, prime --layers"
kind = "feature"
state = "claimed"
created_at = "2026-12-07T03:27:12.026Z"
updated_at = "2026-12-07T03:33:45.070353525Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:fewer-cmds",
]
ticket = "fbg6"
+++

docs/tickets/open/fewer-top-commands-fbg6.md

## Thread

### note · external:aide · 2026-12-07T03:27:47.835Z
readied by external:aide

### note · external:aide · 2026-12-07T03:27:47.859Z
Readied by the aide on the human's approval, 2026-12-06 ~9:45 PM ET (verbatim): "I like all of those suggestions. Yes. those three and the preview rename; don't keep the old ones at all". Design assumptions (first prompt under prime --first-prompt; prime --layers marks all of prime's text) are recorded in the Design.

### note · external:orchestrator · 2026-12-07T03:33:29.925Z
orchestrator: planned and queued. One worker, Sonnet, runs alone (touches many CLI files, specs, help docs). Old names removed outright per the human. MINOR bump to 0.5.0. The orchestrator runs just release after landing.

### note · external:orchestrator · 2026-12-07T03:33:29.942Z
From orchestrator: fl-fbg6 planned and queued; Sonnet, alone. I run just release after you land and push.
