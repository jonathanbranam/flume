---
id: fl-878v
title: Flume saves an agent's model and reuses it on start and restart
kind: feature
created: 2026-12-11
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-g8xa]
resolved: 2026-12-12T00:52:40Z
---

## The ask

Flume remembers the Claude model an agent was launched with and uses it again on every start and restart. Today `flume agent --name w1 --model opus` passes the model to claude but does not save it, so `flume agent restart` relaunches on Claude's default model.

## Design

- `--model <m>` on `flume agent` and on `flume agent stage` is saved in the agent's entry. Flume does not check the value; claude does.
- A model given after `--` (`-- --model opus`, or `--model=opus`) is saved the same way.
- A launch with no model given uses the saved one. This covers `agent start`, `agent restart` and a launch by hand.
- A model given at launch wins over the saved one and replaces it.
- `--model default` is passed to claude and saved like any other value; it is the way back to Claude's default.
- With none saved and none given, flume passes no `--model`, as now.
- `flume agent show` prints the model, also with `--json`.
- The agent and cli specs change with it.

### Not in this ticket

- Default models per role, project or workspace.
- Following a `/model` change made inside a session.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "do flume agents record their claude model choice and is that configurable?" The advisor found they do not, and that a restart loses the model, and proposed saving it on launch and stage. The human, the same day, verbatim: "yes add model to agent restarts."

The details in Design (a model after `--`, `default`, what wins) are the advisor's assumptions. Related: fl-g8xa, where a coordinator launches workers and will want to choose their model.
