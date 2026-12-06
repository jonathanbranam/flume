---
id: fl-kwv4
title: "Agent session management (opt-in): flume starts, stops and restarts agents in tmux panes; restart is separate from writing a handover note"
kind: feature
created: 2026-12-05
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-b6z4, fl-22rj, fl-q9gy]
resolved: 2026-12-06T05:20:05Z
---

> **Intent change (P8), confirmed by the human 2026-12-05:** "yes, definnitely. that flume principle is wrong. Flume supports both modes of operation: managing agents or tracking them, at the user's discretion." docs/flume.md's Agents bullet is updated in this ticket to say so.

## The ask

Optional agent session management in flume, off unless a workspace's configuration switches it on. When it is on, flume can start, stop and restart agents. A restart is requested separately from writing a handover note. Every agent is a foreground, interactive Claude Code session in a tmux pane, as `flume agent` runs them today. This is part of dogfooding: the human switches it on for flume's own workspace. The human wants flume to become the future of their work, personal and at their job.

## Design

### The switch

- docs/flume.md's Agents bullet says flume either tracks agents or manages them (starts, stops, restarts), at the user's choice.
- `agents: managed` in the workspace's `.flume/config.yaml`. With it absent, everything behaves as today.

### Start and stop

- Agents run in tmux panes, using what `flume agent` already has (the pane tag `@flume_agent=<name>`), made a little more resilient where needed.
- `flume agent start <name>` opens a shell window and types the launch command into it (rule tmux-shell-first), or reuses the agent's saved pane.
- `flume agent stop <name>` types the exit command into the agent's pane.

### Restart with a handover note

- `flume agent restart` is a separate command from `flume agent handover write`. Writing a note never restarts.
- With management off, it exits 1 and prints:
  ```
  Sorry, agent session management is not enabled in this workspace.
  Please ask the human to exit the agent and restart it:
    /exit   (in the agent's pane)
    flume agent --name <name>
  ```
- With management on, the daemon types the exit command into the agent's pane, then the launch command after a short delay. The relaunch picks up the unread handover note (fl-b6z4).
- `restart` warns, but does not refuse, when the agent has no unread note.
- Anyone may run `start`, `stop` and `restart` on any agent (`--name N`, else `AGENT_NAME`): an agent on itself, the human, or another agent. Flume has no permissions model.

### Not in this ticket

- Stop all, resume all, and bringing agents back after a reboot: a later ticket (fl-q9gy). It may need machine-level configuration.

### Assumptions

- Typing into a pane must never answer a permission prompt, nor clobber a line the human is typing. The worker checks how bridle guards this and copies it, or records the gap.
- The human can always stop or restart any agent by hand (P2).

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

Notes from the aide: this follows the dogfooding research (docs/research/dogfooding.md, part 3, tickets 4 and 5). It chooses the tmux pane approach the human named, and skips the spike's comparison with Claude Code's background sessions. Context reporting and automatic handover are a separate ticket.

Open points for the human:

- Who may run `flume agent restart`: only the agent on itself, or also the human and other agents (a manager restarting a worker)?
- Is "stop all" and "resume all" (`flume agent stop --all`, `agent up` after a reboot) part of this ticket, or later?

The human, 2026-12-05 (via aide, verbatim), answering the aide's questions: "1. yes, definnitely. that flume principle is wrong. Flume supports both modes of operation: managing agents or tracking them, at the user's discretion. 2. anyone, flume doesn't enforce a permissions model currently 3. Stop all, resume all, and reboots are a later ticket. I rarely restart my laptops. Also this might need machine-level configuration"
