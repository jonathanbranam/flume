---
id: fl-22rj
title: "Context reporting: flume statusline sends each agent's context use to the daemon; a handover notice at 200k and a restart at 250k"
kind: feature
created: 2026-12-05
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-kwv4]
related: [fl-kwv4]
resolved: 2026-12-06T05:24:26Z
---

## The ask

Flume knows how much context each agent has used, and tells the agent when it is time to hand over. This is critical to how the human works. Claude Code reports context to a status line command, so flume ships one, and its setup guide shows the human how to add it to Claude Code's settings.json. One default setting for every agent at first; per role later.

## Design

### Reporting

- `flume statusline` is a Claude Code status line command. It reads the session JSON Claude Code passes on stdin, sends the agent's context use to the daemon (keyed by agent name and session), and prints a short status line.
- `flume agent list` and `flume agent show` gain the context used (`--json` too).
- `flume help setup` explains how to add `flume statusline` to Claude Code's `settings.json`.

### Thresholds (one default for all agents and roles)

| At | The agent is told |
|---|---|
| 200k tokens | "It may be time to write a handover note and restart." |
| 250k tokens | "Write a handover note now. You will be restarted in 5 minutes." With management off (fl-kwv4), it asks the agent to write the note and ask the human to restart it. |

- Built-in defaults: notice at 200k, final notice at 250k, restart 5 minutes after the final notice. All three are settings in the workspace's `.flume/config.yaml`. Per-role settings come later.
- With management on, the 250k restart uses `flume agent restart` (fl-kwv4) after the delay.

### Assumptions

- Agents are told through the output of their next flume command and, with management on, by typing the notice into their pane when idle (as bridle does).
- The worker confirms which context figures Claude Code's status line JSON carries, and falls back to the session transcript if needed.

## Discussion (for reference, not authoritative)

The human, 2026-12-05 (via aide, verbatim, dictated):

"Yeah, I definitely want to do B because otherwise we're relying way too much on bridle.

When I think for dogfooding, what I really want is, I think, a ticket for agent management within flume, because I do want flume to be the future of my work at some point (both personal and at my job). I want to test these things out in a similar context to you, both kind of bridging the personal and work-related things.

I think what I would actually want to do here, as part of the dogfooding work, is just add agent management to flume. This should be something that's fully opt-in or opt-out, fully controlled by configuration. I would just turn that on here, and then we need to work on that ticket. That's going to be a fair amount of work, but the main points of that ticket are that I want flume to be able to start and stop agents.

Every agent is going to be a foreground interactive Claude Code agent at this point, because that's compatible with work, and I think it's okay for this point in time. Agents will be spawned by working with tmux panes and writing in those panes. We'll use what flume has for that, and then maybe possibly beef it up just a little bit to make it a little more resilient.

The main things I want for an agent tool to do are:

* Restart itself with a handover note.

We've already got the handover note written in bridle. Writing the handover note causes a restart, which is not the behavior I want. I want those to be separate behaviors, which is what we have now.

In Flume, you can write a handover node, and then it's a separate command to request a restart. If that's disabled, then it exits 1 and says, "Sorry, agent session management is not enabled in this workspace. Please ask the human to exit the agent and restart it." That should list the commands for the human operator to use.

If session management is enabled, then we do what Bridle does, I believe: the daemon will write into the tmux pane of the agent, I believe, the exit command and the restart command after a small delay.

The only other major thing that we need for this to work effectively is context session context management. That's a really critical thing that I heavily rely on, and I think it is critically important. We need context reporting for Flume, and it's going to be interesting to fix because I think we may have a system-wide Bridle. We use the status line for that in Bridle, so we would need instructions for the user when creating their Flume workspace on how to set up the proper Claude Code settings.json to add a Flume command to the status line.

I think those are the two major tickets. With the context reporting ticket, we would also have the daemon managing context and have some configuration very much like what we have in Flume, I think, for each. Generally in Bridle, I think I have it per role. In Flume, it would be something similar, but we could just keep it simple at the beginning and have one system-wide setting, and that would be like the default.

For every agent in any role, they would get a prompt. I would bump it up to 200k: it might be time to restart and write a handover note. At maybe 250, have the system say, "You need to write a handover note now. You're going to be restarted in 1 minute or 2 minutes," or something like that."

("handover node" is dictation for "handover note".)

Notes from the aide:

- The human's user-level `~/.claude/settings.json` already runs `bridle statusline`, and Claude Code takes only one status line. Options:
  - a project-level `.claude/settings.json` in the flume workspace, which overrides the user setting there (the aide's pick);
  - or `flume statusline` calls another command and passes its output on.
- Depends on fl-kwv4 for the automatic restart, but reporting and the 200k notice work without it.

Open points for the human:

- Is "one system-wide setting" the workspace's `.flume/config.yaml` (the aide's pick: it travels with the workspace), or a machine-wide `~/.flume` setting?
- 2 minutes between the 250k notice and the restart: is that right?

The human, 2026-12-05 (via aide, verbatim): "4. yes, context threshold in the workspace. IDK about the 2minutes, does bridle have a setting for that? 2 minutes feels like enough for most agents, but I'm fine with longer as needed. 5 minutes is fine."

Aide's answer: bridle has no delay setting. It nudges at 200k, writing the note is what triggers the restart, and nothing is forced before 300k.
