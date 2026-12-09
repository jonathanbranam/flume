---
id: fl-dqab
title: "A built-in coordinator pack: coordinator and worker roles"
kind: feature
created: 2026-12-09
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-09T20:54:37Z
---

## The ask

Ship a coordinator role (and a light worker role) as a built-in pack, so `--role coordinator` works without each workspace writing `roles/coordinator.md` from scratch. Today flume ships no roles. From the human's mailed report (found in 0.18.0), with a coordinator role a work project has run across a 14-task epic.

## Design

- A built-in pack `coordinator` (`flume pack install --builtin coordinator`) with `roles/coordinator.md` and `roles/worker.md`. Not in the base layer: optional, and overlaid the normal way.
- `roles/coordinator.md` starts from the report's text (planning an epic, starting workers, reviewing a finished task with its checklist, keeping the record, reporting), made general: no project names, flume commands checked against the current CLI. It keeps "the human launches workers" as the default.
- `roles/worker.md`: claim, read body and comments, work in a sibling worktree, merge to local main, never fetch/pull/push, message the coordinator on question, blocker and finish.
- `flume help usage` "Roles" says the pack exists. Every file one H1, no skipped levels. Spec scenario: the pack installs and `flume prime --role coordinator` includes it.
- Version: MINOR.

## Discussion (for reference, not authoritative)

The human's mail, 2026-12-09 12:56 PM ET, attachment `flume-builtin-coordinator-role.md` (kept at `/home/jbranam/work/flume-work/.bridle/inbox/mail/srdgopaa17ph1s3hsr7du0tdrcta8s280qr286g1/flume-builtin-coordinator-role.md`; it holds the full role text). Excerpts, verbatim:

"`--role coordinator` works out of the box with sensible behavior for the \"plan an epic, split it into tasks, start and review workers, don't do the work yourself\" pattern"

"Suggested shape: ship this (or something like it) as a `--builtin` pack (`flume pack install --builtin coordinator`) [...] rather than baking it into the base layer directly -- that keeps it optional and overridable the normal way [...] A lightweight `worker` role companion [...] would close the loop"

"It is explicit that **the human launches workers** [...] It gives a concrete **review checklist** (flume state, git state, re-run, goal-by-goal, conflict check) rather than \"review the work\""
