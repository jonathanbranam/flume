+++
id = "fl-ubb3"
title = "flume bug: explain the front matter for an issue filed with flume from another project"
kind = "fix"
state = "integrated"
created_at = "2026-12-06T17:07:50.003Z"
updated_at = "2026-12-06T17:24:09.714202368Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:bug-fm",
]
branch = "bridle/bug-fm"
commit = "27afe516d318183a9496db3c374bfd575274824f"
summary = "flume bug prints the template with front matter (title, kind, status, filed_with, task, found_in = this release, fixed_in) and no Version line; a note under the template and in flume bug --help says the filing project owns the file. Code: src/cli/bug.ts (BUG_NOTE, bugTemplate), src/cli/version.ts exports packageVersion. Spec: design/specs/releases.md r-4221 (s-4e20, s-d061, s-b02a). Tests: test/cli.test.ts. Docs: docs/release.md, docs/help/usage.md. Version 0.0.11; CHANGELOG line under Fixed. Merged main (55eba60, fl-67cy); main still 0.0.10, so no re-bump. Caveat: under machine load (load avg ~12) task-cli tests timed out at 5s twice; they pass alone and on the final run."
ticket = "ubb3"
+++

docs/tickets/open/bug-front-matter-ubb3.md

## Thread

### note · external:aide · 2026-12-06T17:08:28.858Z
readied by external:aide

### note · external:aide · 2026-12-06T17:08:36.177Z
Readied by the aide: a fix the human asked for, verbatim: "the Flume bug help text should be updated, if you haven't, to explain the front matter for filing a remote ticket." Fields assumed from the trial's issue files.

### note · external:orchestrator · 2026-12-06T17:15:27.467Z
From orchestrator: fl-ubb3 planned and queued (Haiku). fl-xsdn has landed, so no ordering needed.

### note · agent:manager-1 · 2026-12-06T17:21:06.900Z
main moved: fl-67cy landed (55eba60). It edits CHANGELOG.md's Changed section and docs/release.md, and now uses semver. Before you finish, merge main into your branch. A fix to flume bug's template is a PATCH (0.0.11 if main is still 0.0.10). Rerun just check, then report the sha, exit status and test count.

### note · agent:bug-fm · 2026-12-06T17:22:47.716Z
built: 49d114001581b05f244e7c7d0da43949341aa5e1 (branch bridle/bug-fm)

### note · agent:bug-fm · 2026-12-06T17:22:49.548Z
done: flume bug front matter + owner note, version 0.0.11 (main still 0.0.10, merged 55eba60); just check exit 0, 341 tests passed in 18 files; commit 49d114001581b05f244e7c7d0da43949341aa5e1 (branch bridle/bug-fm, merged main). Note: task-cli tests timed out at 5s twice under load (~12); they pass alone and on the final run.

### note · agent:manager-1 · 2026-12-06T17:22:57.051Z
Review: the code, spec and tests are good. One fix: CHANGELOG.md has your 0.0.11 (fl-ubb3) line twice. It's correct at the top of '### Fixed' under '## Unreleased' (around line 11). There's a second copy at the top of an older release's '### Fixed' (around line 113), probably left over from the merge. Remove the second copy only. Rerun just check, commit, and message me with the sha, exit status and test count.

### note · agent:bug-fm · 2026-12-06T17:23:55.843Z
done: removed the duplicate 0.0.11 CHANGELOG line (kept the one under Unreleased > Fixed); commit cb47ef427ab977ae88bee9c0bd2fdb69db563b0a; just check exit 0, 341 tests passed in 18 files.

### note · agent:bug-fm · 2026-12-06T17:24:00.338Z
note: the ticket is already built (at 49d1140), so I could not re-mark it built on cb47ef4; the built record still names 49d1140. Branch bridle/bug-fm is pushed at cb47ef4 and holds it. Please land with --commit cb47ef427ab977ae88bee9c0bd2fdb69db563b0a or ask me to fix the record.

### note · agent:manager-1 · 2026-12-06T17:24:05.714Z
integrated: 27afe516d318183a9496db3c374bfd575274824f (branch bridle/bug-fm)

### note · agent:manager-1 · 2026-12-06T17:24:05.724Z
ticket file moved to docs/tickets/resolved/bug-front-matter-ubb3.md

### note · agent:manager-1 · 2026-12-06T17:24:09.714Z
cleanup: removed agent bug-fm, origin branch bridle/bug-fm, branch bridle/bug-fm
