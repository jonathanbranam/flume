---
id: fl-ytzp
title: "Acceptance tests as a flume feature: stages, tools, and tasks that require a run"
kind: research
created: 2026-12-13
created_by: external:advisor/evalutions
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-39e9]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task hh7t.

## The ask

Longer term: support for acceptance tests in flume itself, so a project that uses flume can declare
its acceptance tests and have flume's workflow run them. This is separate from fl-39e9, which builds
acceptance tests for flume's own code, run while flume is developed under bridle.

What it would cover (from the discussion on fl-39e9):

- Each acceptance test declares when it runs (manual, commit, merge, release by opt-in, scheduled)
  and the tools it needs (claude, tmux, browser).
- A task can override these and require a particular run of acceptance tests: all of them or a
  subset.
- A significant release opts in to running the release-stage tests.

flume has few of these concepts today (stages of landing, releases, required runs); they are closer
to how bridle works. Not designed yet, and not to be built until fl-39e9 has shown what the tests
look like in practice.

## Discussion (for reference, not authoritative)

The human, 2026-12-13 (verbatim): "so, on a task, the task can specify somehow that it overrides
these settings and requires a particular run of acceptance tests (all of them or a subset) - this
can be a separate ticket to work on later but it's important for flume IMO;

I guess; hmmm... yeah flume doesn't have a lot of these concepts I was thinking of bridle how it
works more; so, this is something longer term.

Let's split this work up I think; I got ahead of myself.

There are several things here:

1. build some accpetance tests for flume now, on bridle
2. build the flume solution for acceptance tests ON FLUME itself (separate work)"

This ticket is item 2; fl-39e9 is item 1. The stage and tool ideas started on fl-39e9.
