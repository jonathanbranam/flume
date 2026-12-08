---
id: fl-z257
title: flume serve prints its version before the address
kind: feature
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-08T14:31:37Z
---

## The ask

When `flume serve` starts, print flume's version line (as `flume --version` prints it) before the line with the address, so the human sees which flume the daemon runs.

## Design

- `flume serve` prints, on standard output, first the line `flume --version` prints (release and
  commit), then the address line as today.
- Update the spec requirement for serve (design/specs/cli.md, "print one line stating the
  address") and the scenarios that read the address from the first line (e.g. s-a4db and the one
  near line 196) to read it from the second; update anything else that parses serve's first line
  (tests, scripts, docs).

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "small request: I'd like flume serve to output the
version string as well before the URL is printed."
