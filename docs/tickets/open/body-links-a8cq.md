---
id: fl-a8cq
title: "Wiki links in task bodies and parts are checked as task links: only the roadmap's should be"
kind: bug
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-73y2]
---

## The ask

flume checks every [[wikilink]] in a task's body and parts as if it must name a task file: `task new` does it only when --related or --blocked-by is given, `flume check` does it for every task and even inside code spans, and `task write` / `task update` never do. Task bodies are free prose that may link anything (a project's own Obsidian pages). Check wiki links only in flume/roadmap.md.
