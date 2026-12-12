---
id: migrate-at-once
severity: must
roles: [orchestrator, project-manager, manager, worker, reviewer, advisor]
---
A change of the format or layout of flume's files ships with a migration, and the main code stops
reading the old form in the same change.

- The migration is one file in `src/migrations/`, run once on each tasks repo by `flume serve`. How to
  add one, and when to delete an old one: `docs/release.md`.
- No fallback, alias or "older files read as" in the main code, in no release.
- A manager sends back a change of format or layout that has no migration, or that leaves code for the
  old form.

Why: the human, 2026-12-11 (to the advisor, verbatim; fl-n7wu): "I'd like to force migrations asap and
drop the code asap for older features and layouts" and "I'd rather see the repo tracking and running
migrations so we can delete the mainline code asap".
