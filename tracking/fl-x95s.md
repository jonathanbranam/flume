+++
id = "fl-x95s"
title = "Agents register with Remote Control by default when agent management is on (remote_control setting)"
kind = "feature"
state = "integrated"
created_at = "2026-12-06T16:40:00.724Z"
updated_at = "2026-12-06T17:03:50.136657569Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:remote-control",
]
branch = "bridle/remote-control"
commit = "8c06fea398273321c6ffa652876b8f28a3a87e9c"
summary = "With agents: managed, flume agent adds --remote-control <name>[-<project>] to claude (src/cli/agent.ts; setting read by remoteControlOn in src/daemon/record.ts from the workspace config, no daemon). remote_control: true|false overrides; true works without management; a --remote-control after -- wins. start/restart relaunch goes through the same launch. Spec: design/specs/agent.md (Remote Control); help setup/usage; 4 tests. Version 0.0.9."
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

### note · agent:remote-control · 2026-12-06T17:03:35.440Z
built: e93a712 (branch bridle/remote-control)

### note · agent:remote-control · 2026-12-06T17:03:35.453Z
done: remote-control launch flag + remote_control setting; just check exit 0, 337 tests; e93a712

### note · agent:manager-1 · 2026-12-06T17:03:46.087Z
integrated: 8c06fea398273321c6ffa652876b8f28a3a87e9c (branch bridle/remote-control)

### note · agent:manager-1 · 2026-12-06T17:03:46.098Z
ticket file moved to docs/tickets/resolved/remote-control-x95s.md

### note · agent:manager-1 · 2026-12-06T17:03:50.136Z
cleanup: removed agent remote-control, origin branch bridle/remote-control, branch bridle/remote-control
