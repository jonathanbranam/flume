---
id: fl-zc33
title: "task list: a project column, --project and --all-projects, scoped to the current project by default"
kind: feature
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

`flume task list` lists every project's tasks from any folder and doesn't show which project each belongs to. Add a project column and a `--project <p>` filter. Run inside a project's folder, list only that project's tasks by default, since other projects' tasks are noise and wasted context for an agent working on one project. `--all-projects` lists every project's.
