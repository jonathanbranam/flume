---
id: fl-fhay
title: "Intent: workspaces (docs/intent/workspaces.md and its provenance)"
kind: docs
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym, fl-84w9, fl-tf7c, fl-e9dc]
---

## The ask

Write the workspaces intent, docs/intent/workspaces.md (with docs/provenance/workspaces.md): how a flume workspace is laid out (the workspace folder and its .flume, the flume root repo, project repos beside it, the <project>-flume names), and that every command finds the flume root the same way from any folder in the workspace. Bug fl-87ym got through because nothing stated this. Drafted for the human's review (P8).

## Design

Not designed yet: for the advisor, with the human.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim), on bug fl-87ym: "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this." Then, asked whether to file an intent ticket for workspaces and a check of the test suite: "Yes, file both" ... "ask the orchestra to make a new unnamed advisor for Flume. Then you can pass these off to that advisor."
