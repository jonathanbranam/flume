---
id: fl-upf5
title: "Agent notifications: what reaches a running agent in the work sandbox"
kind: research
created: 2026-12-14
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

Find out how flume can notify a running agent (the daemon or another agent telling it something) inside the
human's enterprise sandbox, and write it up. Try every way we know of: a waiter, as in bridle (the one the human
knows will work at work); a socket from an outside process to an agent; Claude Code's own agent-to-agent messaging
(the work agents can tell when another agent is idle); and typing into the tmux pane, which is recorded but not
to be used at work. Also say what `flume doctor` should check. This is research: a write-up and small prototypes,
not the feature.
