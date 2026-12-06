---
id: fl-3ubu
title: "Restart asks for a handover note first: with no unread note, flume agent restart asks the agent to write one and restarts after it does; --no-handover skips"
kind: feature
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-jhcr]
related: [fl-kwv4, fl-22rj, fl-jhcr]
resolved: 2026-12-06T16:30:28Z
---

## The ask

Today `flume agent restart` only warns when the agent has no unread handover note and restarts anyway, so the agent loses its context. The human wants restart to ask the agent for a note first, unless the caller says to skip it.

## Design

- **No unread note:** `flume agent restart` replies at once ("asked <name> for a handover note; restarts once it is written"). When the agent's turn ends, the daemon types into its pane: "Write your handover note now with `flume agent handover write`, then end your turn. You will be restarted." When an unread note exists and the agent is idle, it restarts as today.
- **An unread note already exists**, e.g. an agent that wrote its note and is restarting itself: restart as today, with no request.
- **`--no-handover`:** skip the request and restart without a note, which is today's behaviour minus the warning.
- **No note within the wait** (the same 10-minute limit as the idle wait, `FLUME_SESSION_IDLE_TIMEOUT_MS`): don't restart. The agent keeps running, and the daemon logs it to stderr. Restarting with no note is what the human wants to avoid.
- **Management off:** unchanged. Restart exits 1 with the instructions for doing it by hand.
- **The 250k automatic restart (fl-22rj):** it uses the same path, so with no note by then the agent is asked once more and restarts after writing it.
- `--json`, `restart --help`, `docs/help/usage.md`, the spec scenarios and fake-tmux tests are updated to match.

### Assumptions

- The flag is `--no-handover`, not `--force`, because `--force` already means something else on `flume agent` (launch while running in another pane). The human offered either.
- A timeout leaves the agent running rather than restarting it without a note. Change if the human prefers a forced restart.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 ~11:15 AM ET (via aide, verbatim), during the first live trial of fl-kwv4: "I sent this when scout was busy; it hasn't reacted yet. also, when requesting a restart, ideally it should first request a handover note unless --force is passed (or a similar option maybe --no-handover?)"

The same trial found fl-jhcr (restart started a second scout), which should land first because this ticket uses the same restart path.
