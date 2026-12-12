---
id: fl-5y6b
title: Remove the migration and old layout code
kind: chore
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-rpz9]
related: [fl-rpz9]
---

## The ask

Remove the code that exists only for older layouts and features, once every workspace is migrated.

- `flume migrate` and the checks that make other commands refuse an unmigrated workspace (fl-rpz9).
- The older detectors: the old layout of one file per task and the `open` and `resolved` folders in `tasks` (`OLD_LAYOUT` in `src/core/store.ts`, its use in `src/core/check.ts`), and the moved sections message (`src/core/moved.ts`, `movedSections` in `src/core/documents.ts`).
- Anything else found that reads or reports a form flume no longer writes.

Wait to ready this: the human says when every workspace is migrated (kiln and the one at work).

The human, 2026-12-11 (to the advisor, verbatim): "I'd like to force migrations asap and drop the code asap for older features and layouts".
