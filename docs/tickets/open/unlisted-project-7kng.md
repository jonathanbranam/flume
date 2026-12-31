---
id: fl-7kng
title: A command that changes things refuses an agent's saved project that flume.yaml does not list
kind: bug
created: 2026-12-31
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-r868, fl-z6bp]
---

## The ask

Reported by the packs-setup session, 2026-12-31, on flume 0.39.1 (4fa08fe1f71d): in a throwaway workspace whose flume.yaml lists no projects, `flume pack install FOLDER intent --force`, run by a flume agent, installed into "project flume-packs" and committed it. `flume check` then passed. flume-packs is the agent's project in another workspace. Expected: flume refuses a project that the workspace's flume.yaml does not list.
