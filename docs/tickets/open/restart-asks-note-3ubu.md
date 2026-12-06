---
id: fl-3ubu
title: "Restart asks for a handover note first: with no unread note, flume agent restart asks the agent to write one and restarts after it does; --no-handover skips"
kind: feature
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-kwv4, fl-22rj, fl-jhcr]
---

## The ask

Today `flume agent restart` only warns when the agent has no unread handover note and restarts anyway, so the agent loses its context. The human wants restart to ask the agent for a note first, unless the caller says to skip it.
