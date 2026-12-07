---
id: fl-vdds
title: Show the running daemon's version and commit, and warn when it differs from the CLI's
kind: bug
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T02:13:36Z
---

## The ask

Filed from an external issue (the trial workspace, found in 0.3.1). Nothing shows which flume the running daemon (flume serve) is. After an update with the old daemon still running, daemon-served commands quietly behave like the old version: the trial and an agent took a stale daemon for a failed fix (fl-jjhh) and drafted a bug report against it. Show the daemon's version and commit in flume status, and warn when it differs from the CLI's.

## Design

- **The daemon reports its version.** It records its version and commit (the same `<version> (<commit>)` as `flume --version`) when it starts, and returns them from its status endpoint.
- **`flume status`** shows `version 0.3.1 (a8611d5e4974)` beside the address and root. `--json` adds `"version"` and `"commit"`.
- **The mismatch warning.** When a command talks to the daemon and the daemon's version or commit differs from the CLI's, it prints one line on stderr and carries on:
  `flume: the daemon runs 0.3.0 (5fc0f9031df8) but this flume is 0.3.1 (a8611d5e4974); restart flume serve (flume stop, then flume serve)`.
  - Stdout and exit codes don't change, so `--json` output stays clean.
  - Prime and agent text include the same line, so an agent sees it and tells the human, instead of reporting a bug against the wrong version.
- **`flume bug`** fills in the daemon's version too, when one is running: a `daemon:` field in the front matter beside `found_in`.
- **Specs and tests:**
  - `flume status` and `--json` show the version and commit.
  - The warning appears on a mismatch and doesn't appear on a match.
  - `flume bug` includes the daemon's version.
  - Update the CLI and API specs.

### Not in this ticket

- `flume help install` already says to restart the daemon after an update (`docs/help/install.md`, "Updating"). The issue asked for that; it is already there.
- Restarting the daemon automatically. The human runs `flume serve`.

## Discussion (for reference, not authoritative)

External issue, filed by the human's trial workspace: `~/work/flume-trial-work/trial-flume/docs/issues/daemon-version-not-shown.md` (found in 0.3.1). The human handed it over: "Got it; read the new bug from the trial: docs/issues/daemon-version-not-shown.md".

What happened: the trial pulled 0.3.1 while its `flume serve` (started 11:09 AM ET, before packs in 0.1.0) kept running. `flume guide` listed nothing, `flume guide vitest-worktrees` found nothing, and prime had no `<guides>`. An agent concluded the fix failed and drafted a bug report. After a restart, all three worked. The only clue was the port changing in `flume status`.

The issue's own suggestions: show version and commit in `flume status` and `--json`; warn on a mismatch; say to restart in `flume help install` (already there).

The client keeps its own copy and verifies the fix itself; the aide doesn't edit it.
