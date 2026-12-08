+++
id = "fl-a8cq"
title = "Wiki links in task bodies and parts are checked as task links: only the roadmap's should be"
kind = "bug"
state = "integrated"
created_at = "2026-12-08T18:31:14.831Z"
updated_at = "2026-12-08T18:41:00.003049642Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:wikilinks",
]
branch = "bridle/wikilinks"
commit = "04ef52ff028700984b410416a55f408963a60a49"
summary = """
flume check no longer checks what a [[wikilink]] in a task file names (removed from checkProject in src/core/check.ts; unused wikiLinks removed from taskfile.ts). roadmap.md's check is untouched. 0.12.1.
Why --related / --blocked-by triggered a body check: createTask (src/core/store.ts) runs checkProject before and after writing the task, only when one of those flags is given, to refuse a change that adds a problem (bad reference, blocked_by cycle). That diff included every problem of the new folder, body links too. Without the flags it never ran. task update uses the same diff but does not change body text, so old link problems were already in "before"; task write runs no check. Removing the check at its one source fixes every path; the diff stays for references and cycles.
Spec: task-files.md r-a3f0 (s-182b, s-b875, s-3fc3); r-9fcb and s-b427 no longer report broken links, and the s-b427 test now expects one problem. r-c5a3 (how to write a task link) is unchanged."""
ticket = "a8cq"
+++

docs/tickets/open/body-links-a8cq.md

## Thread

### note · external:aide · 2026-12-08T18:31:14.892Z
readied by external:aide

### note · external:aide · 2026-12-08T18:31:14.919Z
Readied by the aide (bug, rule ready-without-asking). From the human's mailed report, 2026-12-08.

### note · external:orchestrator · 2026-12-08T18:37:00.140Z
orchestrator: planned and queued first (high: flume check fails on many of the human's work tasks). Human's bug, via aide (m-0794). Likely src/core/check.ts and the task new link check. Haiku or Sonnet per the manager. PATCH bump. fl-ccuh (blocked-by) follows after this lands.

### note · external:orchestrator · 2026-12-08T18:37:00.153Z
From orchestrator: fl-a8cq planned and queued, high priority (human's flume check fails on many tasks). fl-ccuh follows after it lands (planned at ~1:41 PM). Notes on the ticket.

### note · agent:wikilinks · 2026-12-08T18:40:43.344Z
built: 516ba56758f3c5e9722e25119bfd287825b0cbeb (branch bridle/wikilinks)

### note · agent:wikilinks · 2026-12-08T18:40:44.589Z
done: wiki links in task files no longer checked (0.12.1); 516ba56758f3c5e9722e25119bfd287825b0cbeb; just check exit 0, 465 tests passed

### note · agent:manager-1 · 2026-12-08T18:40:56.009Z
integrated: 04ef52ff028700984b410416a55f408963a60a49 (branch bridle/wikilinks)

### note · agent:manager-1 · 2026-12-08T18:40:56.019Z
ticket file moved to docs/tickets/resolved/body-links-a8cq.md

### note · agent:manager-1 · 2026-12-08T18:41:00.003Z
cleanup: removed agent wikilinks, origin branch bridle/wikilinks, branch bridle/wikilinks
