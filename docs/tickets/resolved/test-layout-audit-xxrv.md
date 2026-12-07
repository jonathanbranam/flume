---
id: fl-xxrv
title: "Test-suite check: which commands and tests assume the current folder is the flume root"
kind: research
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym, fl-twyb, fl-dsny, fl-m5j7, fl-cdea]
resolved: 2026-12-07T19:40:17Z
---

## The ask

Go through flume's commands, specs and tests and list every place that assumes the current folder is the flume root (or that the workspace and the root are the same folder), as fl-87ym's bug did. For each one: is it a bug in the documented layout, and is a spec scenario or test missing. File a bug for each real problem; report the list on this ticket.

## Design

### Findings (audit 2026-12-07, run against a documented-layout fixture: workspace folder, separate tasks repo, sibling project repo)

How commands find the workspace and the root today:

- `findRoot` (src/cli/check.ts:9): walks up for `flume.yaml` or `flume/tasks`, else silently takes the current folder. Used by `check`, `roadmap check` and every `--layers`. Works only from inside the root. This is fl-87ym's cause (confirmed by running: from the sibling repo and the workspace folder, `check` passes with nothing checked, `prime --layers` shows only base sources, `roadmap check` finds no roadmap).
- The project commands' lookup (src/cli/project.ts:22, the nearest `.flume` and its config `root`): `project *`, `workflow install`, `pack *`. Works from every folder.
- The daemon lookups (nearest `.flume/daemon.json`; nearest `.flume`): `task *`, `roadmap show`, `guide`, daemon prime, handover, statusline, status, agent start/stop/restart. Work from every folder.
- `flume serve` takes the current folder as the workspace with no walk up; started anywhere but the workspace folder it fails with "run flume init first".

Beyond fl-87ym, each filed (pending):

- fl-twyb (bug): `flume init` in a project repo or the tasks repo makes a nested workspace that hides the real one (confirmed by running); `serve`'s error points there.
- fl-dsny (bug): `agent start|restart --new-window` and the context restart open the agent in the workspace folder, not its repo (read in code).
- fl-m5j7 (bug): the lookups disagree: the home folder's `.flume` taken for a workspace by some, `dir:` ignored, `check` silently passing outside a workspace (confirmed by running).
- fl-cdea (fix, after fl-87ym): no test runs any other command from a sibling repo or the workspace folder; specs say "the flume root" without how it is found; packs.md confuses the workspace folder with the workspace layer.

Checked and fine: paths given as arguments resolve against the current folder, as they should; every git write goes to the root; no command works out the project from the current folder.

Why fl-87ym got through: almost every test fixture is one folder that is workspace, root and current folder at once. Only init, `status` and the project tests use a separate tasks repo, and none runs from a sibling project repo.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim), on bug fl-87ym: "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this." Then, asked whether to file an intent ticket for workspaces and a check of the test suite: "Yes, file both" ... "ask the orchestra to make a new unnamed advisor for Flume. Then you can pass these off to that advisor."
