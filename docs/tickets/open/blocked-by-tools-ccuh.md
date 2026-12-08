---
id: fl-ccuh
title: "blocked-by: list what a task blocks, warn on close, say it is not enforced"
kind: feature
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-a8cq]
---

## The ask

blocked-by is a real field but hard to use: nothing lists what a task blocks without --json | jq, closing a blocker leaves its dependents' blocked_by stale with no warning, and nothing says flume doesn't enforce it. Agents wrote dependencies as prose instead. Make the field the obvious tool.
