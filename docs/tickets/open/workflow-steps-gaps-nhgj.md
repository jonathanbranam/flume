---
id: fl-nhgj
title: "Workflow steps, two small gaps: flume check on a folder with no workflow.md, and flume --help on enforcement"
kind: fix
created: 2026-12-30
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-3x9c]
---

## The ask

Two small gaps left by fl-3x9c (workflow steps, 0.39.0), found by the orchestrator while verifying the release:

1. `flume check` says nothing about a workflow folder that has no workflow.md in any layer, for example one that holds only workflow.yaml or instructions/. Flume does not take it as a workflow, so the user's files are silently ignored.
2. `flume --help` still says the workflow is "plain text agents are given, which flume does not enforce". That is no longer true of a workflow with steps.
