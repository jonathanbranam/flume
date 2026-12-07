---
id: fl-ydw3
title: Reading piped standard input sometimes fails with EAGAIN (task new --body-file -, task write)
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

`flume task write <id> log` with text piped on standard input failed once in about 40 scripted calls: `cannot read standard input: EAGAIN: resource temporarily unavailable, read`, followed by the usage text. Read standard input reliably everywhere flume reads it, and report a read failure as an error, not a usage error.
