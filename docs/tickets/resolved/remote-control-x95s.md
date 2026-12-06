---
id: fl-x95s
title: Agents register with Remote Control by default when agent management is on (remote_control setting)
kind: feature
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-kwv4, fl-22rj]
resolved: 2026-12-06T17:03:46Z
---

## The ask

With agent management on (`agents: managed`), every agent flume launches should show up in Claude Code's Remote Control, as bridle's interactive sessions do, so the human can reach any agent from the phone or another device. It is a setting, on by default when management is on.

## Design

- When `.flume/config.yaml` has `agents: managed`, `flume agent` launches Claude Code with `--remote-control <rc-name>` next to the `--name` it already passes. Every path that launches an agent does the same: a launch by hand, `start` and `restart`'s relaunch.
- Setting: `remote_control: true|false` in `.flume/config.yaml`. With management on it defaults to `true`; `false` turns it off. With management off, flume adds nothing (unchanged), unless the setting is `true`.
- `<rc-name>` is the agent's name, plus `-<project>` when the agent has a project (e.g. `scout-trial-proj`), so agents with the same name in different workspaces can be told apart. Bridle names its sessions the same way (`--name orch-remus-home --remote-control orch-remus-home`).
- `--remote-control` given after `--` by the human wins: flume doesn't add a second one. Add it to the list of claude options flume checks for conflicts.
- `flume help setup` and `usage`, `design/specs/agent.md` and the tests (the launch arguments with the setting on, off and defaulted) are updated to match.

### Assumptions

- The Remote Control name includes the project. The alternative is the bare agent name, which is simpler but ambiguous across workspaces.
- Remote Control may be disabled where enterprise policy blocks it. Management is opt-in and the setting can be turned off, so the sandbox is not affected (P4).
- Per-role settings come later (separate ticket); this is one workspace-wide setting.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (via aide, verbatim; "Vital" is dictation for "bridle"): "We also need another change to agent management that I haven't realized: I want all my agents, by default, to show up in remote control. Vital does this for interactive agents. I'm not exactly sure how, but that should always be done. In the end state, or this should be a configuration option as well. The default is that, if agent management is on, all agents register with remote control. ... For now, I just want that, if agent management is on, every agent should be registered with remote control."

How bridle does it, checked by the aide: the orchestrator's `claude` process (launched by `bridle session orchestrator`) runs with `--name orch-remus-home --remote-control orch-remus-home`. `claude --help`: "--remote-control [name]  Start an interactive session with Remote Control enabled (optionally named)".
