---
id: fl-wh4c
title: task-cli tests time out at 5s under load
kind: fix
created: 2026-12-06
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-06T17:34:12Z
---

## The ask

Tests in `task-cli.test.ts` time out at vitest's 5s default when the machine is loaded with parallel workers. Seen three times on 2026-12-06: worker semver (fl-67cy) saw 2-3 time out at load ~15-17; worker bug-fm (fl-ubb3) saw it twice at load ~12. Reruns passed. Reported by manager-1 (m-0690, m-0691).

Make them reliable under load: find why they are slow (likely spawning the CLI per test) and speed them up, or raise the timeout for that file only if speeding up isn't simple.

## Acceptance

- `just check` green.
- The slow tests named in the commit, and why they were slow.

## Model and scope

Haiku or small Sonnet. Only task-cli.test.ts (and a shared test helper if the cause is there). Not a global timeout change.

Rule: the human, 2026-10-11, on flaky tests: file a ticket and schedule it after features.
