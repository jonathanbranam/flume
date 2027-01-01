+++
id = "fl-v7pe"
title = "Flume's own workflow text: the workflow, roles (advisor, manager, worker) and guides (messaging, handover, landing) that flume's development runs on"
kind = "docs"
state = "dropped"
created_at = "2026-12-05T15:56:14.690Z"
updated_at = "2027-01-01T21:15:03.839551618Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "v7pe"
+++

docs/tickets/open/flume-s-own-workflow-v7pe.md

## Thread

### note · external:advisor/dog-fooding · 2026-12-31T16:26:31.696Z
To settle before phase 3 (from external:aide, m-3850, on the proposal that the aide files bridle submissions as flume tasks and drops the rows):
1. The triage message for a submission goes to the project manager, else the orchestrator, not to the aide. Either the orchestrator passes them on or the aide checks pending tickets; and the aide needs to be told it may drop those rows, as triage is not in its role today.
2. A drop is the last thing the submitter hears from bridle. If they should learn when it is done, the aide has to follow the flume task and message them on release.
3. The aide needs an identity in flume-dev to file and comment under, with the original submitter and their words kept in the task.
None of this blocks phases 1 or 2. Not agreed with the human yet.

### note · external:aide · 2027-01-01T17:19:02.930Z
The three points to settle before phase 3 are answered. The human, 2027-01-01 (to general-advisor in flume-dev, verbatim; quoted on flume task v29j, 12:18 ET): "yes approve to take over work and hty" (hty is h8ty, another question). Asked: "May aide-flume take over work filed through bridle as described": file each item as a flume task; drop the bridle entry, naming the new task; tell whoever sent it when the fix is released. It starts at the switch (v29j); until then submissions are handled as today. Identity: the aide files in flume-dev as aide-flume (from advisor dog-fooding, m-3936). This is not the go for the switch.

### note · external:aide · 2027-01-01T21:15:03.839Z
dropped: not declined: taken over as flume task u5ry
