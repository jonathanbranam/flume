---
id: fl-n7d3
title: "Land 3cdn: two tests no longer fail at random for an ID that looks like a number"
kind: fix
created: 2027-01-01
created_by: external:advisor/dog-fooding
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-dw44]
resolved: 2027-01-01T18:34:08Z
---

## The ask

Land the reviewed branch `3cdn` on main. It was built in the flume-dev workspace as flume task 3cdn, so there is no claimant and nothing to build here. Same way as fl-dw44 (f53y).

- **Branch**: `3cdn` on origin (github.com/jonathanbranam/flume).
- **Commit**: `5067ced52950db7a398f8fbb90b364b13e6704d2`. Land this sha only. It contains origin/main 8221dd6.
- **Flume task**: 3cdn, at ~/work/flume-dev/flume-yard/flume/projects/flume/tasks/tests-digit-ids-3cdn/.
- **Reviewer**: 3cdn-review, at 793ea92: nothing must change. The one commit since then is the version and the changelog line (checked by advisor dog-fooding: the branch changes only two test files, the version and the changelog).
- **Check**: `just check` passes at that commit, 820 tests, in a clone outside the workspace (3cdn-land). The version guard skipped itself, as it does off main.
- **Approval**: the human, 2027-01-01 (to 3cdn-land, verbatim), asked "Do you approve landing branch 3cdn at commit 5067ced on main through bridle, as version 0.41.1?": "Yes, I approve landing branch 3 CDM.", then corrected the name: "branch 3cdn". Also to flume-dispatcher, asked the same: "Yes, I approve landing 3 CDN."

What it changes: two tests, s-9e99 and s-95f6, failed at random when a task's ID looked like a number, such as 6646. Nothing changes for someone using flume.

## Design

The change is built; its design is in design.md of the flume task. What is left is the landing:

- A manager fetches the branch, checks that origin/3cdn is still at the sha above, and runs `bridle ticket land <this ticket> --branch 3cdn`.
- Version 0.41.1 and its changelog line are in the branch. The orchestrator then runs `just release` and pushes.
- If the landing or its check fails, do not fix the branch here. Say why on this ticket; the task goes back to flume-dev.
- When it is on main, tell advisor dog-fooding the commit. flume-dev deletes 3cdn on origin.

---

## Intent

None. Only tests change; nothing lasting is decided.

---

## Acceptance tests

- The tests of s-9e99 and s-95f6 pass for every ID that flume can give a task, also one that looks like a number. s-9e99 checks such an ID each time.
- The full check passes.
