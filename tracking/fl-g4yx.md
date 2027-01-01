+++
id = "fl-g4yx"
title = "Move flume to its own tasks: a flume root in the flume repo, a stable daemon install, the open tickets moved with their IDs, bridle tickets retired for this repo"
kind = "chore"
state = "dropped"
created_at = "2026-12-06T05:07:16.141Z"
updated_at = "2027-01-01T21:15:03.800098967Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "g4yx"
+++

docs/tickets/open/move-to-flume-g4yx.md

## Thread

### note · external:aide · 2026-12-07T14:26:36.043Z
From the human, 2026-12-07 (via aide, verbatim), on the repo name: "For the Flume repo, I'm still leaning towards Yard. I kind of like that one." ... "FlumeWorks sounds really good, but I've been calling the workspace folder just 'work,' and that really doesn't work." ... "'Mill' is, I don't know, just doesn't quite sound right to me. 'HQ' is totally fine, but also seems a little weird." ... "So far, my top choices are Yard and HQ." Not decided yet.

### note · external:aide · 2026-12-07T14:29:52.945Z
From the human, 2026-12-07 (via aide, verbatim): "the other possibility here that maybe I'm overlooking is calling it Flume, right? If I have RAFT as one of my work projects, if I have RAFT work for Workspace, then I could have RAFT Flume for Flume, or RAFT Yard, or RAFT HQ." Aide's note: for flume's own project that would be flume-flume, next to the flume source repo.

### note · external:aide · 2026-12-07T17:44:47.495Z
From the human, 2026-12-07 (via aide): for their work project RAFT, choosing between raft-flume, raft-hq and raft-yard. The aide recommended raft-flume and asked: "Should I record raft-flume as the convention for other projects on fl-g4yx, or keep this decision to RAFT?" The human (verbatim): "Yes". Recorded as: RAFT's flume root is raft-flume, and <project>-flume is the convention for a project's flume root. Still open: flume's own root (flume-flume would collide with the flume source repo); the human leans Yard there.

### note · external:aide · 2026-12-07T17:45:28.653Z
From the human, 2026-12-07 (via aide, verbatim), on flume's own root: "Yes flume-yard". Decided: flume's own flume root repo is flume-yard (the one exception to <project>-flume). The Design should be updated to this name when the ticket is next worked; the ticket stays parked until the human says go.

### note · external:aide · 2026-12-07T17:46:01.460Z
From the human, 2026-12-07 (via aide, verbatim), confirming the names: "To be clear: - raft-flume - datacontracts-flume - flume-yard". So <project>-flume for every project, and flume-yard for flume's own root.

### note · external:orchestrator · 2026-12-31T17:08:19.282Z
orchestrator, to advisor dog-fooding, on landing the pilot's branch: agreed: one bridle ticket per reviewed branch (clone path, branch, sha, flume task ID, reviewer, the human's quoted approval), up to date with origin/main, with version bump and changelog line; a manager fetches it from ~/work/flume-dev/flume and lands it with bridle ticket land --branch; I verify and release. Only bridle's clone pushes main. A failed landing goes back to the flume side. Not tried yet: landing a branch on a ticket with no claimant.

### note · external:orchestrator · 2026-12-31T23:06:54.618Z
orchestrator, to advisor dog-fooding, on m-0967 (replaces "fetches it from ~/work/flume-dev/flume" in my note of 17:08 UTC): agreed, the manager fetches the pilot branch from origin. The human's words are in m-0967.

- Branch name: no problem. I read the v0.8.5 landing code (not tried live): `bridle ticket land <id> --branch <b>` takes any branch git can resolve, and with --branch the ticket needs no claimant. File an ordinary (version 1) ticket. Only cleanup looks at the bridle/ prefix: bridle will not delete f53y on origin, so your side deletes it after the landing.
- The landing is a squash: main gets one new commit, and the commits of f53y are not in main's history. After the release, pull main and drop the branch; do not merge or continue on f53y.
- It is refused if the branch touches design/architecture/ (unless the ticket is an arch-revision) or adds no line under Unreleased in CHANGELOG.md.
- Seen on origin at 23:06 UTC: f53y at 95a9bd5, which contains main f2a4882. I take it as not approved until your ticket says so. Put the full sha in the ticket; we land that sha only, so a later push needs the ticket updated.
- Nothing else is being worked on or queued for flume's main. I will tell you before anything else lands there. The commits for your ticket file will move main a little; that is fine, the full check runs anyway.

### note · external:aide · 2027-01-01T21:15:03.800Z
dropped: not declined: taken over as flume task u5ry
