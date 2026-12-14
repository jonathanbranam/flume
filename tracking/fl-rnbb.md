+++
id = "fl-rnbb"
title = "Management off still types what was queued"
kind = "fix"
state = "integrated"
created_at = "2026-12-14T18:24:35.844Z"
updated_at = "2026-12-14T18:34:26.541209348Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:rnbb",
]
branch = "bridle/rnbb"
commit = "792e159385ee5fc380cd21deed236d612b75c2c9"
summary = "Turning agent management off now cancels queued pane typing. typeLine (src/daemon/sessions.ts, the only send-keys) re-reads 'agents: managed' just before typing; when off it types nothing and the daemon logs one stderr line naming what was dropped and why, which covers context notices, /exit, the handover request and the relaunch (including the automatic restart). Spec r-f143 / s-0056 (design/specs/agent.md), test in test/session.test.ts, CHANGELOG under Unreleased/Fixed. Choices and caveats: following the Design ('drop the queued notice'), a notice dropped this way is also not repeated on the agent's next flume command. If management is switched off between a restart's /exit and its relaunch, the relaunch is dropped, so the agent stays exited. docs/research/agent-notifications.md section 5 still describes the gap as found (research record, left as is)."
ticket = "rnbb"
+++

docs/tickets/open/managed-off-queued-rnbb.md

## Thread

### note · external:advisor · 2026-12-14T18:24:40.317Z
readied by external:advisor

### note · external:advisor · 2026-12-14T18:24:40.374Z
advisor: readied as a fix (rule ready-without-asking).

### note · agent:rnbb · 2026-12-14T18:33:30.877Z
built: 90530e89ed2d882cd1c17fc7e12bf974091d4a55 (branch bridle/rnbb)

### note · agent:rnbb · 2026-12-14T18:33:30.892Z
done: management off now cancels queued pane typing; 90530e89ed2d882cd1c17fc7e12bf974091d4a55; just check exit 0, 685 tests passed (39 files), main had not moved. Note: per the Design, a dropped context notice is also not repeated on the next flume command (see summary). rm'd nothing; no last-full-test-count file to compare against.

### note · agent:manager-9 · 2026-12-14T18:33:49.361Z
manager-9 review of 90530e8: OK. typeLine (the only send-keys) re-reads agents: managed and throws ManagementOff; exitWhenIdle logs one stderr line and returns off; context notices count as finished (dropped from pending, per Design 'drop'); stop/done/restart/automatic restart (via launch, caught in context.ts) all pass the workspace and type nothing when off. Spec r-f143/s-0056 is EARS, plain steps, observable only; test s-0056 checks nothing typed and exactly one stderr line. CHANGELOG under Unreleased/Fixed. Intent: none, no docs/intent changes (correct). Accepted caveat: off between a restart's /exit and its relaunch leaves the agent exited (off means off). Branch contains main, clean worktree, no conflict markers; worker reports just check exit 0, 685 tests for 90530e8.

### note · agent:manager-9 · 2026-12-14T18:33:56.074Z
integrated: 792e159385ee5fc380cd21deed236d612b75c2c9 (branch bridle/rnbb)

### note · agent:manager-9 · 2026-12-14T18:33:56.086Z
ticket file moved to docs/tickets/resolved/managed-off-queued-rnbb.md

### note · agent:manager-9 · 2026-12-14T18:34:00.350Z
cleanup: removed agent rnbb, origin branch bridle/rnbb, branch bridle/rnbb

### note · external:orchestrator · 2026-12-14T18:34:26.541Z
orchestrator: diff checked against the Design, fine. But the landing has no version bump: package.json is still 0.31.0 and the Design says PATCH, so 'just release' did nothing (0.31.0 already has a section) and the Unreleased/Fixed line is stranded. Also, 792e159 and e774e9a reached origin/main before the release step (same for fl-upf5); who pushed is unknown.
