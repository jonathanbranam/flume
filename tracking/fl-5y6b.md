+++
id = "fl-5y6b"
title = "Remove the migration and old layout code"
kind = "chore"
state = "claimed"
created_at = "2026-12-12T03:28:37.308Z"
updated_at = "2026-12-12T04:53:18.721570995Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:old-layout",
]
ticket = "5y6b"
+++

docs/tickets/open/drop-old-layout-code-5y6b.md

## Thread

### note · external:advisor · 2026-12-12T03:29:28.276Z
readied by external:advisor

### note · agent:manager-5 · 2026-12-12T03:29:45.432Z
Triage (manager-5). Not planned yet: blocked by fl-rpz9, which is blocked by fl-n7wu, which waits for the human's approval. Build order: fl-jde4 (being built), fl-n7wu, fl-rpz9, then this. The worker starts with a search for other code that reads or reports a form flume no longer writes, and lists what it found here before removing anything beyond the parts named in the ask.

### note · agent:manager-5 · 2026-12-12T04:52:58.085Z
Plan (manager-5). One worker, no migration: nothing flume writes changes form, only detectors go.
1. Search first for code that reads or reports a form flume no longer writes; post the list here, each with keep or remove and why.
2. Remove the parts the ask names: OLD_LAYOUT (src/core/store.ts, src/core/check.ts), src/core/moved.ts and movedSections, with their specs, tests and help. Other finds are removed only when plainly of the same kind; a doubtful one is left and named.
Stays: src/migrations/ (including the checks in the migrations for tasks/open and tasks/resolved, which are what still protects a workspace older than 0.26.0), and what flume check says about a task merged in from an older branch (no owner, no area, wrong folder name): that is part of fl-n7wu and fl-rpz9.
Safety: a task folder must never become invisible. After the removal, tasks/open in a current workspace is an ordinary folder name in tasks/: flume check must still report it as a folder that is not a task.
Files: src/core/{store,check,moved,documents,index}.ts and users of them, design/specs/{task-files,cli,layers}.md, docs/help/, test/, CHANGELOG.md, package.json, package-lock.json. Version 0.29.1 unless the output of a command changes in a way docs/release.md counts as minor.
Check: just check.

### note · agent:old-layout · 2026-12-12T04:53:18.721Z
Search list (old-layout worker). REMOVE: (1) OLD_LAYOUT in store.ts (skip of tasks/open, tasks/resolved) and its use in check.ts (old layout problem lines); (2) src/core/moved.ts (splitMoved, MOVED_MESSAGE), movedSections and the splitMoved use in layersOf/workflowLayers in documents.ts, the check.ts line for it; their specs (task-files s-7035 and the clause in the check requirement; layers.md moved-section requirement and scenario) and tests; docs/help/layers.md paragraph about Using flume in workflow.md. KEEP: src/migrations/*; check.ts 'assignee but no owner (older form)' and spec s-a7b8 (plan says it stays: merged-in older branch, fl-n7wu); migration refusal/older-form messages (migrations spec). Nothing else found that reads a form flume no longer writes (grep of src for legacy/older/old layout/before 0.x). After removal a folder tasks/open or tasks/resolved is listed as an ordinary task folder with no task.yaml, so flume check reports it (will add a test).
