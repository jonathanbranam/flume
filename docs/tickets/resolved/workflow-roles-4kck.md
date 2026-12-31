---
id: fl-4kck
title: "Workflow roles: a step says who does it, and flume gets the agent ready for the human to start"
kind: feature
created: 2026-12-30
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-3x9c]
related: [fl-4k35]
parent: fl-4k35
resolved: 2026-12-31T16:28:02Z
---

## The ask

Part 4 of fl-4k35 (workflow as config). A step names its role and model. Flume stages the agent with the task assigned, and shows the human in one place which agents to start and what to type, and which running agents have a task waiting. A step gets a fresh agent unless the workflow says otherwise.

## Design

Not designed yet. The architecture agreed so far is on fl-4k35. Designed with the human after the part before it is in use.

---

## Intent

Approved by the human, 2026-12-30, on fl-4k35: i-0618, i-5981 and i-c8a1. Their text, provenance and acceptance tests are there; the
worker copies them from there, word for word.

---

## Discussion (for reference, not authoritative)

Split from fl-4k35 on the human's word, 2026-12-30 (to the advisor): "yes, that order works."
