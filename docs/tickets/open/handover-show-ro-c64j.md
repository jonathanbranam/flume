---
id: fl-c64j
title: "Handover show is read-only: viewing a note no longer marks it read; only the launch that feeds it to the agent does"
kind: fix
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-b6z4, fl-3ubu]
---

## The ask

`flume agent handover show` prints the note and marks it read, so anyone who looks at a note (the agent checking its own note, or the human) quietly uses it up, and the next launch starts without it. Nothing errors; the context is just lost. Make `show` read-only. A note becomes read only when a launch feeds it into the new session (as today). `mark read|unread` stays for manual control.
