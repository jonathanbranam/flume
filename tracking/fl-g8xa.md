+++
id = "fl-g8xa"
title = "A coordinator launches agents under agents: managed, into a tmux pane pool with a cap"
kind = "feature"
state = "claimed"
created_at = "2026-12-09T18:01:26.589Z"
updated_at = "2026-12-12T01:03:44.745718861Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:coord-g8xa",
]
branch = "bridle/coord-g8xa"
summary = """agent start now places a staged, never-launched agent (entry has no pane and no folder): idle shell pane in a window of its epic, else split a window of the epic with fewer than 6 panes (tiled), else a new window named for the epic, in the asking pane's tmux session; no epic uses the asking pane's window, then epic-less agent windows, new window named agents. Windows flume opens carry window options @flume_agents=1 and @flume_epic. Placement is synchronous in the daemon, so two starts cannot share a pane. Cap: flat config key agents_max (default 12; the nested agents.max cannot coexist with agents: managed); count of not-done entries including the one started; restart is not capped. New flume agent done (entry field done: "true"; list shows done in LIVE, --json done boolean; launch, stage and start clear it). Decisions: --new-window is ignored for a never-launched agent (placement wins); --task and --epic together is a usage error; an agent with a pane has --task/--epic checked but unused; the epic is stored as the epic's id. Code: src/daemon/sessions.ts, src/core/tmux.ts, src/daemon/server.ts, src/cli/session.ts. Specs: agent.md, api.md, cli.md (ids f8..). Tests: test/placement.test.ts on a private tmux server. Help text in flume help usage and setup and the coordinator pack role updated. Version 0.23.0."""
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
