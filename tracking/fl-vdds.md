+++
id = "fl-vdds"
title = "Show the running daemon's version and commit, and warn when it differs from the CLI's"
kind = "bug"
state = "integrated"
created_at = "2026-12-07T02:03:59.670Z"
updated_at = "2026-12-07T02:13:40.526212056Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:daemon-version",
]
branch = "bridle/daemon-version"
commit = "86f965000d67d21a43869ad11e9f300181f2afb2"
summary = "The daemon records version and commit at start, returns them from /api/status (version, commit) and sends x-flume-version on every reply. The shared request helper (src/daemon/client.ts) compares it with the CLI's own once per process and prints the one-line warning on stderr; prime text holds it in a daemon_version_mismatch element. flume status and --json show version and commit; flume bug adds daemon: after found_in. Test seam: FLUME_TEST_CLI_VERSION (not in help). Specs updated in cli.md, api.md, releases.md. Version 0.4.0. Note: /api/status version changed from the combined string to the release number, with commit separate."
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

### note · agent:daemon-version · 2026-12-07T02:13:23.860Z
built: 3ddec89 (branch bridle/daemon-version)

### note · agent:daemon-version · 2026-12-07T02:13:23.875Z
done: daemon version/commit in status, mismatch warning, bug daemon field, 0.4.0; 3ddec89; just check exit 0, 378 tests passed

### note · agent:manager-1 · 2026-12-07T02:13:36.521Z
integrated: 86f965000d67d21a43869ad11e9f300181f2afb2 (branch bridle/daemon-version)

### note · agent:manager-1 · 2026-12-07T02:13:36.533Z
ticket file moved to docs/tickets/resolved/daemon-version-vdds.md

### note · agent:manager-1 · 2026-12-07T02:13:40.526Z
cleanup: removed agent daemon-version, origin branch bridle/daemon-version, branch bridle/daemon-version
