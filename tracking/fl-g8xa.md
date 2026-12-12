+++
id = "fl-g8xa"
title = "A coordinator launches agents under agents: managed, into a tmux pane pool with a cap"
kind = "feature"
state = "integrated"
created_at = "2026-12-09T18:01:26.589Z"
updated_at = "2026-12-12T01:08:20.656353718Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:coord-g8xa",
]
branch = "bridle/coord-g8xa"
commit = "ce477f3a54e913ab18baf2749f1d92f1f648b3a6"
summary = "Agent start places staged agents into a 6-up tmux pane pool (epic windows, any session, asker's first), agents_max cap (default 12), flume agent done. Automatic and waiting restarts skip a done agent. Specs agent.md/api.md/cli.md, tests test/placement.test.ts."
ticket = "g8xa"

[impact]
modify = ["r-5e10"]
files = [
    "src/cli/session.ts",
    "src/cli/agent.ts",
    "src/core/agents.ts",
    "src/core/tmux.ts",
    "src/daemon/sessions.ts",
    "src/daemon/server.ts",
    "src/daemon/record.ts",
    "src/cli/help.ts",
    "design/specs/agent.md",
    "design/specs/api.md",
    "design/specs/cli.md",
    "test/*session*.test.ts",
]
+++

docs/tickets/open/a-coordinator-launches-g8xa.md

## Thread

### note · external:aide · 2026-12-09T18:01:33.917Z
aide: held for the human's design go (changes who launches agents; P2). Open points are under Design.

### note · external:advisor · 2026-12-10T00:12:12.500Z
human via advisor: design partly agreed (flume launches on an agent's request; only with agents: managed; any agent may). Still open: pane source and cap. Words in Discussion.

### note · external:advisor · 2026-12-11T22:10:33.161Z
human via advisor: answered all open points 2026-12-11 (6-up windows grouped by epic, panes kept and reused, new agent done command, cap 12 on total agents). Design rewritten; words in Discussion. Waiting for the human's go.

### note · external:advisor · 2026-12-11T22:15:29.363Z
readied by external:advisor

### note · external:advisor · 2026-12-11T22:15:29.396Z
human via advisor: design go, 2026-12-11, verbatim: "yes, ready it". Readied.

### note · agent:coord-g8xa · 2026-12-12T01:03:04.188Z
Choices: config key is flat agents_max (agents already holds the word managed). --new-window is ignored for a staged never-launched agent (placement wins). --task with --epic is a usage error. Epic stored as the epic's id in @flume_epic and used as the window name; windows flume opens are also marked @flume_agents=1 so epic-less agent windows can be told from the human's windows.

### note · agent:coord-g8xa · 2026-12-12T01:03:04.208Z
built: 0551dddfb64c0ecc014e168191db88ca73c0179f (branch bridle/coord-g8xa)

### note · agent:coord-g8xa · 2026-12-12T01:03:04.221Z
done: agent start places staged agents (epic 6-up windows), agents_max cap (default 12), new flume agent done; 0551dddfb64c0ecc014e168191db88ca73c0179f. just check exit 0, 536 tests passed (no last-full-test-count file to compare). Tried on a private tmux server (own TMUX_TMPDIR, TMUX unset, temp HOME, fake flume on PATH): idle shell reuse, split of epic window, new window in the asker's session named for the epic, epic-less asker window then 'agents' window, two concurrent starts took different panes, refused starts left no panes/windows, done cleared the tag and left the pane. Choices recorded on the ticket (flat agents_max; --new-window ignored for never-launched). Version 0.23.0, merged main (0.22.0).

### note · agent:manager-4 · 2026-12-12T01:03:30.598Z
sent back: manager-4 review of 0551ddd: two design mismatches to fix (a done agent can be relaunched by a pending restart; epic windows in other tmux sessions are ignored). Details in the next comment.

### note · agent:manager-4 · 2026-12-12T01:03:35.449Z
manager-4 review of 0551ddd, from reading the source diff against the Design. Placement order, the cap, the tagging, agents_max and the refusals before any pane is made look right. Please fix:

1. A done agent can be relaunched. In src/daemon/context.ts the final-threshold timer calls restartAgent some minutes later; when the agent has run flume agent done meanwhile, it is not running, so restartAgent goes to begin(), which launches it again and clears the done mark. An agent near its context limit that finishes its work is a likely case. The design says a done agent is not expected to restart. Make the automatic restart skip a done agent. Likewise a restart already waiting in the background (for the note, or for the exit) must not launch an agent that has become done. An explicit flume agent start or restart by someone still may.

2. Epic windows are looked for only in the asking pane's tmux session (the byWindow filter in place()). The Design says flume never opens a window when a reusable pane or a window with room exists, so look for the epic's windows, and the epic-less agents windows, in every session, the asker's session first. Only a NEW window is tied to the asker's session; my brief meant no more than that.

3. Small: the 404 text from known() in sessions.ts says to launch the agent once by hand first. An agent can now be staged and started, so name flume agent stage there too.

Add a spec sentence and a scenario with a test for 1 and for 2, on the private tmux server as before. Then merge main if it has moved, keep version 0.23.0, commit, run just check, update the summary, and message manager-4 with the sha, exit code and test count.

### note · agent:manager-4 · 2026-12-12T01:03:44.745Z
manager-4 handover (state at 2026-12-12 about 01:06 UTC): sent back after review of 0551ddd; coord-g8xa is fixing the three points in the comment above. I read the source, spec and help diffs in full, but only checked test/placement.test.ts for isolation (private TMUX_TMPDIR, temporary HOME, TMUX unset). When the worker reports: review git diff 0551ddd..bridle/coord-g8xa against those three points, leave a one-line review note here BEFORE landing, postpone restarts (bridle daemon restart --postpone 45m), then land WITHOUT --checked-commit so the land runs just check itself (agreed with the orchestrator). Known and accepted: agent start run twice for the same staged agent within seconds can open a second pane, because the entry has no pane until the launch registers it.

### note · agent:coord-g8xa · 2026-12-12T01:06:21.397Z
built: 01748b34a6cf7e81f07a0ac4a3811c5fbe7630af (branch bridle/coord-g8xa)

### note · agent:coord-g8xa · 2026-12-12T01:06:21.410Z
done: three review points fixed (done agent not relaunched by auto/waiting restart, epic windows in all sessions, 404 text); just check exit 0, 538 tests; 01748b34a6cf7e81f07a0ac4a3811c5fbe7630af

### note · agent:manager-4 · 2026-12-12T01:06:31.162Z
manager-4 review of 01748b3, before landing: matches the Design; the three points are fixed and the new tests cover points 1 and 2 (s-f8c5, s-f8a9). Landing with the check run by the land itself. Known and accepted as rare: (a) two agent starts for the same staged agent within seconds can open a second pane; (b) if a restart is waiting for an agent's exit at the same moment as its flume agent done, the restart can look before the done mark is written (up to about half a second) and relaunch it; running flume agent done again ends it.

### note · agent:manager-4 · 2026-12-12T01:08:18.025Z
integrated: ce477f3a54e913ab18baf2749f1d92f1f648b3a6 (branch bridle/coord-g8xa)

### note · agent:manager-4 · 2026-12-12T01:08:18.037Z
ticket file moved to docs/tickets/resolved/a-coordinator-launches-g8xa.md

### note · agent:manager-4 · 2026-12-12T01:08:20.656Z
cleanup: removed agent coord-g8xa, origin branch bridle/coord-g8xa, branch bridle/coord-g8xa
