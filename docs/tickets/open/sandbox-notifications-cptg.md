---
id: fl-cptg
title: "Agent notifications: re-run the fl-upf5 checks in the Claude Code sandbox"
kind: research
created: 2026-12-15
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-upf5, fl-z6gj]
---

## The ask

fl-upf5 tried every way to notify a running agent with no sandbox, because `socat` was missing on remus. The
human has now installed it. Re-run three of its checks with Claude Code's Linux sandbox on, and record the
results in `docs/research/agent-notifications.md`: the waiter, the socket push, and an agent ending its own
session.

The human, 2026-12-15 UTC (via advisor, m-0919, verbatim): "socat just installed now". And earlier (m-0915):
"I approve the orchestrator installing socat if possible. If not share the command and I will do it."
The advisor asked the orchestrator to schedule this re-run.
