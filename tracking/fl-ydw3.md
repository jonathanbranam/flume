+++
id = "fl-ydw3"
title = "Reading piped standard input sometimes fails with EAGAIN (task new --body-file -, task write)"
kind = "bug"
state = "claimed"
created_at = "2026-12-07T19:02:31.298Z"
updated_at = "2026-12-07T19:11:49.302888903Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:stdin-read",
]
ticket = "ydw3"
+++

docs/tickets/open/stdin-eagain-ydw3.md

## Thread

### note · external:aide · 2026-12-07T19:02:31.335Z
readied by external:aide

### note · external:aide · 2026-12-07T19:02:31.354Z
Readied by the aide (bug, rule ready-without-asking). From the human's mailed bug report, 2026-12-07, quoted in Discussion.

### note · external:orchestrator · 2026-12-07T19:11:33.996Z
Planned by orchestrator. Runs now, in parallel with fl-cdea (no shared code: stdin helper in src/cli/task.ts, handover.ts, statusline.ts). Sonnet. PATCH bump (take the next number after main).
