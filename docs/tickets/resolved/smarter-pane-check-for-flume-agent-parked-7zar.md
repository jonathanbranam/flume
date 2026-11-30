---
id: fl-7zar
title: "flume agent: LIVE column (yes/no/other) and refuse a launch only when the agent really runs in another pane"
kind: feature
created: 2026-11-17
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-macf]
resolved: 2026-11-30T16:07:49Z
---

## The ask

Today (fl-macf) a launch as an agent whose entry is tied to a different pane is refused unless
`--force`, so every tmux restart or moved window needs `--force`. Instead: show whether each agent
is live in `flume agent list`, and refuse a launch only when the agent is really running in another
pane. No screen parsing. Keep it simple.

## Design

### One tmux query

- `tmux list-panes -a -F "#{pane_id} #{pane_current_command} #{@flume_agent}"`, run once per
  `flume agent list` and once per launch. Nothing else is read from tmux (no screen capture).

### LIVE column in `flume agent list`

For each agent, look up its saved pane ID in the query's output:

- **yes**: that pane exists, carries `@flume_agent=<this agent>`, and runs `claude`.
- **no**: the pane carries this agent's tag but is not running `claude`, or the pane is gone.
- **other**: the pane ID now belongs to a pane with another agent's tag or no tag (e.g. tmux
  reused the ID after a server restart).

`--json` carries the same value as a field (`live`: `"yes" | "no" | "other"`). Outside tmux, or
when the tmux query fails, the column is empty (`live: null`); the list still prints (P4).

### Launch

- Refused (exit 1, nothing changed) only when some other pane carries `@flume_agent=<name>` and is
  running `claude`; the message names that pane. `--force` still overrides.
- Otherwise the launch takes over the entry and prints a one-line note when it replaced a
  different pane ID.
- This replaces fl-macf's refusal of an entry tied to a different pane.

### Not in this ticket

- Heartbeats, and any check of what is on the screen.

Specs and tests for the column, its `--json` field and the launch rule (P7).

## Discussion (for reference, not authoritative)

Parked 2026-11-17. The human: "\"stale\" panes is not a good check at all, just remove that",
"Park the idea and we can come back to it later and evaluate", and "95% of the time I never have a
problem with this. For 5% I can run --force".

Options then (advisor, 2026-11-17): 1. pane-gone check (flawed: tmux reuses pane IDs; a pane no
longer running the agent still blocks); 2. real-conflict check (chosen, above); 3. heartbeat (not
built).

The human approved the yes/no/other design, 2026-11-22 (via aide): "Let's just keep it simple. I
like your yes, no, other." ... "I'm glad we're not parsing the screen."

Go-ahead, 2026-11-30 (via aide): "Approve the smarter pain check".
