---
id: fl-hjfb
title: "flume doctor: test which capabilities work in this environment or sandbox"
kind: feature
created: 2026-12-11
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-2b5x]
related: []
resolved: 2026-12-12T01:18:07Z
---

## The ask

A way to run tests that show which capabilities work in a given enterprise or sandbox environment. Today the human finds out one surprise at a time (2026-12-11: the status line cannot be changed at work).

## Design

- One command, `flume doctor`. It tries each capability flume relies on and prints a line for each: ok, failed, timed out or unknown, with the reason, and what flume loses without it. `--json` too.
- Each check runs on its own, with its own short timeout. One that fails, hangs or crashes is a result, and the rest still run.
- It is run twice, because the answers differ: by the human in their own shell, and by an agent inside the sandbox. The output and the saved result say which one it was.
- It changes no settings, starts no daemon and types nothing into a pane. Test files are its own and are removed.

### Saved results

- Each run is saved as one YAML file in the flume root: `environment/<UTC timestamp>-<shell|agent>.yaml`. It holds the time, where it ran, the flume, Claude Code and OS versions, and every check's result. Earlier results are kept.
- The daemon writes and commits it. With no daemon reachable (itself a result), the command writes the file itself, uncommitted; when it cannot write there either, it prints the result and says it was not saved.
- `flume doctor --last` prints the latest saved result of each kind (shell, agent) without running anything.
- Neither the output nor the file holds names, paths or task text, so the human can send it from work.

### Informing the config

- Where a config key fits a failed check, the line names it: for example, tmux does not answer, so leave `agents: managed` off.
- Flume only suggests. It does not change the config or its own behaviour from a saved result; the human, or an agent they ask, edits the config.

### Checks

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

A new check is added when work turns up a new surprise.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "Yes we need to have some ability to run tests to determine capabilities in a given enterprise or sandbox environment".

Serves P4 (works in an enterprise sandbox).

The advisor drafted the checks and asked whether flume should only report, or also save the results and adapt. The human, 2026-12-11, verbatim: "I'd suggest some kind of flume command that can run various tests with timeouts and error handling and report the results which are stored somehow in the flume repo with a timestamp. That can be used to inform flume config"

Advisor's assumptions: "the flume repo" is the tasks repo (the flume root), not flume's source; "inform" means suggest, not change the config; the file layout and `--last`.
