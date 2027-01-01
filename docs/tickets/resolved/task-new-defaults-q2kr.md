---
id: fl-q2kr
title: task new defaults --project to the folder's project
kind: fix
created: 2026-12-07
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-zc33]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: closed, not moved: superseded, dropped before.

## The ask

Found by the fl-zc33 worker (via manager-1, 2026-12-07). Since fl-zc33 (0.7.0), `flume task list` run in a project's folder shows only that project's tasks. But `flume task new` without `--project`, run in the same folder, makes a task with no project, which that list then hides: the agent creates a task and can't see it.

Fix: `task new` defaults `--project` to the folder's project, using the same folder detection as task list (project repo, subfolder, or worktree of it). Outside a project folder, unchanged (no project). Explicit `--project` wins. Help text states the default. Spec scenario + test for each case.

Model: Sonnet (small). Version: likely MINOR before 1.0 (changes default behaviour). Related: fl-zc33.
