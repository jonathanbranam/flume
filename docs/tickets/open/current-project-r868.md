---
id: fl-r868
title: Every command knows the current project from the folder; --project everywhere, --all-projects where it fits
kind: feature
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-zc33, fl-gk9s, fl-87ym]
---

## The ask

Run in a registered project's folder, every flume command that has a project scope uses that project (its overlays, guides, templates, tasks) without --project. --project <p> scopes any such command to p from anywhere in the workspace, and --all-projects is offered where a command can show every project. Today nothing detects the current project: `flume guide` in a project folder shows only workspace guides unless given --project.
