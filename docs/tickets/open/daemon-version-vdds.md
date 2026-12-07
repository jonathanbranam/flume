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
---

## The ask

Filed from an external issue (the trial workspace, found in 0.3.1). Nothing shows which flume the running daemon (flume serve) is. After an update with the old daemon still running, daemon-served commands quietly behave like the old version: the trial and an agent took a stale daemon for a failed fix (fl-jjhh) and drafted a bug report against it. Show the daemon's version and commit in flume status, and warn when it differs from the CLI's.
