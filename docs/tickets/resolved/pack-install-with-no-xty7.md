---
id: fl-xty7
title: "pack install with no path: add --json (rule cli-json-output)"
kind: fix
created: 2026-12-07
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-gk9s]
resolved: 2026-12-09T21:15:22Z
---

## The ask

Found by the fl-gk9s worker (via manager-1, 2026-12-07): `flume pack install <source>` with no path prints a list but has no `--json`, against rule cli-json-output (every list command offers --json). Add --json with the same records the text list shows; spec scenario and test. Model: Haiku/Sonnet small. Related: fl-gk9s.
