---
id: fl-ys2v
title: Filing bugs with flume from other flume projects, and messages between them
kind: feature
created: 2026-12-12
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-2ht9, fl-ubb3, fl-g4yx, fl-9v4u]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task ggj2.

## The ask

A streamlined way, on the human's own machine, for the flume projects there to file bugs with flume itself and to exchange messages with it about them. It is for dogfooding flume: the sender needs to be sure the message has a way to arrive.

For the time being the human expects to keep all flume work on one machine (remus), and to use Claude Code's own messaging between agents of different flume workspaces.

## Design

Not designed yet. To decide with the human:

- What is missing today. `flume help bug` prints a report template that the filing project keeps in its own repo; nothing there delivers the report to flume or brings the answer back.
- Whether Claude Code's messaging between agents is enough for now, with flume only documenting how to use it, or flume needs a command of its own.
- Where a report lands on flume's side while flume's own tickets are still in bridle (fl-g4yx).

---

## Intent

Not written yet. To be written with the human before this ticket is readied, by the guidance in fl-9v4u.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the aide, verbatim): "Communicating between Flume projects and Flume itself. This is when I'm on my local personal work: I want a more streamlined way for Flume projects to be able to file bugs and communicate with Flume, just in particular with this question of bugs."

And: "I guess for the dogfooding with Flume, to be sure that we have a way to send messages."

And: "I think for the time being, I can keep all of my Flume work on Remus, and that should ameliorate some of the issues of communication. We should be able to use Claude Code messaging directly for communication between Flume workspaces because the agents can message each other directly."
