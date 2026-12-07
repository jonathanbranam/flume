+++
id = "fl-natq"
title = "CLI tests time out at 5s under load (agent, daemon, handover, layers, roadmap suites)"
kind = "fix"
state = "planned"
created_at = "2026-12-07T19:05:54.980Z"
updated_at = "2026-12-07T19:11:34.165951061Z"
created_by = "external:orchestrator"
watchers = ["external:orchestrator"]
ticket = "natq"
+++

docs/tickets/open/cli-tests-time-natq.md

## Thread

### note · external:orchestrator · 2026-12-07T19:06:00.730Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-07T19:11:34.165Z
Planned by orchestrator. Start right after fl-cdea lands (same test files); it is biting landings (fl-twyb's first land failed on these timeouts at load ~24), so it goes ahead of other new work. Haiku, tests only, no bump.
