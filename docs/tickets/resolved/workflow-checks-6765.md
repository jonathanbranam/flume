---
id: fl-6765
title: "Workflow checks: flume enforces a step's documents and their templates, and the human can override"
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

Part 2 of fl-4k35 (workflow as config). Where the workflow asks for it, a step does not end until the documents it must write are there and follow their templates. Flume makes the check itself, whoever finishes the step. The human can override.

## Design

Not designed yet. The architecture agreed so far is on fl-4k35. Designed with the human after the part before it is in use.

---

## Intent

Approved by the human, 2026-12-30, on fl-4k35: i-77c8 and i-3ef3. Their text, provenance and acceptance tests are there; the
worker copies them from there, word for word.

---

## Discussion (for reference, not authoritative)

Split from fl-4k35 on the human's word, 2026-12-30 (to the advisor): "yes, that order works."
