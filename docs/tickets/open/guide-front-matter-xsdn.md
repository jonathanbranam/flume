---
id: fl-xsdn
title: "Guide front matter: document its fields in flume help, and clearer flume check messages for an empty block and a missing name"
kind: fix
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

Neither `flume help usage` nor `flume help setup` says which front matter a guide file (`guides/<name>.md`) needs. A trial project had to work it out one `flume check` error at a time, and two of those errors are misleading: an empty `---` block reports "front matter missing", and a missing `name` prints a raw JavaScript `undefined`. Document the fields with an example, and fix the two messages. Filed from an external issue (the trial workspace).
