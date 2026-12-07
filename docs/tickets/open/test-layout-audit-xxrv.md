---
id: fl-xxrv
title: "Test-suite check: which commands and tests assume the current folder is the flume root"
kind: research
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym]
---

## The ask

Go through flume's commands, specs and tests and list every place that assumes the current folder is the flume root (or that the workspace and the root are the same folder), as fl-87ym's bug did. For each one: is it a bug in the documented layout, and is a spec scenario or test missing. File a bug for each real problem; report the list on this ticket.
