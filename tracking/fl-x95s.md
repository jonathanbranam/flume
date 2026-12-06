+++
id = "fl-x95s"
title = "Agents register with Remote Control by default when agent management is on (remote_control setting)"
kind = "feature"
state = "claimed"
created_at = "2026-12-06T16:40:00.724Z"
updated_at = "2026-12-06T17:01:42.134495356Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:remote-control",
]
ticket = "x95s"
+++

docs/tickets/open/remote-control-x95s.md

## Thread

### note · external:aide · 2026-12-06T16:40:12.388Z
Readied by the aide: the human asked for this directly (quote in Discussion). Assumptions recorded in Design: the Remote Control name includes the project, and the setting defaults to true with management on.

### note · external:aide · 2026-12-06T16:40:12.410Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T16:46:26.461Z
Approved (human via aide m-0674), verbatim: "if agent management is on, every agent should be registered with remote control." Model: Sonnet. Runs in parallel with fl-c64j (different code).

### note · external:orchestrator · 2026-12-06T16:53:25.459Z
From orchestrator: fl-x95s planned and queued, same tier as fl-c64j; run in parallel. Sonnet.

### note · agent:manager-1 · 2026-12-06T17:01:42.134Z
Heads-up: main moved (fl-c64j landed as 0.0.8). Before you report, merge main and bump to 0.0.9 (package.json, package-lock.json, your CHANGELOG line).
