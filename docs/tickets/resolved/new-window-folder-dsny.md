---
id: fl-dsny
title: agent start and restart --new-window open the agent in the workspace folder, not its project repo
kind: bug
created: 2026-12-07
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym, fl-xxrv]
resolved: 2026-12-07T18:57:14Z
---

## The ask

`flume agent start|restart --new-window`, and the automatic context restart when the agent's pane is gone, open the tmux window in the workspace folder, and the launch command has no `cd`. The agent's Claude Code session then runs outside its project repo. Agents are launched the documented way from their repo (`cd <work-repo> && flume agent ...`), so a restarted agent ends up somewhere other than where it started. Found by the fl-xxrv audit (read in code and checked by the advisor: src/daemon/server.ts:137,139 pass the workspace folder; src/daemon/sessions.ts:101 opens the window there; context restart in src/daemon/context.ts:63).

## Design

- Record on the agent's entry the folder it was launched in (`flume agent` knows it), and open a new window there; fall back to the workspace folder when the entry has none.
- design/specs/agent.md says which folder the new window opens in, with a scenario; test it.

## Discussion (for reference, not authoritative)

Advisor's assumption: the launch folder, not `<workspace>/<project>`, because a project's repo folder name need not equal the project name and an agent may be launched in a subfolder.
