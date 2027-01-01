---
id: fl-b3zk
title: Names and IDs for acceptance tests, provenance and architecture items
kind: arch-revision
created: 2026-12-30
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-srst, fl-z6gj]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task aaz4.

## The ask

Give acceptance tests, provenance entries and architecture items a title and a lasting ID, as intent items have, so each can be referred to, traced to the others, and retired by itself. Today only intent items have IDs: an intent's acceptance tests are one unnamed bullet, its provenance is an unnumbered list, and the architecture has none.

What the human asked for: names for acceptance tests, with several allowed per intent; and separate provenance entries under one intent, so that one can be retired and not the other. Whether architecture items get IDs too is their open question.

This changes the project rules intent-as-we-build and ticket-layout and builds on fl-srst. Not designed yet. fl-z6gj is the first ticket to try the form on.

The human, 2026-12-30 (to the aide, verbatim): "Also update the acceptance test, and our acceptance test should have names. There could be multiple tests for each intent. I think they should have some sort of a title, an ID, or a name.

I'm also interested in architecture, whether we should have IDs or names for architecture and Providence items as well. For these things, I kind of want them to keep some sense of traceability and reference between them. If an intent has multiple separate provenances, they should be either numbered or have an ID or something, so we can retire one of them and not the other."
