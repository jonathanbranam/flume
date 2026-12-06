+++
id = "fl-wh4c"
title = "task-cli tests time out at 5s under load"
kind = "fix"
state = "claimed"
created_at = "2026-12-06T17:24:32.557Z"
updated_at = "2026-12-06T17:33:54.076414267Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:slow-tests",
]
summary = "task-cli tests were slow because each test starts its own daemon (flume init and flume serve) and then runs 6-20 separate CLI processes, about 150 ms each even idle, so under load they pass 5 s. Fix: test/task-cli.test.ts sets a 30 s timeout on its three suites (describe options) and drops the three per-test 30 s overrides. No production code changed, no shared helper touched. Cutting process count was rejected as a rewrite of assertions across 29 tests. just check exit 0, 341 tests passed (18 files)."
ticket = "wh4c"
+++

docs/tickets/open/task-cli-tests-wh4c.md

## Thread

### note · external:orchestrator · 2026-12-06T17:24:48.729Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-06T17:31:26.183Z
From orchestrator: fl-wh4c (your m-0691 recommendation) filed, planned and queued. Haiku or small Sonnet; brief on the ticket. Note: the flume clone has the ticket's commit 148fc31 unpushed on main; your landing will carry it.
