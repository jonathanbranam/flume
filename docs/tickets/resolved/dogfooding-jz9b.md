---
id: fl-jz9b
title: "Dogfooding: what flume needs to host its own development, with plug-in parts and optional agent management"
kind: research
created: 2026-11-30
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-acpm, fl-srst]
resolved: 2026-11-30T18:01:59Z
---

## The ask

Find out what it would take to develop flume on flume (dogfooding), and propose the path. Along
the way, work out how flume can be built from distinct parts the human can opt into and combine
(plug and play), unlike bridle, where much is all or nothing. One such part is optional agent
management: off in the enterprise sandbox, on for the human's own projects.

> **Intent and principle note (P8):** optional agent management bends the agents intent draft
> (fl-acpm: i-bf0d "the human starts", i-ad05 "tracks only"). No principle or in-force doc says
> flume never manages agents (searched 2026-11-30); P4 already allows a capability that is off
> or absent in the sandbox. Any intent change from this research waits for the human's word.

## Design

Not designed yet. Research only; the proposal comes to the human before any build ticket.

### To find out

1. **Gap to dogfooding.** What flume lacks today to host its own development in place of bridle:
   tasks and tickets, workflow, agents, messaging, UI, handovers, the state on disk. The smallest
   set that would let flume's own work move over, and what can stay on bridle for a while.
2. **Parts and how they plug together.** Name the distinct parts and what each needs from the
   others, for example:
   - tasks and workflow (flume's core)
   - agent messaging, within and across projects (bridle has it)
   - an email gateway (bridle has it)
   - the web UI: tasks and tickets, system status, reading documents, document comments and
     review (bridle's gateway has all of these; its comments and review never worked right)
   - agent management (below)
   For each: can it run alone, what does it share (identity, the daemon, the files), and is it
   off by default. Could some be bridle's pieces adopted or reused, or must they be rebuilt.
3. **Optional agent management.** Off: flume works as today in the sandbox. On (the human's own
   projects):
   - start and stop agents
   - track each agent's context use automatically
   - hand over automatically when an agent reaches its context limit
   - shut down and resume every agent across the system, cleanly
   - idle shutdown, opt in per agent: no interaction and no message for a configurable time
     (for example 2 hours), and the agent writes a handover note and shuts down cleanly
   CLI first; then a UI, served over Tailscale, that lists running agents and can shut them all
   down cleanly and restart them. Also fits with the earlier work to keep waiting cheap.
4. **What it means for the principles and intent**: which drafts (fl-acpm, fl-srst) and which of
   flume.md's lines would need the human's word.

### Output

A findings write-up on this ticket (or under docs/research/), with the proposed parts, the order
to build them and the build tickets to file.

## Discussion (for reference, not authoritative)

The human, 2026-11-30, verbatim:

"I'd like to start a research ticket on what it would take to start dogfooding Flume on Flume.
Part of this is, in my mind, a capability that I want with the new Flume system that does not
exist with Bridle: an easier way to opt in or optionally combine different tools together to
build a complete system. With Bridle, there are some independent pieces, but a lot of it is all or
nothing. What I'm looking for with Flume is where some distinct parts can plug and play.

In particular, the bridle messaging between agents is pretty useful. I can have agents that
communicate with each other between projects, and then I have the email gateway set up. I also
have the bridle UI gateway, and those seem like, in some ways, separate pieces. The Flume UI would
be a separate piece, but some of those pieces probably all come together.

The bridle gateway has tasks and tickets, as well as the system status pages, as well as the
document reading pages, and includes the commenting/document review stuff, which has never really
worked right. I'd love to be able to adopt pieces of something with the Flume solution.

I'm not sure how some of that would work, but it's just kind of an idea I'm thinking of. The kind
of concrete goal would be: what would we need to get Flume development hosted on Flume?

One piece of that is something that is, I think, overstated somewhere in the principles or
intent: that Flume will never manage an agent, and that's not actually true. Flume needs to have
optional agent management, and so the system should work fine in my enterprise sandbox with no
agent management, with that toggled off. It should also work with that toggled on, so that I can
use Flow to manage my agents for my own personal projects.

The key pieces for agent management within my personal project are:
- starting and stopping agents
- automatically handling tracking context
- automatically handling a handover when context limits are reached
- a system-wide way to shut down and resume agents

Ideally, what I would want from Flume is a UI-based solution where I can view my running agents
and tell them all to cleanly shut down, and then tell them to restart. The UI solution would be
secondary to a CLI solution, of course, so the CLI could definitely come first. The UI, with a
hosted UI on Tailscale for agent management, really lets me cleanly shut things down and turn
them back on.

And I would also want somewhere in Flume. We've talked about minimizing the waits and the impact
of waiting, but I would also have a system of shutting down idle agents. I would decide which
agents would opt in and out of this.

An idle setting: if I don't interact with it and it doesn't receive any messages for 2 hours or
some configurable timeout, then it would do a clean shutdown on its own, write a handover note,
and shut down."

Advisor, 2026-11-30: the "never manages agents" wording was not found in docs/principles.md,
docs/flume.md or the specs. The nearest are the fl-acpm draft's i-bf0d ("a Claude Code session the
human starts through flume") and i-ad05, and the specs' "flume never starts the daemon" (about
the server, not agents). "Flow" in the quote is read as "Flume".
