---
id: fl-73y2
title: Roadmap links need the task's full file name, and nothing says so
kind: bug
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-s52x]
---

## The ask

`flume roadmap check` refuses `[[g8fq|text]]` with "names no task file": a roadmap link must be the task's file name (`[[<slug>-g8fq]]`), while every other command takes the short ID, and `flume help usage` calls it `[[task-id|text]]`. A script writing a roadmap from `flume task new`'s output has no way to know or to get the name. Make the error say what to write, the help say it plainly, and give scripts the name.
