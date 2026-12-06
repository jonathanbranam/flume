---
id: fl-2fde
title: "Role-specific agent settings, overridable per project: context limits, Remote Control and similar management settings"
kind: feature
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-22rj, fl-x95s, fl-kwv4]
---

## The ask

Today flume's agent management settings are workspace-wide (`.flume/config.yaml`): the context thresholds (fl-22rj) and Remote Control (fl-x95s). Long term, the human wants several of them set per role, with a project able to override them. Recorded as a future plan; not to be built yet.
