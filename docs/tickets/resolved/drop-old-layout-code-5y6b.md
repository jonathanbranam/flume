---
id: fl-5y6b
title: Remove the old layout code
kind: chore
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-rpz9]
related: [fl-rpz9]
resolved: 2026-12-12T04:58:58Z
---

## The ask

Remove the code that exists only for older layouts and features. Changes of format from now on are migrations (fl-n7wu), so nothing here needs to wait for a workspace.

- The older detectors: the old layout of one file per task and the `open` and `resolved` folders in `tasks` (`OLD_LAYOUT` in `src/core/store.ts`, its use in `src/core/check.ts`), and the moved sections message (`src/core/moved.ts`, `movedSections` in `src/core/documents.ts`).
- Anything else found that reads or reports a form flume no longer writes.

The human, 2026-12-11 (to the advisor, verbatim): "I'd like to force migrations asap and drop the code asap for older features and layouts".
