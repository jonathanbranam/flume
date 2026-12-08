---
id: fl-e797
title: Add the missing H1s to the local trial workspace's task files
kind: chore
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-08T18:53:21Z
---

## The ask

After 0.12.0 (fl-y725), `flume check` in the local trial workspace (`~/work/flume-trial-work`) reports task files with no H1. Add the missing H1s so the check is clean. Data fix only, no code change.

## Design

- The workspace: `~/work/flume-trial-work`, flume root `trial-flume/flume`. The only local flume workspace on remus; no other one reports heading problems.
- What `flume check` (0.12.1) reports there today (all of it):
  - `flume/archive/tasks/exclude-claude-from-vitest-fket`: body.md and comments.md have no H1
  - `flume/archive/tasks/xmas-gift-tracker-site-react-7z6k`: body.md and comments.md have no H1
- The fix, by fl-y725's format: body.md gets `# <task title>` at the top (after any front matter); comments.md gets `# Comments`, and its `###` entries become `##` so no level is skipped. Nothing else in the files changes.
- Done when `flume check` with flume 0.12.1 or later, run in that workspace, reports no heading problems. Commit in the trial workspace's own repo if it has one.
- Not in this ticket: the human's work tasks (another machine) and any automatic `flume check --fix`.

## Discussion (for reference, not authoritative)

The human, 2026-12-08 ~1:50 PM ET (to the aide, verbatim), answering whether to ignore the post-0.12.0 heading warnings or file a one-off fix-up: "Please fix the missing H1 files local to flume yes"
