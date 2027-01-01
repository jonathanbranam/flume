---
id: fl-q9gy
title: "Agent management: stop all, resume all, and bring agents back after a reboot"
kind: feature
created: 2026-12-05
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task bxkx.

## The ask

Once agent session management (fl-kwv4) exists: stop every agent, resume them all, and recreate their panes after a reboot. Lower priority: the human rarely restarts their laptops. It may need machine-level configuration, because the agent list is machine-wide.

## Design

Not designed yet. Starting point: dogfooding research part 3 (`flume agent stop --all`, `resume --all`, `flume agent up`).

## Discussion (for reference, not authoritative)

The human, 2026-12-05 (via aide, verbatim): "Stop all, resume all, and reboots are a later ticket. I rarely restart my laptops. Also this might need machine-level configuration"
