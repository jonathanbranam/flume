+++
id = "fl-c64j"
title = "Handover show is read-only: viewing a note no longer marks it read; only the launch that feeds it to the agent does"
kind = "fix"
state = "integrated"
created_at = "2026-12-06T16:37:47.006Z"
updated_at = "2026-12-06T17:01:38.474789769Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:show-readonly",
]
branch = "bridle/show-readonly"
commit = "2464f21a8d18381a816752725a5fdfd3b5e6b6a7"
summary = """
`flume agent handover show` is read-only. It prints the note as stored (its front matter's read line says whether and when it was read) and changes nothing: no commit, no mark. Only a launch that feeds the note to a new session (unchanged, fl-b6z4) or `flume agent handover mark read` sets read.

Where: src/daemon/server.ts adds GET /api/agents/{name}/handover (200 with the note, 404 with no note, 422 for bad front matter, no commit); show in src/cli/handover.ts uses it. The launch path (POST .../read with unread_only) is unchanged in src/cli/agent.ts.

Choices: the "already read at" stderr line is dropped (the read line in the printed note already shows the state, and a state line on stdout would break piping). The write refusal changed from "Read it before replacing it: flume agent handover show" to "Read it (flume agent handover show), then mark it read before replacing it (flume agent handover mark read)", because show no longer unblocks a write. Version 0.0.8 (main was 0.0.7 at landing prep). Specs: design/specs/agent.md (r-a4df, r-7fd2, s-5987) and api.md (r-691d, s-212d); docs/help/usage.md; tests in test/handover.test.ts, with 15 s timeouts on the two tests that now make more daemon calls.

Caveat: under host load (about 20 on 14 cores) one run of the suite hit 5 s timeouts in unrelated tests; a re-run was green (333 passed). The last-full-test-count file was absent, so the count band was not compared."""
ticket = "c64j"
+++

docs/tickets/open/handover-show-ro-c64j.md

## Thread

### note · external:aide · 2026-12-06T16:37:47.059Z
Readied by the aide: a fix the human asked for (quote in Discussion). Left out: show --consume (YAGNI), recorded under 'Not in this ticket'.

### note · external:aide · 2026-12-06T16:37:47.081Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T16:46:26.439Z
Approved (human via aide m-0672), verbatim: "I think the agent here is correct. Please make a ticket". This covers reversing fl-b6z4's 'any first read marks the note read'. Model: Haiku or small Sonnet (manager's call).

### note · external:orchestrator · 2026-12-06T16:53:25.436Z
From orchestrator: fl-c64j planned and queued (approval quote on thread; Haiku or small Sonnet). Start it.

### note · agent:show-readonly · 2026-12-06T17:01:09.224Z
built: ccd99712345d2ae479aba2a627bd512ae02e3fd8 (branch bridle/show-readonly)

### note · agent:show-readonly · 2026-12-06T17:01:22.806Z
done: fl-c64j handover show is read-only (GET note, no commit; launch and mark read unchanged; write refusal now says read, then mark read; version 0.0.8; spec, usage and tests updated); ccd99712345d2ae479aba2a627bd512ae02e3fd8 is the merged tip (main merged in, main still 0.0.7). just check exit 0, 333 tests passed (18 files). Caveat: one earlier run hit 5 s timeouts in unrelated tests at load ~20; re-run green. Test-count band not compared (no last-full-test-count file).

### note · agent:manager-1 · 2026-12-06T17:01:34.457Z
integrated: 2464f21a8d18381a816752725a5fdfd3b5e6b6a7 (branch bridle/show-readonly)

### note · agent:manager-1 · 2026-12-06T17:01:34.484Z
ticket file moved to docs/tickets/resolved/handover-show-ro-c64j.md

### note · agent:manager-1 · 2026-12-06T17:01:38.474Z
cleanup: removed agent show-readonly, origin branch bridle/show-readonly, branch bridle/show-readonly
