---
id: fl-z6gj
title: "Why flume types into panes: intent and architecture for agents"
kind: arch-revision
created: 2026-12-14
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-upf5, fl-22rj]
---

## The ask

Record why flume types into agents' tmux panes, and the intent behind it, in the regenerative split: intent says
what flume wants (an agent can end and restart its own session; flume can notify an agent), the architecture
says how that compiles onto Claude Code (an agent there cannot exit itself, and an interactive agent is launched
in a pane, so the daemon types into panes for those two things only). Separate "notification" (flume to an
agent) from "messaging" (agent to agent). Docs only; no code changes.
