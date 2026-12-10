---
id: fl-g8xa
title: "A coordinator launches agents under agents: managed, into a tmux pane pool with a cap"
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

**Held for the human's design go** (changes who launches agents, the human's role; P2): not readied. The human has agreed part of the design (below); pane source and cap are still open.

## Design

Draft, partly agreed (2026-12-09):

- Agreed: flume launches the agent. An agent asks flume to (a CLI command, done through the daemon
  so it works from a sandboxed agent, P4); the agent never drives tmux or claude itself.
- Agreed: allowed only when agent management is on (`agents: managed`). Off, the command refuses
  and says the human launches agents.
- Agreed: no permission per role. With `agents: managed` on, any agent may make the call.
- Proposed (advisor, KISS): no new launch command. `flume agent start --name <n>` today launches a
  registered agent in its own pane; extend it to an agent staged with `flume agent stage` (fl-dbja,
  shipped in 0.20.0) that has no pane yet. The staged brief, project and role are used as for a
  human launch. Flume picks the pane (below) and tags it `@flume_agent=<name>`.
- The entry is registered exactly as a human `flume agent` launch does, so list, prime, idle
  notices and handover work unchanged.

### Open for the human

- Where the new agent's pane comes from: a human-set pool (a tmux window) or a new window flume
  opens?
- A cap on live agents: wanted? If so, refuse past it (the report's suggestion) or queue?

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
