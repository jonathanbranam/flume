---
id: fl-n7wu
title: Tracked migrations, run once per workspace
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-rpz9, fl-5y6b]
---

## The ask

Flume keeps migrations apart from its main code, and each tasks repo records which ones it has had. A change of format or layout ships as one migration; the main code only knows the current form, from the same release on.

## Design

Draft (advisor, 2026-12-11), for the human's review.

- **Migrations** live in one folder of flume's source, one file each, numbered: `0001-project-task-folders`. A migration is self-contained: it reads the old form with its own code and imports nothing from the main code that reads tasks. Nothing in the main code reads an old form.
- **The record** is `migrations.yaml` in the flume root, committed: the ID of each migration applied, when, and by which flume version. `flume init` writes it with every migration listed, since a new workspace is already current. A workspace with no such file has had none.
- **`flume serve` runs what is missing**, in order, before it starts serving: one commit per migration, holding its changes and its line in the record. It prints each one. It refuses to start when the flume root has uncommitted changes, or when a migration fails; a failed one leaves the files as they were.
- **No input**: a migration decides everything itself, so it can always run unattended.
- **Commands that read the files without the daemon** (`flume check`, `flume prime` and so on) refuse when a migration is missing, and say to run `flume serve`.
- **A workspace newer than flume** (its record names a migration this flume does not know): `flume serve` and those commands refuse and say to update flume.
- **Undo** is `git revert` of the migration's commit. There is no down migration.
- **Skipping releases works**: a workspace several versions behind gets every missing migration in order. Old migration files can be deleted at any time once no workspace needs them.
- **A project rule**, `.bridle/rules/migrate-at-once.md`: a change of format or layout ships with a migration, and the main code stops reading the old form in the same change.

Ships together with its first migration (fl-rpz9), or before it with none.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "I'd like to force migrations asap and drop the code asap for older features and layouts". The advisor proposed a temporary `flume migrate` command, removed once every workspace had run it. The human (verbatim): "I'd rather see the repo tracking and running migrations so we can delete the mainline code asap".

Bridle does this already: `.bridle/migrations.toml` lists the applied migrations, with a log beside it.
