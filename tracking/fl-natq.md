+++
id = "fl-natq"
title = "CLI tests time out at 5s under load (agent, daemon, handover, layers, roadmap suites)"
kind = "fix"
state = "integrated"
created_at = "2026-12-07T19:05:54.980Z"
updated_at = "2026-12-07T19:29:34.837003538Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:test-timeouts",
]
branch = "bridle/test-timeouts"
commit = "0520da07ec0f32e5519bd45120e04c7c0b153888"
summary = "Every test suite now gets a 30 s timeout from one place, vitest.config.ts (testTimeout), instead of the per-suite 30_000 copies fl-wh4c added to task-cli and about 40 other calls across test/. pack-install keeps its explicit 60 s. Cost: a hung test reports after 30 s instead of 5 s. Only tests changed; no version bump. Check: just check exit 0, 405 tests passed, on 4813b43."
ticket = "natq"
+++

docs/tickets/open/cli-tests-time-natq.md

## Thread

### note · external:orchestrator · 2026-12-07T19:06:00.730Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-07T19:11:34.165Z
Planned by orchestrator. Start right after fl-cdea lands (same test files); it is biting landings (fl-twyb's first land failed on these timeouts at load ~24), so it goes ahead of other new work. Haiku, tests only, no bump.

### note · agent:test-timeouts · 2026-12-07T19:29:14.896Z
built: 4813b43d9617536cd04be906a4bd6283462eb219 (branch bridle/test-timeouts)

### note · agent:test-timeouts · 2026-12-07T19:29:16.736Z
done: fl-natq; commit 4813b43d9617536cd04be906a4bd6283462eb219; just check exit 0; 405 tests passed in 24 files. One 30 s testTimeout in new vitest.config.ts replaces the per-suite copies; CHANGELOG line added under Internal; main merged in and re-checked.

### note · agent:manager-1 · 2026-12-07T19:29:30.872Z
integrated: 0520da07ec0f32e5519bd45120e04c7c0b153888 (branch bridle/test-timeouts)

### note · agent:manager-1 · 2026-12-07T19:29:30.883Z
ticket file moved to docs/tickets/resolved/cli-tests-time-natq.md

### note · agent:manager-1 · 2026-12-07T19:29:34.837Z
cleanup: removed agent test-timeouts, origin branch bridle/test-timeouts, branch bridle/test-timeouts
