---
id: fl-gk9s
title: List commands print a header row and aligned columns; --no-header; CLI intent and provenance
kind: feature
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-zc33, fl-cpcu]
---

## The ask

Every flume command that prints a list prints a header row and aligned columns by default, like `docker ps`, with `--no-header` to drop the header; `--json` stays the way to parse. Today lists are bare tab-separated rows, and an agent said "I don't know what these columns are". Record the decision in a new CLI intent with its provenance, and in the rule cli-json-output.
