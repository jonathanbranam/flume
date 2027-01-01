---
id: fl-7933
title: "Web UI: a login, before or soon after it is reached over Tailscale"
kind: feature
created: 2026-12-21
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-yatv]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: taken over by flume task htdj.

## The ask

A login for flume's web UI, so that reaching it over Tailscale (fl-yatv) is kept relatively secure. Wanted soon after the read-only document pages; not designed yet.

## Design

Not designed yet. Known: today the daemon has no login and trusts anything that reaches localhost; the CLI and agents must keep working without one. Bridle's gateway uses a password (an argon2 hash in its settings) for comparison.

## Discussion (for reference, not authoritative)

The human, 2026-12-21 (to the aide, verbatim), on the document pages: "Read-only for now is completely fine, but, yes, we'll need to add login sometime soon just to keep things relatively secure."
