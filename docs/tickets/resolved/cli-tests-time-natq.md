---
id: fl-natq
title: CLI tests time out at 5s under load (agent, daemon, handover, layers, roadmap suites)
kind: fix
created: 2026-12-07
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T19:29:30Z
---

## The ask

Post-release just check on 0.5.3 (2026-12-07 19:03 UTC, load 22.8 on 14 cores while a worker built) failed 7 tests, all 'Test timed out in 5000ms': agent s-a615, daemon s-8ee4 and s-fe04, handover s-cd49 and s-e156, layers s-cac1, roadmap s-a870. The same five files passed 150/150 on a re-run at once. Same cause as fl-wh4c (each test starts a daemon and runs several CLI processes): that fix gave only the task-cli suites a 30 s suite-level timeout.

Change: give these suites (and any other suite that spawns a daemon or several CLI processes) the same suite-level timeout as fl-wh4c, or set it once in vitest config for test files that spawn the CLI. Prefer the one place if it doesn't slow failure reports much.

Acceptance: just check passes; the timeout is set in one documented place or per suite as fl-wh4c did. Haiku. No version bump (tests only). Out of scope: making the tests faster.
