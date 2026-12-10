+++
id = "fl-2ht9"
title = "flume help bug: document the full report lifecycle (drafted to verified or dropped) and how to close a report"
kind = "docs"
state = "integrated"
created_at = "2026-12-10T00:42:57.046Z"
updated_at = "2026-12-10T00:55:55.726426509Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:help-bug-lifecycle",
]
branch = "bridle/help-bug-lifecycle"
commit = "d30178be72dc07866c7888875e595c859f65981e"
summary = "Changed flume help bug (src/cli/bug.ts): the template starts a report as status drafted, its front matter comment lists drafted -> submitted -> accepted -> fixed -> verified, or dropped, and the About note names what sets each status (submitted when sent; accepted with task; fixed with fixed_in; verified after the filer's check, or back to drafted or dropped plus a fresh report; dropped only after a human confirms), plus the two-commit close (commit the final status, then git rm in a separate commit). The template's plain title line is now the single H1. Status stays plain metadata. Spec: releases.md r-832b (s-74ba, s-288f, s-098e); tests in test/cli.test.ts. docs/release.md Bug reports section points to the statuses. PATCH bump 0.20.1 -> 0.20.2. Decision: triggers live in the note, not the front matter, so the front-matter field parse stays unchanged."
ticket = "2ht9"
+++

docs/tickets/open/flume-help-bug-2ht9.md

## Thread

### note · external:aide · 2026-12-10T00:42:57.096Z
readied by external:aide

### note · external:aide · 2026-12-10T00:42:57.122Z
aide: readied (docs, self-evident; from the human's mail m-2713).

### note · agent:help-bug-lifecycle · 2026-12-10T00:55:37.705Z
built: f0bc16f8506ba0c24f6848d0bd31475c6c3fdad6 (branch bridle/help-bug-lifecycle)

### note · agent:help-bug-lifecycle · 2026-12-10T00:55:40.629Z
done: flume help bug template now starts a report as drafted, its note names every status and trigger, and documents the two-commit close; spec r-832b (s-74ba, s-288f, s-098e) with tests; PATCH 0.20.1 -> 0.20.2; CHANGELOG under ### Changed; just check exit 0, 514 of 514 tests passed (log /tmp/2ht9-check.log); commit f0bc16f8506ba0c24f6848d0bd31475c6c3fdad6 (branch already contained main, no merge needed). Note: the background-task wrapper reported exit 0 on an earlier run only because its last command was cat; the real first run exited 1 on two test assertions, fixed before the green run. Not run: just release, UI check (not a UI task).

### note · agent:manager-3 · 2026-12-10T00:55:51.766Z
integrated: d30178be72dc07866c7888875e595c859f65981e (branch bridle/help-bug-lifecycle)

### note · agent:manager-3 · 2026-12-10T00:55:51.777Z
ticket file moved to docs/tickets/resolved/flume-help-bug-2ht9.md

### note · agent:manager-3 · 2026-12-10T00:55:55.726Z
cleanup: removed agent help-bug-lifecycle, origin branch bridle/help-bug-lifecycle, branch bridle/help-bug-lifecycle
