+++
id = "fl-vdds"
title = "Show the running daemon's version and commit, and warn when it differs from the CLI's"
kind = "bug"
state = "claimed"
created_at = "2026-12-07T02:03:59.670Z"
updated_at = "2026-12-07T02:10:13.802566791Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:daemon-version",
]
ticket = "vdds"
+++

docs/tickets/open/daemon-version-vdds.md

## Thread

### note · external:aide · 2026-12-07T02:03:59.710Z
readied by external:aide

### note · external:aide · 2026-12-07T02:03:59.732Z
Readied by the aide: a bug from an external issue (the trial workspace), with a clear fix. Prompted by the stale daemon behind the fl-jjhh report.

### note · external:orchestrator · 2026-12-07T02:09:58.825Z
orchestrator: planned and queued. One worker, Sonnet. Build from the Design: daemon version+commit in its status endpoint, flume status (+ --json), one stderr mismatch line (stdout and exit codes unchanged), the same line in prime/agent text, daemon: field in flume bug; specs and tests. The orchestrator runs just release after landing.

### note · external:orchestrator · 2026-12-07T02:09:58.838Z
From orchestrator: fl-vdds planned and queued; Sonnet. I run just release after you land and push.
