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
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task edfj.

## The ask

Today flume's agent management settings are workspace-wide (`.flume/config.yaml`): the context thresholds (fl-22rj) and Remote Control (fl-x95s). Long term, the human wants several of them set per role, with a project able to override them. Recorded as a future plan; not to be built yet.

## Design

Not designed yet; held as a future plan. Known so far:

- **Settings in scope:** the context notice, final notice and restart delay (fl-22rj) and Remote Control registration (fl-x95s). Others may join as management grows.
- **Layering:** a built-in default, then the workspace setting, then a per-role setting, then a project override. This follows the existing layer rules (`flume help usage`, "Changing the workflow").

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (via aide, verbatim): "Long term, several of these will become role-specific settings that can be overridden in a project. For example, the context limits will be role-specific, and whether they're registered in remote control or not would be role-specific. We should record that as a future plan, I guess. For now, I just want that, if agent management is on, every agent should be registered with remote control."

Earlier, on fl-22rj: "Generally in Bridle, I think I have it per role. In Flume, it would be something similar, but we could just keep it simple at the beginning and have one system-wide setting, and that would be like the default."
