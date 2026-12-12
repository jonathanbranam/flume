---
id: fl-xwns
title: flume task new --assignee
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-12T03:20:38Z
---

## The ask

`flume task new` can set the assignee, so one command creates and assigns a task. Today it takes `task new` and then `task assign`, which is two commands and two commits per task.

## Design

- `flume task new "<title>" --assignee <name>`: the task is created already held by that name, in one commit. `human` is the human.
- The name follows the same rules as `flume task assign <id> <name>`, and an invalid one creates nothing.
- The printed output and `--json` are as now; `task show` and `task list` show the assignee.
- The cli spec, the API spec and `flume help tasks` change with it.

## Discussion (for reference, not authoritative)

From the kiln onboarding report, 2026-12-11, finding F7: importing 11 tasks made 11 create commits plus 11 assign commits.

The human, 2026-12-11 (to the advisor, verbatim): "F7 seems like a good choice to just do it."

Related discussion, not part of this ticket: whether a task has an owner as well as an assignee.
