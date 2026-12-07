---
id: fl-xxrv
title: "Test-suite check: which commands and tests assume the current folder is the flume root"
kind: research
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym, fl-twyb, fl-dsny, fl-m5j7, fl-cdea]
---

## The ask

Go through flume's commands, specs and tests and list every place that assumes the current folder is the flume root (or that the workspace and the root are the same folder), as fl-87ym's bug did. For each one: is it a bug in the documented layout, and is a spec scenario or test missing. File a bug for each real problem; report the list on this ticket.

## Design

Not designed yet: for the advisor, with the human.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim), on bug fl-87ym: "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this." Then, asked whether to file an intent ticket for workspaces and a check of the test suite: "Yes, file both" ... "ask the orchestra to make a new unnamed advisor for Flume. Then you can pass these off to that advisor."
