---
id: fl-cdea
title: Specs and tests run every command from a sibling project repo and the workspace folder
kind: fix
created: 2026-12-07
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-87ym, fl-m5j7, fl-twyb]
related: [fl-87ym, fl-xxrv]
resolved: 2026-12-07T19:26:08Z
---

## The ask

fl-87ym adds a documented-layout fixture and runs prime, the --layers commands, check, guide and roadmap from each kind of folder. No test runs the other commands from a sibling project repo or from a workspace folder that isn't the root: `task *`, `pack *`, `workflow install`, `project *`, `status`, `agent handover`, `agent start/restart`, `init`, `serve`. Almost every test fixture is one folder that is workspace, root and cwd at once, which is why fl-87ym was never caught. Found by the fl-xxrv audit.

## Design

- Every command group's tests use the shared documented-layout fixture from fl-87ym (a workspace folder with `.flume/config.yaml`, a separate tasks repo named by `root:`, a sibling project repo), with at least one scenario run from the sibling repo and one from the workspace folder.
- The specs that say "the flume root" or "in a workspace" point to cli.md's requirement on finding the root (from fl-87ym) instead of leaving it unsaid: layers.md, task-files.md, roadmap.md, packs.md, agent.md.
- packs.md:5 says packs sit "inside the workspace folder"; it means the workspace layer (`<flume root>/workspace/`). Fix the wording.

## Discussion (for reference, not authoritative)

Builds after fl-87ym, which brings the fixture and the cli.md requirement.
