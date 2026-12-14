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
resolved: 2026-12-14T18:23:55Z
---

## The ask

Find out how flume can notify a running agent (the daemon or another agent telling it something) inside the
human's enterprise sandbox, and write it up. Try every way we know of: a waiter, as in bridle (the one the human
knows will work at work); a socket from an outside process to an agent; Claude Code's own agent-to-agent messaging
(the work agents can tell when another agent is idle); and typing into the tmux pane, which is recorded but not
to be used at work. Also say what `flume doctor` should check. This is research: a write-up and small prototypes,
not the feature.

## Design

### Questions to answer

1. **Waiter (pull, blocking).** An agent runs a flume wait command as a Claude Code background command. The
   command returns when a notice arrives, and its return wakes the agent. Prior art: `bridle agent wake` (one
   wait per session, a newer wait supersedes the old one, a timeout cap, a notice stays unread until the next
   wait or inbox acknowledges it). Find out: does it work at home; at work, does the background command run in
   the sandbox, does it hold a localhost connection to the daemon for a long time (90 min or more), and does
   its exit wake the agent. The human expects this one to work at work.
2. **Socket from outside to an agent.** Can a process outside the agent (the human-started daemon, or a plain
   script) open a connection to a running agent and get something into its context: a Unix socket or a
   localhost port the agent listens on, or anything Claude Code itself exposes? The human expects not.
   Agent to agent over sockets is allowed in the work sandbox; that is a separate case and is checked too.
3. **Claude Code's own agent-to-agent features.** What Claude Code offers for sessions on one machine to see
   and message each other: listing the other local sessions, sending one a message, seeing that one is idle
   (the work agents report they can tell this), and anything else. For each: what it does, how it works
   underneath (files, sockets, a service), whether a process that is not Claude Code can use it, whether an
   enterprise setting can switch it off, and whether it works in the work sandbox. This part gets its own
   section in the write-up: "what works in that setting".
4. **Piggyback on CLI output (pull, passive).** Every flume command's output says when notices are waiting.
   Works anywhere flume works; the agent sees it only when it next runs flume. Record it as the fallback.
5. **Typing into the tmux pane.** Already built for context notices (fl-22rj), and only for managed
   agents: agent management is off unless the workspace's configuration switches it on. Not ruled out: it
   is fine at home and avoided at work (the human's terms of use for agents). Record how it works and its
   limits, and check that every use of it is controlled by a setting the human can turn off; list any that
   is not.

6. **Can a Claude Code agent end its own session now?** The human's understanding is that it cannot ("unless
   that has changed"), which is why the daemon types the exit into its pane (fl-z6gj). Check the current
   Claude Code, without killing processes by name (rule no-kill-by-name), and record the answer.

### Words

"Notification" is flume telling an agent something; "messaging" is agent to agent, and may work differently
(i-652f, fl-z6gj). The write-up keeps them apart; question 3 is about messaging, and what it finds may also
serve notifications.

### What `flume doctor` should check

For each way that works, the check doctor could run to say whether it works on this machine (e.g. a short
wait against the daemon that returns), and what it prints when it does not. A recommendation, not built here.

### Deliverables

- A write-up, `docs/research/agent-notifications.md`: each way above, what was tried, what works at home and
  at work, the recommendation, and the doctor checks.
- Small prototypes, enough to answer the questions; not shipped code.
- A short checklist the human runs at work, by hand: commands to paste and what to report back (by email
  through bridle, as bug reports go). Nothing at work is changed beyond running it.

### Not in this ticket

Building notifications. The feature gets its own ticket, from what this finds.

---

## Intent

None. This ticket decides nothing lasting; the feature ticket that follows will.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-14 (to the advisor, verbatim): "To prototype, investigate, or try to find a solution for
Flume notifications (let's call it that), where the Flume system wants to send some type of notification to a
running agent. I need to investigate the possibilities of how that could work and how that could be
implemented within my enterprise sandbox."

The advisor listed the options (pane typing, as built; CLI piggyback; a waiter as in bridle; hooks ruled out
by rule built-for-the-work-sandbox). The human, 2026-12-14 (verbatim): "For the Flume notification, there are
a few options here. I want to investigate probably all of them, and some of this, whatever we do here, should
be folded into Flume Doctor.

The one thing that I know will work is having a Flume waiter implementation like we do at Bridle. That will
work on my work machine. I want to avoid typing into the pane in Tmux at my work. That's not a solution I'm
very comfortable with, given our TOC for using agents, and then I want to see if the socket connection works.

I feel like agents can talk to each other over sockets, and that's enabled in my enterprise sandbox, but I
don't know if an outside process can talk to an agent. I have a feeling it cannot, but I'd like to find out.

Also, something that I discovered: I'd like to have a bigger discovery on how agents can interact. The agents
at work said they can tell when another agent is idle, and so something along those lines. I don't actually
know what's capable, what's possible there through Claude messaging, Claude, that agent-to-agent
communication, and I'd love to understand and have a write-up of what works in that setting."

Advisor's note: this advisor session itself has Claude Code tools to list other local Claude sessions and
send them a message (ListAgents, SendMessage). That is likely what the work agents saw; a starting point for
question 3.

The human, 2026-12-14 (verbatim), readying it: "Yes, ready the agent notifications ticket." And: "I'm pretty
sure that waiters work in my office sandbox, but we'll find out. Then, typing in the Tmux pane: again, we're
trying to avoid it, but it's fine to do in my personal space. I think it should be: we don't need to just
rule it out as a possibility everywhere. It's just that it would need to be controlled if we use it anywhere,
which we do, and agent management needs to be something you can disable."
