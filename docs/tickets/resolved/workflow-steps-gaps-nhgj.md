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
resolved: 2026-12-30T23:13:55Z
---

## The ask

Two small gaps left by fl-3x9c (workflow steps, 0.39.0), found by the orchestrator while verifying the release:

1. `flume check` says nothing about a workflow folder that has no workflow.md in any layer, for example one that holds only workflow.yaml or instructions/. Flume does not take it as a workflow, so the user's files are silently ignored.
2. `flume --help` still says the workflow is "plain text agents are given, which flume does not enforce". That is no longer true of a workflow with steps.

## Design

- `flume check` reports a folder workflows/NAME, in the workspace, a project or a pack in use, when no layer, the base included, has a workflow.md for NAME. The message names the folder and says that a workflow needs a workflow.md. A folder that only overlays part of a workflow from a lower layer is not reported.
- `flume --help` says that agents are given the workflow as text, and that where the workflow declares steps, flume takes a task through them. Keep it to a sentence.
- The spec changes with it: layers.md for the check, and cli.md if it states the help text.

Not in this ticket: the standard workflow's own text, "flume does not enforce it", stays: standard has no steps.

---

## Intent

None. It completes what fl-3x9c built.

---

## Discussion (for reference, not authoritative)

The orchestrator, 2026-12-30 (m-3769, to the advisor): "Two small things I noticed, no tickets filed, your call". Filed on the advisor's judgement, not on the human's word.
