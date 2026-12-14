---
id: fl-rb2j
title: task claim and assign warn when a blocker is still open
kind: feature
created: 2026-12-14
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-ccuh]
---

## The ask

When someone claims or assigns a task whose blocked-by lists a task that is still open, flume says so, so the
agent does not start work that is waiting on something else. Resolved blockers are not mentioned, and
blocked-by is not changed.
