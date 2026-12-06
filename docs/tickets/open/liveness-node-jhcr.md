---
id: fl-jhcr
title: Agent liveness misses Claude Code running as node, so restart starts a second copy of a running agent
kind: bug
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-kwv4]
---

## The ask

flume decides an agent is live only when its tmux pane's current command is `claude`. On this machine Claude Code shows as `node`, so a running agent is reported LIVE no, and `flume agent restart` treats it as not running and starts a second copy in a new window. In the human's trial (2026-12-06) two scouts then worked on the same task in the same worktree. Fix the check so a running Claude Code session counts as live, and make sure restart never starts a second copy of an agent that is running.
