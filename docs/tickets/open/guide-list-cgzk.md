---
id: fl-cgzk
title: flume guide list says 'no guide list'; make it list, and say 'no guide named X'
kind: bug
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-fm4p]
---

## The ask

`flume guide list` prints `flume: no guide list`, which reads as "there is no command guide list" when it means "no guide named list". Every other group lists with `list` (task, agent, project, pack), so make `flume guide list` list the guides, and make the not-found error name the guide and say how to list them.
