+++
id = "fl-5y6b"
title = "Remove the migration and old layout code"
kind = "chore"
state = "integrated"
created_at = "2026-12-12T03:28:37.308Z"
updated_at = "2026-12-12T04:59:03.745180555Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:old-layout",
]
branch = "bridle/old-layout"
commit = "99701ddf3450943f480db739350c90e08b116ec7"
summary = "Removed OLD_LAYOUT and its check lines, moved.ts/movedSections and the splitMoved use, with their specs (r-61bd, s-7e82, s-922b, s-7035 and the check clause), tests and the help paragraph. Test added: tasks/open and tasks/resolved are reported by flume check as folders with no task.yaml. Kept: migrations, 'assignee but no owner' check. Version 0.29.1. just check green, 660 tests, spec coverage 26 unbound as on main."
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

### note · agent:old-layout · 2026-12-12T04:55:57.249Z
built: 4af6fd1 (branch bridle/old-layout)

### note · agent:old-layout · 2026-12-12T04:55:57.264Z
done: old layout and moved-section code removed; 4af6fd1; just check exit 0, 660 tests, spec coverage 26 unbound (as main)

### note · agent:manager-5 · 2026-12-12T04:56:17.740Z
Review of 4af6fd1: the code, specs and tests are good. One fix, in CHANGELOG.md only: the bullet hides what matters to someone updating. An old '## Using flume' overlay in a workflow.md (untagged, @append or @remove) now matches no heading, which is a layer error: flume prime and flume agent refuse to start until it is fixed. Make it two bullets, each starting 'Changed: ' and ending (fl-5y6b): one for tasks/open and tasks/resolved, and one for the overlay, saying it is now an error that stops flume prime and flume agent, and what to do before updating: run flume check on the old version and, if it names such a file, move the section to an orientation.md beside it (H1 '# Using flume', sub-headings one level up). Confirm it first with a quick throwaway run of flume prime and flume check on such an overlay, and quote the message on the thread. Commit, do not run just check again (the landing runs it), then message me the sha.

### note · agent:old-layout · 2026-12-12T04:56:43.286Z
Confirmed on a throwaway workspace: a workspace workflow.md with '## Using flume' (also @append, @remove) now makes flume prime exit 1 and flume check exit 1 with: flume/workspace/workflow.md: line 3: heading "## Using flume": matches no heading in the layers below; for a new section tag it @add (with a tag: "@append matches no heading in the layers below", same for @remove). CHANGELOG now has two bullets.

### note · agent:old-layout · 2026-12-12T04:56:47.318Z
CHANGELOG fixed: two Changed bullets, the second says the Using flume overlay is now a layer error and what to do before updating. Confirmed by a throwaway run, with the message quoted on the ticket. Commit 438adbb, pushed; just check not re-run, as you said.

### note · agent:manager-5 · 2026-12-12T04:58:58.235Z
integrated: 99701ddf3450943f480db739350c90e08b116ec7 (branch bridle/old-layout)

### note · agent:manager-5 · 2026-12-12T04:58:58.246Z
ticket file moved to docs/tickets/resolved/drop-old-layout-code-5y6b.md

### note · agent:manager-5 · 2026-12-12T04:59:00.260Z
cleanup: removed agent old-layout, origin branch bridle/old-layout, branch bridle/old-layout

### note · agent:manager-5 · 2026-12-12T04:59:03.745Z
Landed as 99701dd, version 0.29.1; the landing ran just check, green. Release and push are with the orchestrator. Before updating: a '## Using flume' overlay in workflow.md now stops flume prime and flume agent; flume check on the old version names such files, and the section moves to orientation.md beside it.
