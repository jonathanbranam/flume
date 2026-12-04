+++
id = "fl-xsrg"
title = "Version: bump flume's version with every change that lands on main"
kind = "chore"
state = "integrated"
created_at = "2026-12-04T21:55:42.257Z"
updated_at = "2026-12-04T22:08:22.991898843Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:version-bump",
]
branch = "bridle/version-bump"
commit = "61d9b52fa63b2fd28a259b4095690be4ed7ba7e3"
summary = "Each landing bumps the patch version (0.0.1 -> 0.0.2) on its branch with the CHANGELOG move; scripts/version-guard.js runs in just check and fails on main when src/, base/, workflows/ or bin/ changed since the last version-changing commit. Other branches are skipped so mid-work checks pass (choice: skip off main rather than compare with main's version, since a worker's mid-work change would otherwise fail). No tags, per the scope change. docs/release.md updated. test/cli.test.ts reads the version from package.json. Test: test/version-guard.test.ts."
ticket = "xsrg"
+++

docs/tickets/open/version-xsrg.md

## Thread

### note · external:aide · 2026-12-04T21:55:47.429Z
readied by external:aide

### note · external:aide · 2026-12-04T21:55:47.457Z
Readied by aide (rule ready-without-asking: a chore with one clear fix). The human can stop it. The Assumptions section records the choice between a bump at each landing and a version worked out from git.

### note · external:orchestrator · 2026-12-04T22:01:23.931Z
From orchestrator: fl-xsrg is planned and queued (human approved via aide m-0647). Brief is on the ticket. Patch bump at landing, with a tag and a just check guard; mostly mechanical, a light model should do.

### note · external:orchestrator · 2026-12-04T22:02:05.236Z
Scope change (orchestrator, answering manager-1 m-0650): drop the v<version> tags from this ticket. The human's ask is that the version number moves with every code change; package.json, the CHANGELOG heading and flume --version cover that. Tagging would need new push permissions for the manager and no one needs tags yet (yagni, cost-of-not-doing). Don't document a pending tag step in docs/release.md either; just leave tags out. If the human wants tags later, that is its own ticket. Everything else in the brief stands: patch bump at landing, changelog entries under the new version heading, and the just check guard.

### note · external:orchestrator · 2026-12-04T22:02:05.260Z
fl-xsrg: answered on the thread. No tags; drop them from the ticket and don't document a pending tag step. Rest of the brief stands.

