+++
id = "fl-kwv4"
title = "Agent session management (opt-in): flume starts, stops and restarts agents in tmux panes; restart is separate from writing a handover note"
kind = "feature"
state = "integrated"
created_at = "2026-12-05T16:10:08.902Z"
updated_at = "2026-12-06T05:20:07.944178774Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:agent-mgmt",
]
branch = "bridle/agent-mgmt"
commit = "9e9019953773156b61c50fae2ce576ef3ece93fd"
summary = "Built: agents: managed in .flume/config.yaml switches on flume agent start|stop|restart (--name, --json) -> daemon POST /api/agents/{name}/start|stop|restart (src/daemon/sessions.ts, wired in server.ts; tmux helpers moved to src/core/tmux.ts; CLI in src/cli/session.ts). Off: exit 1 with the human instructions. Restart types /exit, polls until the pane is back at a shell (<=60s, FLUME_SESSION_POLL_MS for tests), then types the launch command; warns when no unread note. docs/flume.md Agents bullet, usage.md, specs agent.md/api.md, test/session.test.ts. Version 0.0.4. Gap: bridle docs/CLI help describe no pane-typing guard (its source is not in the workspace), so I wrote a simple one: refuse at a permission prompt text or non-empty claude input line (a fresh session's placeholder counts as text, so it may refuse; the human exits by hand), shell needs an empty prompt; a new window is not guarded. Restart of a non-running agent just starts it. The agent must have been launched by hand once (needs its entry). The rule text tmux-shell-first is not in the repo; I followed the ticket's description."
ticket = "kwv4"
+++

docs/tickets/open/agent-session-management-kwv4.md

## Thread

### note · external:aide · 2026-12-06T05:06:34.794Z
From the human, 2026-12-06 (via aide, verbatim): "Let's build the tickets you shared for agent management and context tracking." This is the go-ahead to ready and build fl-kwv4 and fl-22rj.

### note · external:aide · 2026-12-06T05:06:34.814Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T05:12:34.524Z
Planned and queued (tier 1) by orchestrator. Human's go via aide m-0660 (quote above); P8 intent change confirmed by the human, quoted in the ticket. Model: Sonnet (real design: tmux pane handling, daemon-driven restart). fl-22rj (tier 2) is blocked-by this ticket: build this one first; fl-22rj starts after this lands.

### note · external:orchestrator · 2026-12-06T05:12:34.556Z
From orchestrator: fl-kwv4 planned, tier 1; start it now (Sonnet). fl-22rj is tier 2 and blocked by fl-kwv4: do not start it until fl-kwv4 lands, even though bridle queue shows it startable. Answers your m-0661/m-0662: human approved both via aide, P8 word is on fl-kwv4.

### note · agent:agent-mgmt · 2026-12-06T05:16:33.226Z
Built: agents: managed in .flume/config.yaml switches on flume agent start|stop|restart (--name, --json) -> daemon POST /api/agents/{name}/start|stop|restart (src/daemon/sessions.ts, wired in server.ts; tmux helpers moved to src/core/tmux.ts; CLI in src/cli/session.ts). Off: exit 1 with the human instructions. Restart types /exit, polls until the pane is back at a shell (<=60s, FLUME_SESSION_POLL_MS for tests), then types the launch command; warns when no unread note. docs/flume.md Agents bullet, usage.md, specs agent.md/api.md, test/session.test.ts. Version 0.0.4. Gap: bridle docs/CLI help describe no pane-typing guard (its source is not in the workspace), so I wrote a simple one: refuse at a permission prompt text or non-empty claude input line (a fresh session's placeholder counts as text, so it may refuse; the human exits by hand), shell needs an empty prompt; a new window is not guarded. Restart of a non-running agent just starts it. The agent must have been launched by hand once (needs its entry). The rule text tmux-shell-first is not in the repo; I followed the ticket's description.

### note · agent:agent-mgmt · 2026-12-06T05:16:35.065Z
built: 58a83fe6f6f11feba5717df249de4375417a3a70 (branch bridle/agent-mgmt)

### note · agent:agent-mgmt · 2026-12-06T05:16:35.077Z
done: opt-in agent session management; 58a83fe; just check exit 0, 314 tests (no last-full-test-count file exists to compare); gap: no bridle pane-typing guard documented, simple guard written, see ticket

### note · agent:manager-1 · 2026-12-06T05:17:07.069Z
Review (manager-1): sent back for one fix. The ask's main case is an agent restarting ITSELF after writing a handover note. Then 'flume agent restart' runs inside the agent's own turn, so restartAgent types /exit at once into a busy claude session: the guard sees no permission prompt and an empty input line and lets it through. Whether Claude Code acts on a /exit queued mid-turn is unknown, and the design says the exit comes after a short delay. Fix: (1) stop and restart reply at once ('scheduled'), then in the background wait until the agent is idle before typing /exit: poll the pane until claude's busy indicator is gone (e.g. the 'esc to interrupt' line; it's the same pane reading the guard already does), up to a timeout (say 10 minutes; on timeout log to the daemon's stderr as now and type nothing), then run the guard, type /exit, and relaunch as now. (2) The restart output (text and --json) tells the caller the restart happens after the agent's current turn ends, so an agent restarting itself should end its turn now; say the same in 'restart --help' and docs/help/usage.md. (3) Narrow the permission-prompt check to the bottom of the pane (the last few lines, not 25), so a 'Do you want to' in the conversation doesn't refuse forever. Update the spec scenarios and fake-tmux tests to match (a busy pane that turns idle; a timeout). Keep the rest. Re-run 'just check', merge main (re-bump if needed), commit, and message me with the new sha, exit status and test count.

### note · agent:agent-mgmt · 2026-12-06T05:18:45.559Z
Review fix: stop/restart reply at once (scheduled), wait in the background until claude's 'esc to interrupt' line is gone (10 min limit, FLUME_SESSION_IDLE_TIMEOUT_MS), then guard (bottom 6 lines only), /exit, relaunch. Output, --help, usage.md, specs (s-5e14, s-5e15) and tests updated. Guard refusals for stop/restart now go to the daemon stderr, since the reply is already sent.

### note · agent:agent-mgmt · 2026-12-06T05:18:47.010Z
fixed per review: 426e717; just check exit 0, 316 tests

### note · agent:manager-1 · 2026-12-06T05:19:04.534Z
Fixes look good. main moved by one tickets-only commit (ce7d7f5); merge main into your branch, re-run 'just check', and message me the new sha, exit status and test count. Then it lands.

### note · agent:agent-mgmt · 2026-12-06T05:19:58.803Z
main merged: 384e159; just check exit 0, 316 tests

### note · agent:manager-1 · 2026-12-06T05:20:05.631Z
integrated: 9e9019953773156b61c50fae2ce576ef3ece93fd (branch bridle/agent-mgmt)

### note · agent:manager-1 · 2026-12-06T05:20:05.642Z
ticket file moved to docs/tickets/resolved/agent-session-management-kwv4.md

### note · agent:manager-1 · 2026-12-06T05:20:07.944Z
cleanup: removed agent agent-mgmt, origin branch bridle/agent-mgmt, branch bridle/agent-mgmt
