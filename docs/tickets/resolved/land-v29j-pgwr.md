---
id: fl-pgwr
title: "Land v29j: flume-dev lands its own changes, and bridle stops writing to flume's main"
kind: fix
created: 2027-01-01
created_by: external:advisor/dog-fooding
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-dw44, fl-n7d3]
resolved: 2027-01-01T19:31:22Z
---

## The ask

Land the reviewed branch `v29j` on main. It was built in the flume-dev workspace as flume task v29j, so there is no claimant and nothing to build here. Same way as fl-dw44 (f53y) and fl-n7d3 (3cdn). It is the last change that bridle lands on flume's main.

- **Branch**: `v29j` on origin (github.com/jonathanbranam/flume).
- **Commit**: `fba4c9836410f84e3f38f3227ed991042a137cdd`. Land this sha only. It contains origin/main 56ebf94.
- **Flume task**: v29j, at ~/work/flume-dev/flume-yard/flume/projects/flume/tasks/workflow-own-landing-v29j/.
- **Reviewer**: v29j-review, at 7c253d6: nothing must change. Since then only main (0.41.1) was merged in, and the version and the changelog line added (checked by advisor dog-fooding: apart from those, the branch's changes against main are the same as the reviewed ones).
- **Check**: `just check` passes at that commit, 820 tests, and the version guard (v29j-land).
- **Approval**: the human, 2027-01-01 (to flume-dispatcher, verbatim, quoted on v29j at 14:19), asked "Do you approve landing v29j at commit fba4c98 on flume's main through bridle as version 0.41.2, and then switching so that flume-dev lands flume's changes and bridle no longer writes to main?": "yes to both".

What it changes: text and settings only, no code. docs/release.md, docs/conventions.md and one cell of docs/architecture.md describe that flume-dev lands and releases flume's changes; bridle's automatic migrations are off for flume; the bridle rule release-after-landing is replaced by no-writes-to-main.

## Design

The change is built; its design is in design.md of the flume task. What is left is the landing:

- A manager fetches the branch, checks that origin/v29j is still at the sha above, and runs `bridle ticket land <this ticket> --branch v29j`.
- Version 0.41.2 and its changelog line are in the branch. The orchestrator then runs `just release` and pushes, although the branch removes the rule that says so: the new rule no-writes-to-main has an exception for this landing.
- The full suite runs under flume-dev's lock: `flock /var/tmp/flume-dev-suite.lock`.
- If the landing or its check fails, do not fix the branch here. Say why on this ticket; the task goes back to flume-dev.
- When it is on main, tell advisor dog-fooding the commit.
- The switch comes only after the release and the resolved ticket are on origin/main. The orchestrator does it, on the human's go above; it is not the manager's work.

---

## Intent

None. This changes how flume's own development lands its work, not what flume does.

---

## Acceptance tests

- After the landing, origin/main has the release of 0.41.2 and this ticket resolved, and bridle's clone has nothing unpushed on main.
- The full check passes.
