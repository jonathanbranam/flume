---
id: fl-25q3
title: "Workflow handoff: flume starts or notifies whoever does the next step"
kind: feature
created: 2026-12-30
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-4kck]
related: [fl-4k35]
parent: fl-4k35
---

## The ask

Part 5 of fl-4k35 (workflow as config). When a task moves to a step someone else does, flume brings them in by itself: it notifies a running agent or starts one, as far as managing agents and notifications are switched on. Notifications have to be built first; they have no ticket yet.