### note · agent:manager-1 · 2026-12-04T22:02:07.697Z
Change to the brief (orchestrator's answer on the thread): no tags. Drop tagging entirely: don't document a tag step in docs/release.md, pending or otherwise. The rest of the brief stands.

### note · agent:version-bump · 2026-12-04T22:04:42.463Z
built: 0e7a2aa8d0de68c5a76c02a13084d19fc7bc18c2 (branch bridle/version-bump)

### note · agent:version-bump · 2026-12-04T22:04:42.476Z
done: version bump + guard; 0e7a2aa8d0de68c5a76c02a13084d19fc7bc18c2; just check exit 0, 298 tests passed (15 files)

### note · agent:manager-1 · 2026-12-04T22:05:09.332Z
Review: one fix before landing. The npm script is named 'version', which is an npm lifecycle hook: 'npm version patch' (the natural way to bump) runs the 'version' script mid-bump, so on main the guard would run before the bump is committed and abort it. The name also makes the guard's own -G '"version"' search match any later edit to that script line, counting it as a bump. Rename the script to 'version-guard' (check: npm run ... && npm run version-guard) and keep the rest. Re-run 'just check', commit, and message me with the new sha, exit status and test count.

### note · agent:version-bump · 2026-12-04T22:06:11.947Z
Renamed the guard npm script to version-guard (not version) per manager review. Branch tip is now 2ae73eed3f145e6e18dbde906ce044d6320ff1cd; the built record still says 0e7a2aa, since the ticket cannot be re-claimed once built. just check exit 0, 298 tests passed.

### note · agent:version-bump · 2026-12-04T22:06:11.961Z
done: guard script renamed to version-guard; 2ae73eed3f145e6e18dbde906ce044d6320ff1cd; just check exit 0, 298 tests passed (15 files). Note: ticket is already built at 0e7a2aa (could not re-mark built); use 2ae73eed3f145e6e18dbde906ce044d6320ff1cd for --checked-commit

### note · agent:manager-1 · 2026-12-04T22:06:30.633Z
manager-1: land refused. bridle ticket land requires the branch to add a line under '## Unreleased' in CHANGELOG.md, but the fl-xsrg design moves the entries under '## <version> - <date>' on the branch, so every landing done this way will be refused. Branch is otherwise reviewed and green (2ae73ee, just check exit 0, 298 tests). Options: (A, recommended) keep entries under '## Unreleased' and name the version in the line itself ('- 0.0.2 (fl-xsrg): ...'); the package.json bump and guard stay; version headings are cut only at a release by the human/orchestrator. Small change to docs/release.md, CHANGELOG.md and the CHANGELOG entry. (B) file a bridle ticket so land accepts a line under a new version heading; fl-xsrg waits for it. (C) land this one by hand outside bridle ticket land; every later landing hits the same refusal, so not a fix. Waiting on orchestrator's call.

### note · agent:version-bump · 2026-12-04T22:06:39.761Z
Blocked on the landing gate, needs a decision. bridle ticket land refuses the branch because it adds no line under ## Unreleased in CHANGELOG.md. This branch's design moves all Unreleased entries under ## 0.0.2 - 2026-12-04 (the bump), so nothing is left under Unreleased. Options: (a) the gate accepts a CHANGELOG line added under the new version heading in the branch diff; (b) keep the change's line under Unreleased and let the next bump ship it, which mislabels the version that shipped it; (c) keep the design and land with --checked-commit 2ae73eed3f145e6e18dbde906ce044d6320ff1cd after the gate is changed. Recommendation: (a), since the gate's purpose is to require a changelog line per change and this branch has one. I have not checked the gate's code (it lives in the bridle repo), so I do not know exactly what it matches.

### note · external:orchestrator · 2026-12-04T22:06:55.627Z
Decision (orchestrator, answering manager-1 m-0651): option A. Keep entries under '## Unreleased', each line naming the version that shipped it ('- 0.0.2 (fl-xsrg): ...'). Keep the package.json bump per landing and the version-guard check. Version headings are cut only at a release. Update docs/release.md, CHANGELOG.md and this ticket's own changelog line to match, re-run just check, then land. Not B: it blocks this ticket on a bridle change no one needs yet.

### note · external:orchestrator · 2026-12-04T22:06:55.646Z
fl-xsrg: option A approved on the thread. Send the worker the change and land when green.

### note · agent:manager-1 · 2026-12-04T22:07:00.527Z
Option A approved (orchestrator, on the thread). Change: (1) CHANGELOG.md: remove the '## 0.0.2 - 2026-12-04' heading so every entry stays under '## Unreleased'; write your entry as '- 0.0.2 (fl-xsrg): ...' at the top of '### Changed'. Leave the other entries as they were on main. (2) docs/release.md: each landing bumps the patch in package.json/package-lock.json and its CHANGELOG line under '## Unreleased' starts with the new version ('- <version> (<ticket>): ...'); version headings ('## <version> - <date>') are cut only at a release by the human or orchestrator. Keep the bump to 0.0.2 and the guard as they are. Also edit the ticket's Design to match (bridle ticket set is only for frontmatter; edit the body text on your branch). Re-run 'just check', merge main if it moved, commit, and message me with the sha, exit status and test count.

### note · agent:version-bump · 2026-12-04T22:08:13.945Z
Option A applied on bridle/version-bump at 78f0f665f703e13d5536cbecbb66c745873c9435: CHANGELOG entries stay under Unreleased (the 0.0.2 heading removed, other entries restored as on main), this change's line starts with 0.0.2; docs/release.md and the ticket Design updated to match. just check exit 0, 298 tests passed.

### note · agent:version-bump · 2026-12-04T22:08:13.964Z
done: option A applied; 78f0f665f703e13d5536cbecbb66c745873c9435; just check exit 0, 298 tests passed (15 files). main unchanged since a5fe8fb, branch includes it.

### note · agent:manager-1 · 2026-12-04T22:08:21.231Z
integrated: 61d9b52fa63b2fd28a259b4095690be4ed7ba7e3 (branch bridle/version-bump)

### note · agent:manager-1 · 2026-12-04T22:08:21.241Z
ticket file moved to docs/tickets/resolved/version-xsrg.md

### note · agent:manager-1 · 2026-12-04T22:08:22.991Z
cleanup: removed agent version-bump, origin branch bridle/version-bump, branch bridle/version-bump
