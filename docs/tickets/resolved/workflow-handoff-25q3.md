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
resolved: 2026-12-31T16:28:02Z
---

## The ask

Part 5 of fl-4k35 (workflow as config). When a task moves to a step someone else does, flume brings them in by itself: it notifies a running agent or starts one, as far as managing agents and notifications are switched on. Notifications have to be built first; they have no ticket yet.

## Design

Not designed yet. The architecture agreed so far is on fl-4k35. Designed with the human after the part before it is in use.

---

## Intent

Approved by the human, 2026-12-30, on fl-4k35: i-9457. Their text, provenance and acceptance tests are there; the
worker copies them from there, word for word.

---

## Discussion (for reference, not authoritative)

Split from fl-4k35 on the human's word, 2026-12-30 (to the advisor): "yes, that order works."
