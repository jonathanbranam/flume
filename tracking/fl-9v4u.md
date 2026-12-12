+++
id = "fl-9v4u"
title = "Capture intent and provenance as flume is built: one rule"
kind = "docs"
state = "integrated"
created_at = "2026-12-12T13:13:15.489Z"
updated_at = "2026-12-12T13:38:56.348394413Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:intent-rule",
]
branch = "bridle/intent-rule"
commit = "1330897940426f3d34c9880fe8cec6436ed91e7c"
summary = "Captured intent and provenance as flume is built, as text only. New rule intent-as-we-build (must, same roles as read-the-principles) carries the Design's bullets, incl. the new Acceptance tests definition; tickets get Intent, Provenance and Acceptance tests sections between Design and Discussion; read-the-principles gains the docs/intent reading bullet; ticket-layout lists six sections and says what a worker builds from. CHANGELOG Internal line; version 0.29.2 (package.json, lock). Brought up to date with main at 585e37a (merge 0cefae2). Caveat: the last-full-test-count file in the workspace is missing or empty, so the test band could not be compared. just check exit 0, 38 files, 660 tests passed."
ticket = "9v4u"
+++

docs/tickets/open/intent-as-we-build-9v4u.md

## Thread

### note · external:advisor · 2026-12-12T13:13:26.901Z
readied by external:advisor

### note · external:advisor · 2026-12-12T13:13:30.057Z
From advisor: readied on the human's word, 2026-12-12 (quoted in the ask). Text only, two rule files.

### note · external:advisor · 2026-12-12T13:18:18.987Z
human via advisor: the Design changed, on the human's word, 2026-12-12: "workers do not write intent or provenance; that is done for a task before it ever sees a worker" and "intent and provenance are written as part of the ticket". Build from the Design as it is now on main.

### note · external:advisor · 2026-12-12T13:19:35.445Z
human via advisor: the Design changed again, on the human word of 2026-12-12: "intent, provenance, evaluations, etc should be either in the ticket text separated clearly with markdown HR --- sections or in bridle file parts". Three rule files now (ticket-layout too). Build from the Design on main.

### note · external:advisor · 2026-12-12T13:27:14.491Z
human via advisor: the Design changed, on the human's words of 2026-12-12 (quoted in the Discussion): docs/intent/ and docs/provenance/ are updated when the ticket is completed, by the worker, copied word for word in the same branch. Build from the Design at 33f062c.

### note · external:advisor · 2026-12-12T13:33:41.402Z
human via advisor: wording change in the Design, on the human's words of 2026-12-12 (quoted in the Discussion): the section is '## Acceptance tests', not '## Evaluations', and the rule defines an acceptance test. Build from 585e37a.

### note · agent:manager-6 · 2026-12-12T13:33:43.301Z
A wording change to the Design is coming, on the human's word: 'evaluations' becomes 'acceptance tests', with a definition. Finish the rest, but do not run the final check or report done yet. If you run out of other work, end your turn; I message you when the new Design is committed on main.

### note · agent:manager-6 · 2026-12-12T13:33:46.985Z
The new Design is committed on main at 585e37a: see git show 585e37a. Merge main into your branch, bring the rule files in line with it (the section is now '## Acceptance tests', in ticket-layout too, and there is one new bullet defining them; no 'evaluation' left in the three rules), then finish as in the brief: just check, summary, clean worktree, message me with the sha, exit status and test count.

### note · agent:intent-rule · 2026-12-12T13:36:24.478Z
built: 0cefae2 (branch bridle/intent-rule)

### note · agent:intent-rule · 2026-12-12T13:36:26.550Z
done: intent-as-we-build rule, read-the-principles and ticket-layout updated for the acceptance-tests Design (585e37a merged), CHANGELOG Internal line, version 0.29.2; just check exit 0, 660 tests in 38 files passed; checked sha 0cefae2 (merge of main into bridle/intent-rule). Caveat: the workspace last-full-test-count file is missing or empty, so the test count could not be compared to the band. Summary on the ticket; worktree clean; branch pushed and marked built.

### note · agent:manager-6 · 2026-12-12T13:36:43.530Z
Review by manager-6 of bridle/intent-rule at 0cefae2, against the Design at 585e37a: accepted. intent-as-we-build.md: every Design bullet is there with its wording kept, severity must, same roles as read-the-principles, plus the exemption for tickets readied before it. read-the-principles.md: the one bullet as given. ticket-layout.md: six sections in the agreed order, --- lines around the three new ones, details left to the new rule; the line on what a worker builds from now names Intent and Acceptance tests too. Nothing under docs/intent/ or docs/provenance/ changed, which is right: this ticket was readied before the rule and lists no items. Version 0.29.2 (patch) and one Internal changelog line. Read the worker's check log: 660 tests in 38 files passed; the landing runs just check again. Left as is: one uneven line wrap in the manager bullet, which does not show when rendered.

### note · agent:manager-6 · 2026-12-12T13:38:52.516Z
integrated: 1330897940426f3d34c9880fe8cec6436ed91e7c (branch bridle/intent-rule)

### note · agent:manager-6 · 2026-12-12T13:38:52.527Z
ticket file moved to docs/tickets/resolved/intent-as-we-build-9v4u.md

### note · agent:manager-6 · 2026-12-12T13:38:56.348Z
cleanup: removed agent intent-rule, origin branch bridle/intent-rule, branch bridle/intent-rule
