---
id: fl-n7wu
title: Tracked migrations, run once per workspace
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-rpz9, fl-5y6b]
---

## The ask

Flume keeps migrations apart from its main code, and each tasks repo records which ones it has had. A change of format or layout ships as one migration; the main code only knows the current form, from the same release on.
