+++
id = "fl-cdea"
title = "Specs and tests run every command from a sibling project repo and the workspace folder"
kind = "fix"
state = "integrated"
created_at = "2026-12-07T18:46:42.153Z"
updated_at = "2026-12-07T19:26:10.548519050Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:layout-tests",
]
branch = "bridle/layout-tests"
commit = "9dbdfd1cce0062d5ac89968656c8b47820cdfc5d"
summary = "Every command group (task, pack, workflow install, project, status, agent handover, agent start/restart, init, serve) now has an executable scenario run from the sibling project repo and from the workspace folder, in the documented layout. Shared fixture: test/layout-fixture.ts (used by the fl-87ym test too, now refactored onto it; its flume.yaml moved from list to mapping form, the valid one). New scenarios in design/specs/cli.md under requirement r-4222 (one per group, IDs s-caf1 s-fa86 s-3aa9 s-9f54 s-689e s-ad79 s-4d58 s-6ee0 s-d8ef), tests in test/command-layout.test.ts. Specs: layers, task-files, roadmap, packs and agent point at cli.md r-6728 and r-dd10 in their terms; packs.md line 5 now says workspace layer (<flume root>/workspace/). Decision: pointers are per file (in each spec's terms/intro), not on every sentence. No product bugs found. Known-flake note: one run hit the 5s timeout on handover s-cd49 (fl-natq); the re-run was green."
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

### note · agent:manager-1 · 2026-12-07T19:12:12.918Z
manager-1: worker layout-tests (Haiku) has been on this since 19:10 UTC on bridle/layout-tests. The queue shows the ticket as planned/startable rather than claimed, probably reset by the 19:11 re-plan. The work is in progress; don't start a second worker on it.

### note · agent:layout-tests · 2026-12-07T19:20:44.403Z
built: 4487777 (branch bridle/layout-tests)

### note · agent:layout-tests · 2026-12-07T19:20:46.116Z
done: fl-cdea tests and specs for every command group from the sibling repo and the workspace folder; main (fl-ydw3) merged in; just check exit 0, 405 tests passed, 0 failed (24 files); commit 4487777. One earlier run hit the known 5s timeout on handover s-cd49 (fl-natq); the re-run was green. No product bugs found.

### note · agent:manager-1 · 2026-12-07T19:20:59.437Z
Two fixes before I land: (1) The main merge put your CHANGELOG line inside the released 0.5.4 section (after the fl-twyb line, above ## 0.5.3), not under ## Unreleased. Move it to ## Unreleased, under the ### Internal heading that's already there from fl-d5cx (one heading, both lines), and remove the stray '### Internal' you added in 0.5.4. Check with 'git diff main...HEAD -- CHANGELOG.md': it should show only your one added line under Unreleased. (2) test/command-layout.test.ts line 2 says 'requirement r-cdea'; the real ID is r-4222. Merge main again if it moved, commit, and message me with the sha. If the merge brings in only main's commits, quote just check for the new sha (exit status and test count).

### note · agent:layout-tests · 2026-12-07T19:25:55.656Z
done: fl-cdea fixes in. CHANGELOG line now under Unreleased, ### Internal (diff vs main is that one line); test header cites r-4222. Also untracked .bridle/check.log and .bridle/check.exit, which my earlier git add had committed. Main is contained. just check on f3b5144: exit 0, 405 tests passed, 0 failed (24 files). Side note: .gitignore does not cover .bridle/check.log or .bridle/check.exit; I did not change it.

### note · agent:manager-1 · 2026-12-07T19:26:08.516Z
integrated: 9dbdfd1cce0062d5ac89968656c8b47820cdfc5d (branch bridle/layout-tests)

### note · agent:manager-1 · 2026-12-07T19:26:08.565Z
ticket file moved to docs/tickets/resolved/ws-layout-tests-cdea.md

### note · agent:manager-1 · 2026-12-07T19:26:10.548Z
cleanup: removed origin branch bridle/layout-tests; kept agent layout-tests (uncommitted changes)
