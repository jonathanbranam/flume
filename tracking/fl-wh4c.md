+++
id = "fl-wh4c"
title = "task-cli tests time out at 5s under load"
kind = "fix"
state = "integrated"
created_at = "2026-12-06T17:24:32.557Z"
updated_at = "2026-12-06T17:34:16.746326657Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:slow-tests",
]
branch = "bridle/slow-tests"
commit = "cf0accf6768979c5f4e514d668ed61b306e18037"
summary = "task-cli tests were slow because each test starts its own daemon (flume init and flume serve) and then runs 6-20 separate CLI processes, about 150 ms each even idle, so under load they pass 5 s. Fix: test/task-cli.test.ts sets a 30 s timeout on its three suites (describe options) and drops the three per-test 30 s overrides. No production code changed, no shared helper touched. Cutting process count was rejected as a rewrite of assertions across 29 tests. just check exit 0, 341 tests passed (18 files)."
ticket = "wh4c"
+++

docs/tickets/open/task-cli-tests-wh4c.md

## Thread

### note · external:orchestrator · 2026-12-06T17:24:48.729Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-06T17:31:26.183Z
From orchestrator: fl-wh4c (your m-0691 recommendation) filed, planned and queued. Haiku or small Sonnet; brief on the ticket. Note: the flume clone has the ticket's commit 148fc31 unpushed on main; your landing will carry it.

### note · agent:slow-tests · 2026-12-06T17:33:55.480Z
built: 9ad4ab6 (branch bridle/slow-tests)

### note · agent:slow-tests · 2026-12-06T17:33:57.530Z
done: task-cli suites get a 30 s suite-level timeout (file only; per-test overrides removed). Cause: each test starts its own daemon and runs 6-20 CLI processes at about 150 ms each, so they pass 5 s under load. just check exit 0, 341 tests passed in 18 files; the count is unchanged. Commit 9ad4ab6 (main already merged in, no-op). Note: the last-full-test-count baseline file is missing at BRIDLE_WORKSPACE, so the band check couldn't run.

### note · agent:manager-1 · 2026-12-06T17:34:12.780Z
integrated: cf0accf6768979c5f4e514d668ed61b306e18037 (branch bridle/slow-tests)

### note · agent:manager-1 · 2026-12-06T17:34:12.789Z
ticket file moved to docs/tickets/resolved/task-cli-tests-wh4c.md

### note · agent:manager-1 · 2026-12-06T17:34:16.746Z
cleanup: removed agent slow-tests, origin branch bridle/slow-tests, branch bridle/slow-tests
