---
id: fl-87ym
title: Workspace and project overlays (workflow.md, project.md) are not found when flume runs outside the tasks repo
kind: bug
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

Run from a project repo or the workspace root, `flume prime`, `prime --layers`, `check` and `guide` miss the workspace's workflow.md and the project's project.md overlays and print only flume's base text; from inside the tasks repo they work. An agent launched the documented way (`cd <work-repo> && flume agent --project <p>`) never gets its workspace or project workflow. Find the tasks repo from the workspace's `.flume/config.yaml` root wherever layers are read, as guides already do.
