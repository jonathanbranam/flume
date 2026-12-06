+++
id = "fl-kwv4"
title = "Agent session management (opt-in): flume starts, stops and restarts agents in tmux panes; restart is separate from writing a handover note"
kind = "feature"
state = "claimed"
created_at = "2026-12-05T16:10:08.902Z"
updated_at = "2026-12-06T05:12:49.263321278Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:agent-mgmt",
]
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
