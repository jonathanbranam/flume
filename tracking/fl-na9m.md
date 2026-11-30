+++
id = "fl-na9m"
title = "Epics: exempt from the workflow; closing an epic refused while a child is open"
kind = "feature"
state = "claimed"
created_at = "2026-11-18T11:36:23.400Z"
updated_at = "2026-11-30T16:04:42.375770461Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:epic-close",
]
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
