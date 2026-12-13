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
---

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
