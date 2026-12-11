---
id: fl-hjfb
title: "flume doctor: test which capabilities work in this environment or sandbox"
kind: feature
created: 2026-12-11
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

A way to run tests that show which capabilities work in a given enterprise or sandbox environment. Today the human finds out one surprise at a time (2026-12-11: the status line cannot be changed at work).

## Design

Draft (advisor, 2026-12-11), for the human's review:

- One command, `flume doctor`. It tries each capability flume relies on and prints a line for each: ok, failed or unknown, and what flume loses without it. `--json` too.
- It is run twice, because the answers differ: by the human in their own shell, and by an agent inside the sandbox. The output says which one it was.
- It changes nothing: no settings edited, no daemon started, nothing typed into a pane. Test files are its own and are removed.
- The output holds no names, paths or task text, so the human can send it from work.

| Check | What needs it |
| --- | --- |
| node and git are found, with versions | everything |
| the daemon answers on localhost | task commands |
| the workspace and tasks repo can be read, and written | which work must go through the daemon |
| tmux answers, and panes and their tags can be read | liveness, agent management |
| the agent's name reaches its commands (`AGENT_NAME`) | identity |
| the Claude Code session ID reaches its commands | context from the transcript |
| the session's transcript can be found and read | context from the transcript |
| `flume statusline` has run for this agent | context from the status line |

### Open for the human

- Is this list right? Which work surprises should it have caught?
- Should flume keep the result and adapt to it, or only report it? Advisor's pick: only report.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "Yes we need to have some ability to run tests to determine capabilities in a given enterprise or sandbox environment".

Serves P4 (works in an enterprise sandbox).
