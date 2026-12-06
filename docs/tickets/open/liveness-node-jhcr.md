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

## Design

- `liveness()` in `src/core/tmux.ts` returns `yes` when the pane carries the agent's tag and runs Claude Code, whether tmux reports `claude` or `node`. Simplest rule (assumed): anything other than a known shell (`zsh`, `bash`, `sh`, `fish`) counts as running. The pane is tagged, and the tag is the real evidence.
- `flume agent restart` and `start` never open a new window for an agent whose tagged pane is running something other than a shell. Restart goes through the stop path in that pane instead.
- Tests: a fake tmux reporting `node` for a tagged agent pane counts as live. A restart in that state types `/exit` into that pane and opens no new window.

## Discussion (for reference, not authoritative)

Found by the aide in the human's trial workspace (`~/work/flume-trial-work`), 2026-12-06 ~11:14 AM ET:

- The human ran `flume agent restart --name scout` while scout was busy. Output: "flume: no unread handover note for scout; it restarts without one ... scout: restart in pane %28".
- `tmux list-panes` showed scout's original pane `%24` (tagged `scout`, command `node`) still running, and a new window `scout` (pane `%28`, tagged `scout`, command `node`) opened by the restart.
- `flume agent list` showed `scout %28 ... LIVE no` while `%28` was running Claude Code.
- The two scouts found each other over Claude Code messaging, both working on task 7z6k in the same worktree, and one backed off.
- Cause: `liveness()` compares `pane_current_command` with `"claude"` only. The restart path for an agent that isn't running (fl-kwv4: "Restart of a non-running agent just starts it") then opened a new window.

Good news from the same trial: the status line works. CONTEXT showed 67k, so the field names fl-22rj assumed are right.
