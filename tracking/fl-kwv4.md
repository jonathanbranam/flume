+++
id = "fl-kwv4"
title = "Agent session management (opt-in): flume starts, stops and restarts agents in tmux panes; restart is separate from writing a handover note"
kind = "feature"
state = "built"
created_at = "2026-12-05T16:10:08.902Z"
updated_at = "2026-12-06T05:16:35.077281107Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:agent-mgmt",
]
branch = "bridle/agent-mgmt"
commit = "58a83fe6f6f11feba5717df249de4375417a3a70"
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
