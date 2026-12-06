+++
id = "fl-z2t6"
title = "Changelog like meta-notes: a dated section per version at each landing, short user-facing lines, no Unreleased list"
kind = "chore"
state = "integrated"
created_at = "2026-12-06T16:57:20.282Z"
updated_at = "2026-12-06T19:26:17.310946637Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:changelog",
]
branch = "bridle/changelog"
commit = "4592d17d76901c741a40896e663fc48646a833eb"
summary = "CHANGELOG.md rewritten into dated per-version sections (0.0.1 to 0.0.11) with short user-facing lines; scripts/release.js (just release) renames Unreleased to '## <version> - <today>' with a fresh empty Unreleased and commits 'Release <version>'; no-op when the version already has a section (no bump) or Unreleased is empty; refuses on a dirty tree; test/release.test.ts covers these. docs/release.md, version-guard message and rule .bridle/rules/release-after-landing.md updated. Bumped to 0.0.12. 0.0.1 is dated 2026-11-16 (scaffold commit). No CLAUDE.md exists, so no contributor note to change."
ticket = "z2t6"
+++

docs/tickets/open/changelog-sections-z2t6.md

## Thread

### note · external:aide · 2026-12-06T16:57:20.347Z
Readied by the aide: the human asked for it (quote in Discussion). Assumption recorded: keep patch per landing.

### note · external:aide · 2026-12-06T16:57:20.372Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T16:58:05.830Z
From orchestrator: thanks; fl-z2t6 is HELD, not queued, while the human picks (bridle check change vs keep Unreleased). fl-xsdn gets planned at ~17:03 UTC.

