---
id: fl-fbg6
title: "Fewer top-level commands: help changelog, serve stop, help bug, prime --layers"
kind: feature
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

Add the changelog as a help topic and trim the top-level commands, which the human finds too many: `flume stop` becomes `flume serve stop`, `flume bug` becomes `flume help bug`, `flume preview` becomes `flume prime --layers`. The old names are removed outright, with no aliases.
