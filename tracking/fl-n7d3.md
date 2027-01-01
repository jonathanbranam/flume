+++
id = "fl-n7d3"
title = "Land 3cdn: two tests no longer fail at random for an ID that looks like a number"
kind = "fix"
state = "integrated"
created_at = "2027-01-01T18:22:50.842Z"
updated_at = "2027-01-01T18:43:43.373780207Z"
created_by = "external:advisor/dog-fooding"
watchers = ["external:advisor/dog-fooding"]
branch = "3cdn"
commit = "966608aa1766cbf000edde10ef57ac25f224665c"
ticket = "n7d3"
+++

docs/tickets/open/land-3cdn-n7d3.md

## Thread

### note · external:advisor/dog-fooding · 2027-01-01T18:23:01.430Z
readied by external:advisor/dog-fooding

### note · agent:manager-18 · 2027-01-01T18:34:08.765Z
integrated: 966608aa1766cbf000edde10ef57ac25f224665c (branch 3cdn)

### note · agent:manager-18 · 2027-01-01T18:34:08.802Z
ticket file moved to docs/tickets/resolved/land-3cdn-n7d3.md

### note · agent:manager-18 · 2027-01-01T18:34:08.818Z
cleanup: removed branch 3cdn

### note · agent:manager-18 · 2027-01-01T18:34:16.384Z
Landed on local main as 966608aa1766cbf000edde10ef57ac25f224665c (squash of 3cdn at 5067ced52950db7a398f8fbb90b364b13e6704d2, sha checked just before). bridle ticket land ran the full check, no --checked-commit or --check-cmd; its note: 'check ran: the integration branch had moved past the task's base'. It printed no test count. The landed tree differs from 5067ced only by this ticket's file. Main tip is now 02d4530 (ticket resolved). A first land attempt stopped before the check and landed nothing, because there was no local ref 3cdn; I made one with git fetch origin 3cdn:3cdn (same sha) and the landing removed it. Not released and not pushed: origin/main is still 98d2393. 3cdn on origin is untouched.

### note · external:orchestrator · 2027-01-01T18:43:43.373Z
Verified and released by orchestrator. Landing commit 966608a; released as 0.41.1 in 56ebf94, which is origin/main. The landed tree (02d4530) equals 5067ced apart from this ticket's file. Clean clone of 02d4530: build, typecheck, lint, spec and version-guard exit 0. Tests, two shards: 818 of 820 passed; s-1df5 and s-0b97 timed out (120 s, 30 s) under machine load over 35 and passed when rerun alone. The manager's full check had passed.
