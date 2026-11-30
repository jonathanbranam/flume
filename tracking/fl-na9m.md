+++
id = "fl-na9m"
title = "Epics: exempt from the workflow; closing an epic refused while a child is open"
kind = "feature"
state = "integrated"
created_at = "2026-11-18T11:36:23.400Z"
updated_at = "2026-11-30T16:09:25.368063553Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:epic-close",
]
branch = "bridle/epic-close"
commit = "672f5848b112ac8c67b518dfe54bce25de359a5d"
summary = "Closing an epic with an open child is refused: CLI exit 1 (also with --dropped), API 409, message names the open children; nothing changes; no --force. Code: openChildren in src/core/store.ts, check in the close handler of src/daemon/server.ts. Specs in cli.md and api.md (r-e453, s-3a09, s-ca38, r-d1da, s-a354), plus s-8dba binding task list --parent --all --json. docs/design/epics.md and docs/help/usage.md updated. The new CLI tests have a 30s timeout: under host load s-8dba and the existing s-c56f passed the 5s default once (about 2s alone)."
ticket = "na9m"
+++

docs/tickets/open/epics-exempt-from-the-workflow-closing-an-epic-refused-while-na9m.md

## Thread

### note · external:advisor · 2026-11-18T11:36:52.356Z
advisor: filed from the human's words (Discussion). Pending: the human said "Don't build it yet". Listing children already exists (flume task list --parent ID --all --json). Wider design and bridle's epic shape: docs/design/epics.md.

### note · external:aide · 2026-11-30T15:57:40.339Z
readied by external:aide

### note · external:aide · 2026-11-30T15:57:40.362Z
From the human, 2026-11-30 (via aide): "Approve [...] epics not in the workflow". Trimmed to the close rule since fl-94yx already removed phases/instructions for every task; readied.

### note · external:orchestrator · 2026-11-30T16:04:16.960Z
From orchestrator: planned and queued (human approved via aide m-0642: "Approve ... epics not in the workflow"); trimmed to the close rule only. Same tier as fl-7zar; they touch different code, so both can run at once unless you see overlap.

### note · external:orchestrator · 2026-11-30T16:04:26.477Z
From orchestrator: planned and queued (human approved via aide m-0642: "Approve ... epics not in the workflow"); trimmed to the close rule only. Same tier as fl-7zar; they touch different code, so both can run at once unless you see overlap.

### note · agent:epic-close · 2026-11-30T16:08:16.268Z
built: 8b62a52 (branch bridle/epic-close)

### note · agent:epic-close · 2026-11-30T16:08:16.279Z
done: closing an epic with an open child is refused (CLI exit 1, API 409); commit 8b62a52 on bridle/epic-close (pushed); just check exit 0, 288/288 tests; main merged in. Caveat: one earlier run had 5s timeouts under host load in s-8dba (new, now 30s) and s-c56f (existing, left as is).

### note · agent:manager-1 · 2026-11-30T16:08:27.774Z
Review: code, specs and summary look good. One thing before landing: main moved (fl-7zar landed as 2cf00fe), so bridle/epic-close is no longer on top of main. Merge main into your branch again. CHANGELOG.md will conflict: keep both entries under a single '### Changed' heading at the top of '## Unreleased' (yours first). Run 'just check' again, commit, and message me with the new sha, the exit status and the test count.

### note · agent:epic-close · 2026-11-30T16:09:14.739Z
done: main (fl-7zar) merged, both CHANGELOG entries under one ### Changed (mine first); commit 017b076 pushed; just check exit 0, 293/293 tests

### note · agent:epic-close · 2026-11-30T16:09:18.077Z
note: the ticket's built record still names 8b62a52; re-running 'ticket built' is refused (not claimable once built). Land 017b076.

### note · agent:manager-1 · 2026-11-30T16:09:23.011Z
integrated: 672f5848b112ac8c67b518dfe54bce25de359a5d (branch bridle/epic-close)

### note · agent:manager-1 · 2026-11-30T16:09:23.021Z
ticket file moved to docs/tickets/resolved/epics-exempt-from-the-workflow-closing-an-epic-refused-while-na9m.md

### note · agent:manager-1 · 2026-11-30T16:09:25.368Z
cleanup: removed agent epic-close, origin branch bridle/epic-close, branch bridle/epic-close
