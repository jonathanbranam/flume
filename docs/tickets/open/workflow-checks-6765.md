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
---

## The ask

Part 2 of fl-4k35 (workflow as config). Where the workflow asks for it, a step does not end until the documents it must write are there and follow their templates. Flume makes the check itself, whoever finishes the step. The human can override.
