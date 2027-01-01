---
id: fl-c7qa
title: "Adoption feedback log: what the human notices using flume at work"
kind: explore
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: closed, not moved: both entries are met; new feedback becomes a task.

## The ask

A running log of the human's impressions as they adopt flume at work, recorded without fixing them yet. Each entry is dated and quoted; an entry becomes its own ticket only when the human says so. Not to be readied or built.

## Design

Not a build ticket: a log. Entries are grouped by area, newest last, each with the human's words
verbatim and the aide's short note. When the human asks for one to be acted on, file a ticket
for it and link it here.

### Browsing tasks in the file system (2026-12-08)

1. **Task folder names are far too long.** The RAFT migration made names too long to be useful
   (e.g. `runner-submit-refuses-a-real-submit-when-run-affec-g8fq`). Wanted: guidance on writing an
   effective task folder name. Aide's note: this repo's tickets show the shape meant: a short
   slug, at most 24 characters, then the ID (e.g. `serve-version-z257`, `list-headers-gk9s`).
2. **All projects' tasks are in one folder, `flume/tasks/`.** Hard to browse from the file system;
   not what the human expects when looking for a project's tasks.

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "can you create a ticket to help me track general
feedback and things I'm noticing as I adopt and use flume at work please. I want to record these
impressions for things that I'm noticing without necessarily fixing them yet.

first - browsing tasks in the filesystem

1. task names are FAR too long; flume here has a better suggestion for naming; my migration at
work created names that are too long to be useful; we need guidance on how to write an effective
task folder name
2.  tasks for all projects are in the flume/tasks/ ; this is not really what I'd expect trying to
browse them; it's hard to browse from the file system"