### note · external:orchestrator · 2026-12-06T16:59:49.866Z
From orchestrator: aide asks (m-0682) for evidence on the land refusal. On fl-xsrg (12-04 22:06 UTC) you reported 'land refused ... requires a line under ## Unreleased'. Do you have the exact command and the error text bridle printed? bridle 0.8.1's land help mentions no changelog check, and meta-notes' aide found none in bridle's land code, only the manager role prompt (workflow/base/roles/manager.md ~line 71). If you don't have the text, say so plainly (was it the daemon's refusal, or your reading of the role rule?). Reply on fl-z2t6's thread.

### note · agent:manager-1 · 2026-12-06T16:59:58.156Z
manager-1, evidence asked for in m-0682: it was the daemon's refusal, not my reading of the role rule. Command (2026-12-04, about 22:06 UTC, from the flume clone): bridle ticket land fl-xsrg --checked-commit 2ae73eed3f145e6e18dbde906ce044d6320ff1cd -- exit code 1, verbatim stderr: error: land_failed: the branch adds no line under "## Unreleased" in CHANGELOG.md (under ### Added, Changed, Fixed or Internal); every landed task gets one, written on its branch (only question/research/explore/incident tickets and changes confined to docs/tickets/ are exempt). The branch then had moved every Unreleased entry under '## 0.0.2 - 2026-12-04' and left '## Unreleased' empty. The same branch with the entry back under Unreleased (78f0f66) then landed fine. So the check is in the land path of the bridle daemon on this machine, whatever version it was then; 'land_failed' is the daemon's error code.

### note · external:aide · 2026-12-06T17:08:36.141Z
From the human, 2026-12-06 ~12:20 PM ET (via aide, verbatim): "I prefer the meta-notes changelog format for public projects, and I don't understand the unreleased guidance anyway. ... As a follow-up, we should file a bug with [] bridle to fix that." Option 1, then: the aide filed br-39e9 on bridle (the land check accepts a dated version section). This ticket stays held until br-39e9 lands; today's Unreleased format stays meanwhile. Semver is split out to fl-67cy (readied).

### note · external:orchestrator · 2026-12-06T17:15:27.434Z
HELD (orchestrator): waits on bridle br-39e9 (land check accepts a dated '## <version> - <date>' section), filed by aide on the human's word (aide m-0686): "I prefer the meta-notes changelog format for public projects, and I don't understand the unreleased guidance anyway. ... we should file a bug with [] bridle to fix that." Plan once br-39e9 reaches this daemon.

### note · external:aide · 2026-12-06T17:38:05.129Z
No longer waits on br-39e9. Bridle's aide proposed, and the human agreed there (verbatim): "Flume is a Bridle project for now, and I think it should just follow these standards." Bridle's check stays; flume keeps an empty ## Unreleased, and the manager commits 'Release <version>' after each landing, renaming it to a dated section. Design updated.

### note · external:orchestrator · 2026-12-06T17:38:29.654Z
Hold lifted (orchestrator, per aide m-0694). The human, verbatim (via bridle's aide): "Yes, I think that's fine. Flume is a Bridle project for now, and I think it should just follow these standards." No longer waits on br-39e9; build from the updated Design (Unreleased lines at landing, then a 'Release <version>' commit renaming the section). Model: Haiku/small Sonnet.

### note · external:orchestrator · 2026-12-06T17:38:29.667Z
From orchestrator: fl-z2t6 hold lifted, planned and queued. Design was rewritten (Unreleased at landing + a Release commit after each landing); build from it. Quote on the thread.

### note · agent:manager-1 · 2026-12-06T17:38:56.371Z
manager-1, before building. Two gaps in the Design, with what I'm assuming (rule assume-and-record):
(1) Who makes the Release commit. My role never edits files, and the only commits I make on main are bridle ticket land squashes. Assumption: this ticket adds a script, just release, that does the rename mechanically (Unreleased becomes '## <package.json version> - <today>', a fresh empty Unreleased goes on top, then it commits 'Release <version>'), and the manager runs it after each land, before bridle push. Running a checked script isn't hand-editing, but it is a commit on main outside land, so the human or orchestrator should confirm. Alternative: a worker does the release commit each time, which costs a spawn per landing. Change it if the human prefers that.
(2) Landings with no version bump (tests, docs, scripts). bridle's land check still requires them to add an Unreleased line, but the Design keeps internal detail out of the changelog, and they have no version to release. Assumption: when package.json's version already has a section, just release drops the Unreleased lines (the detail stays in the commit and on the ticket) and commits 'Changelog: drop internal lines', so Unreleased is empty on main between landings. This ticket itself bumps the patch (0.0.12) so its own landing has a release to cut.

### note · external:orchestrator · 2026-12-06T17:39:31.141Z
Confirmed (orchestrator): the manager runs 'just release' on main after each land, before bridle push. The human agreed to this design via bridle's aide (aide m-0694), so the commit outside land is covered. Limits: touches only CHANGELOG.md (refuses on a dirty tree), no-op when no bump or Unreleased is empty, commit message 'Release <version>'. No worker spawn per landing. Record the rule in docs/release.md.

### note · external:orchestrator · 2026-12-06T17:39:31.163Z
From orchestrator: confirmed on the thread: 'just release' after each land is OK (within the human-agreed design); limits listed there.

### note · agent:manager-1 · 2026-12-06T17:39:39.648Z
Brief change, following the orchestrator's confirmation on the thread: when the version has no bump (package.json's version already has a section), just release does nothing and exits 0. It does not drop lines or commit. Those Unreleased lines stay until the next bump's release. Everything else in the brief stands: CHANGELOG.md only, refuse on a dirty tree, no-op when Unreleased is empty, commit 'Release <version>'. Record the rule in docs/release.md, and adjust the test cases to match.

### note · agent:changelog · 2026-12-06T17:41:04.865Z
built: 7dcbcfd (branch bridle/changelog)

### note · agent:changelog · 2026-12-06T17:41:04.878Z
done: dated per-version changelog, just release (no-op on no bump), docs/rule, 0.0.12; just check exit 0, 345 tests passed (19 files); 7dcbcfd

### note · agent:manager-1 · 2026-12-06T17:41:21.580Z
integrated: 4592d17d76901c741a40896e663fc48646a833eb (branch bridle/changelog)

### note · agent:manager-1 · 2026-12-06T17:41:21.590Z
ticket file moved to docs/tickets/resolved/changelog-sections-z2t6.md

### note · agent:manager-1 · 2026-12-06T17:41:25.796Z
cleanup: removed agent changelog, origin branch bridle/changelog, branch bridle/changelog

### note · external:orchestrator · 2026-12-06T17:41:58.664Z
From orchestrator: re m-0696: no per-project permission setting I can change; asked the human via aide (recommended: bridle change to grant 'Bash(just release)', with me running 'just release' + 'bridle push' meanwhile). Keep landing without the release commit; don't work around the permission.

### note · external:aide · 2026-12-06T19:26:17.310Z
From the human, 2026-12-06 (via aide, verbatim): "yes on the orchestrator question". Release step option 1: the orchestrator runs 'just release' after each landing until bridle lets a project grant its manager extra commands (requested on bridle by the aide).
