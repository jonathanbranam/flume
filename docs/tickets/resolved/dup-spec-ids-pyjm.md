---
id: fl-pyjm
title: Duplicate spec scenario IDs s-5c03 and s-1d02 (cli.md and packs.md)
kind: fix
created: 2026-12-06
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-jjhh, fl-j4dn]
resolved: 2026-12-06T19:47:45Z
---

## The ask

design/specs/cli.md and design/specs/packs.md both use scenario IDs s-5c03 and s-1d02 (found by the fl-jjhh worker). Give the packs.md copies fresh IDs (bridle spec id), update design/specs/.ids and any references, and run just check. Model: Haiku. Docs only; no code change. Out of scope: any other spec edits.
