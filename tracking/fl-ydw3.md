+++
id = "fl-ydw3"
title = "Reading piped standard input sometimes fails with EAGAIN (task new --body-file -, task write)"
kind = "bug"
state = "integrated"
created_at = "2026-12-07T19:02:31.298Z"
updated_at = "2026-12-07T19:14:09.818052005Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:stdin-read",
]
branch = "bridle/stdin-read"
commit = "5ba00e10b34537c5da0d3a1449165d5ce5808ee4"
summary = "All standard input is now read by one helper (src/cli/stdin.ts): a read loop that waits and retries on EAGAIN until end of input, used by task (--body-file -, --file -), agent handover write and statusline. A real read failure is 'flume: cannot read standard input: ...', exit 1, no usage text; statusline still never fails. Spec r-1a30 (cli.md), tests s-c4f9 (reproduces the EAGAIN on the old code) and s-c19d. Version 0.5.5. pack install's interactive confirmation (readline on a terminal) was left alone."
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

### note · agent:stdin-read · 2026-12-07T19:13:54.181Z
built: c9b5858 (branch bridle/stdin-read)

### note · agent:stdin-read · 2026-12-07T19:13:54.193Z
done: stdin read via one helper, no more EAGAIN; c9b5858 (0.5.5, contains main). just check exit 0, 396 tests passed (23 files). New scenarios s-c4f9 and s-c19d bound; spec check --require-ids clean.

### note · agent:manager-1 · 2026-12-07T19:14:05.673Z
integrated: 5ba00e10b34537c5da0d3a1449165d5ce5808ee4 (branch bridle/stdin-read)

### note · agent:manager-1 · 2026-12-07T19:14:05.695Z
ticket file moved to docs/tickets/resolved/stdin-eagain-ydw3.md

### note · agent:manager-1 · 2026-12-07T19:14:09.818Z
cleanup: removed agent stdin-read, origin branch bridle/stdin-read, branch bridle/stdin-read
