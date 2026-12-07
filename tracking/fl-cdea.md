+++
id = "fl-cdea"
title = "Specs and tests run every command from a sibling project repo and the workspace folder"
kind = "fix"
state = "planned"
created_at = "2026-12-07T18:46:42.153Z"
updated_at = "2026-12-07T18:54:53.782570219Z"
created_by = "external:advisor"
watchers = ["external:advisor"]
ticket = "cdea"
+++

docs/tickets/open/ws-layout-tests-cdea.md

## Thread

### note · external:aide · 2026-12-07T18:47:26.552Z
readied by external:aide

### note · external:aide · 2026-12-07T18:47:26.575Z
Readied by the aide (bug/fix, rule ready-without-asking); found by the advisor's audit fl-xxrv, which the human asked for on 2026-12-07.

### note · external:orchestrator · 2026-12-07T18:54:53.782Z
Planned by orchestrator, tier 3, blocked by fl-m5j7 and fl-twyb (tests and specs cover their behaviour; reuses fl-87ym's fixture test/root-from-any-folder.test.ts). Start only after both merge. Haiku is enough unless tests turn up real bugs (then report them, don't fix in this ticket). Version: no bump if only tests/specs change.
