---
id: fl-rnbb
title: Management off still types what was queued
kind: fix
created: 2026-12-14
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-upf5, fl-z6gj]
---

## The ask

Switching agent management off (`agents: managed` removed from `.flume/config.yaml`) does not stop typing the
daemon has already queued: a context notice waiting up to ten minutes for a turn to end, or the automatic
restart timer, still types into the pane until the daemon restarts. Off must mean off: check the setting again
right before any keys are typed, and drop the queued typing when it is off. Found by fl-upf5
(`docs/research/agent-notifications.md`, section 5).
