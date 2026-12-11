---
id: fl-g8xa
title: "A coordinator launches agents under agents: managed, into 6-up epic windows with a cap"
kind: feature
created: 2026-12-09
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-dbja, fl-2fde]
---

## The ask

Under `agents: managed`, let a coordinator launch a brand-new agent itself, into a pane from a human-configured tmux pane pool, refused past a human-set cap. Today only the human launches agents (`flume help usage`, "Who runs what"), and `agent start` only restarts an already-registered, already-tagged agent. From the human's mailed report (found in 0.18.0).

**Held for the human's design go** (changes who launches agents, the human's role; P2): not readied. The human answered every open point on 2026-12-11; the design below waits only for their go.

## Design

- Flume launches the agent. An agent asks flume to (a CLI command, done through the daemon so it
  works from a sandboxed agent, P4); the agent never drives tmux or claude itself.
- Allowed only when agent management is on (`agents: managed`). Off, the command refuses and says
  the human launches agents.
- No permission per role. With `agents: managed` on, any agent may make the call.
- No new launch command. `flume agent start --name <n>` today launches a registered agent in its
  own pane; extend it to an agent staged with `flume agent stage` (fl-dbja, shipped in 0.20.0)
  that has no pane yet. The staged brief, project and role are used as for a human launch. Flume
  picks the pane (below) and tags it `@flume_agent=<name>`. The entry is registered exactly as a
  human `flume agent` launch does, so list, prime, idle notices and handover work unchanged.

### Where the pane comes from (standard behaviour; configurable later)

- Agent windows are 6-up: at most 6 agent panes in a window, laid out tiled.
- Windows are grouped by epic. `agent start --task <id>` (or `--epic <id>`) gives the agent's
  epic: the task's parent epic, or the epic itself. Flume marks each agent window with its epic
  (a window option, `@flume_epic`, and the window's name).
- To place an agent, flume looks, in order, for:
  1. an idle shell pane (no agent tag, shell at its prompt) in a window of the agent's epic;
  2. a window of that epic with fewer than 6 panes: split it and re-tile;
  3. else a new window for that epic: a shell window first, then the command typed into it.
- No epic: the same steps with the window of the agent that asked (its coordinator) in place of
  the epic's window; when it is full, a new epic-less window (`@flume_epic` empty, named
  `agents`). Started by the human outside any agent pane: an epic-less window.
- Flume never opens a window when a reusable pane or a window with room exists.

### Cap

- At most 12 agents in total (config `agents.max`, default 12). The count is every registered
  agent that is not done: running, idle or waiting for the human all count.
- Past the cap, `agent start` refuses, names the cap and the count, and starts nothing. No queue.

### An agent is done: `flume agent done`

- A new command an agent runs when its work is finished and it is not expected to restart.
  Distinct from `agent stop` (which expects a later start or restart).
- Flume ends the agent's session, clears the pane's `@flume_agent` tag and leaves the pane open at
  its shell (so its scrollback stays readable and the pane is reused by the next launch).
- The entry is marked done: it no longer counts toward the cap, and `agent list` shows it as done
  until `agent prune` removes it.

### Assumptions (advisor, 2026-12-11; change on the human's word)

- Epic from `--task`/`--epic` given by the caller, not guessed: KISS; flume cannot know a staged
  agent's work otherwise.
- Done entries are kept (marked done) until pruned, not removed at once: the record stays
  readable (P6); `agent prune` already exists.
- "Idle shell" uses flume's existing test (the pane's shell has no child processes).

### Not in this ticket

- Role files listing the tools each role may use (pattern on bridle's): an idea for later, not now.
  Recorded on fl-2fde (role-specific settings).

## Discussion (for reference, not authoritative)

The human's mail, 2026-12-09 12:56 PM ET, attachment `flume-coordinator-launches-agents.md` (kept at `/home/jbranam/work/flume-work/.bridle/inbox/mail/srdgopaa17ph1s3hsr7du0tdrcta8s280qr286g1/flume-coordinator-launches-agents.md`). Excerpts, verbatim:

"With `agents: managed` on, and some human-configured bound on concurrency and pane allocation, a coordinator should be able to launch a brand-new agent itself -- not just restart one that already exists"

"If `max_concurrent` agents are already live, a sixth `agent launch` should fail clearly [...] rather than either silently doing nothing or (worse) spawning outside the pool"

"We think the human-in-the-loop default should stay (this is explicitly opt-in, under `agents: managed`, with an explicit pane pool and cap the human sets), but a coordinator that already has the authority to decide what work starts next should be able to actually start it, within bounds the human configured up front."

The human, 2026-12-09 (to the advisor, verbatim): "The coordinator would not be launching the
agents themselves, really, but they would be calling Flume to launch the agents, just to be clear.
This is part of that: that would only be allowed if agent management is turned on.

I guess, I don't know. I'm not a big fan of too many permissions here. That's been biting me in the
ass with Bridle. I would just say that if Flume can manage agents, if that flag is turned on, then
any agent should be allowed to make those calls. I think that's just the very simplest thing.

The other approach we would need to do is not something I want to build right now, but we could
have our agent role files specify the tools they're allowed to use. We have this in Bridle, so it's
something we could potentially pattern on, but the way Bridle works, I don't know. I keep having to
go manually edit some TypeScript file. I don't know why."

The human, 2026-12-11 (to the advisor, verbatim), on the advisor's proposal of a new tmux window per
agent: "I really don't want my agents in different tmux windows. So, I need some control over that.
flume can inspect my tmux configuration completely, right? It can look through all my sessions and
windows and panes, right? And it can inspect the size and layout and everything?

So, I would just have it use some standard options. Future we can make it configurable. My common
layout is a 4-up or 6-up layout with agents. I use it constantly. There's enough room for that many
agents in a window but no more. So, I only add a new window when my 6-up is full, or I organize the
agents into windows by task or epic or theme.

I want a pane assigned to an agent, but what I'm seeing at work is that some agents are short-lived
and some are long-lived; we've made a "coordinator" role that is similar to our pm-1 + manager
here; it also has some duties of the aide/advisor so it isn't highly specialized, but in particular
it is in charge of running an epic: launching and coordinating a separate agent worker for each task
in an epics and sequencing them or running them in parallel."

Their answers to the advisor's four questions, 2026-12-11, verbatim:

"1. 6-up
2. organize workers into windows by epic; no epic, same window as coordinator, if window full, a new
"epic-less" window; i don't know if flume itself can do this; it might need to be handled by the
coordinator
3. yes. leave the pane open; clear the variable; this is a flume command that an agent runs - it is
distinct from "stop" it means the agents is DONE and not expected to restart
4. sure, we can cap at like 12. the cap is on total agents, not running agents and sometimes they
sit idle waiting for me"

Advisor's note on 2: flume can do the placement itself if the caller names the task or epic
(epics are task parents in flume), so the coordinator does not drive tmux.
