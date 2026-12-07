---
id: fl-m5j7
title: Workspace and root lookups disagree, and check passes silently outside a workspace
kind: bug
created: 2026-12-07
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym, fl-xxrv]
resolved: 2026-12-07T19:02:28Z
---

## The ask

Flume has several ways to find the workspace and the flume root, and they disagree. Outside any workspace, `flume check` and `flume roadmap check` look at the current folder and pass silently (exit 0, nothing checked). `project list` and `pack list` from a folder under the home folder say "no task root: run flume init --root PATH", because their lookup takes the home folder's `.flume` (the agent registry) for a workspace, while other lookups skip it. The root lookup's `flume/tasks` test ignores `flume.yaml`'s `dir:`. With nested `.flume` folders, different commands pick different workspaces. Found by the fl-xxrv audit, confirmed by running.

## Design

- One lookup for every command and the daemon: the nearest `.flume` above the current folder (never the home folder's), then its config's `root` (else the workspace's git repo), then `flume.yaml`'s `dir:`. fl-87ym moves the layer and check commands onto the config root; this ticket finishes it for the rest.
- Outside a workspace, a command that needs one exits non-zero with the same "no flume workspace here" message, and never checks the current folder instead.
- Spec scenario for running outside a workspace; tests.

## Discussion (for reference, not authoritative)

Audit (advisor, 2026-12-07): findRoot (src/cli/check.ts:9) falls back to the cwd; findInitialized (src/core/record.ts:132 or nearby) doesn't skip the home folder's .flume; findWorkspace (record.ts:14) and findFlumeFolder (record.ts:25) do; the project commands' lookup (project.ts:22) follows the config root.
