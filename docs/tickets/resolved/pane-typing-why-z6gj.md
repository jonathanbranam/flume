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
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task d4uh. The warning before an agent ends is flume task ju64.

**Changes intent and the architecture: waits for the human's explicit word (P8).**

## The ask

Record why flume types into agents' tmux panes, and the intent behind it, in the regenerative split: intent says
what flume wants (an agent can end and restart its own session; flume can notify an agent), the architecture
says how that compiles onto Claude Code (an agent there cannot exit itself, and an interactive agent is launched
in a pane, so the daemon types into panes for those two things only). Separate "notification" (flume to an
agent) from "messaging" (agent to agent). Docs only; no code changes.

## Design

Docs only. The worker copies the intent and provenance below to a new area, `docs/intent/agents.md` and
`docs/provenance/agents.md` (form as in workspaces.md), appends the IDs to `docs/intent/.ids`, and makes these
changes to `docs/architecture.md`:

### architecture.md: "How the parts communicate"

Replace the "Daemon to agent" bullet with:

- **Daemon to agent, notifications** (i-652f): not built yet (options: docs/research/agent-notifications.md). Until then a
  notice such as "your context is high" is typed into the agent's tmux pane. It moves to notifications once
  they exist, and is no longer typed.
- **Ending an agent's session** (i-54fe): the agent ends its own session by signalling its own Claude Code
  process, by its process ID (Claude Code gives it to the agent's commands), never by name. Where that is not
  possible, the daemon ends it from outside, as below. In Claude Code's Linux sandbox it is not possible: the
  agent's commands cannot see that process.
- **Typing into a tmux pane**, only when the workspace switches management on, and only for what the Claude
  Code harness allows no other way:
  - ending an agent's session where it cannot end itself;
  - launching an interactive agent: it is started by typing its command into a pane, where the human can use it
    too.
  Nothing else is typed into a pane.

Add to the "Agent to agent" bullet: "Messaging between agents is separate from notifications, and may work
differently; it is not decided."

### architecture.md: "What the environments allow"

Add a row to the table:

| | Sandbox (work) | No sandbox (home) |
|---|---|---|
| Background agents (no pane) | not allowed | not in flume; if added, launched directly in the background, as bridle does, and only when the configuration switches them on |

And the typing row, beside "Flume starts agents in tmux": "Flume types into panes: only if the human switches
management on (avoided at work) | only if the human switches it on".

### Found by fl-upf5

The ticket first assumed a Claude Code agent cannot exit itself (the human: "unless that has changed"). fl-upf5
found it can, with no sandbox, by signalling its own process (`docs/research/agent-notifications.md`, section
6), so the architecture text above was revised; the intent is unchanged. fl-cptg then found it does not work in
the Linux sandbox with default settings: the process ID names nothing inside it. Work is not tested; it is on
the checklist in that write-up.

Not tried: the daemon or flume's launcher, both outside the sandbox, ending the session by process ID when
the agent asks through the CLI. If that works, typing the exit is not needed at all.

---

## Intent

New area: agents.

## i-54fe An agent can end its own session and start again

An agent flume runs can end its own session, when its work is done or its context is getting full, and be
started again with a fresh context, without the human stepping in.

Why: work outlives one session's context, and ending and restarting a session should not need the human. How
this is met depends on the harness: on Claude Code it needs the daemon's help (see the architecture).

## i-652f Flume can notify a running agent; notifications are not messaging

Flume can send a notification to a running agent: flume telling the agent something it should know now, such
as that its context is high. A notification goes from flume to an agent. Messaging, from one agent to another,
is a separate thing and may work differently.

Why: flume needs a way to reach an agent that does not depend on typing into its pane, and agent-to-agent
messaging may be handled another way, so the two words are kept apart.

---

## Provenance

### i-54fe

- The human, 2026-12-14 (to the advisor, dictated): "That says the intent is actually that, for example, an
  agent can shut itself down and restart itself, but because of specific constraints on the Claude Code
  harness, a Claude Code agent itself cannot shut itself down. When we compile into that architecture, when
  our destination is Claude Code, that's why we're supporting this Tmux pane writing thing."
- Rejected: treating pane typing as a capability in its own right; it is a workaround for the harness.

### i-652f

- The human, 2026-12-14 (to the advisor, dictated): "Once Flume can send a notification to an agent, we should
  replace the typing into the pane to send the agent a message part with the actual Flume notification system."
- Same message: "I'm trying to separate the terms "notification" from "messaging" in this intent and design
  because agent-to-agent messaging may be handled in a different way."
- Rejected: one word for both.

---

## Acceptance tests

- **i-54fe**: with management switched on, an agent that runs flume's command to end its session (done, or
  restart at a full context) has its session end, and a fresh one start in the same pane with its handover
  note when restarting, with no keys typed by the human. (Already shown by the specs of fl-kwv4 and fl-22rj;
  the worker names the scenarios in the intent file.)
- **i-652f**: a written check: docs/intent, docs/architecture.md and the fl-upf5 write-up use "notification"
  only for flume to an agent and "messaging" only for agent to agent. The feature that builds notifications
  brings its own tests.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-14 (to the advisor, dictated, verbatim):

"Yeah, I think I want to record this. There are two parts of this that I'm trying to fit into the regenerative
architect, regenerative software pattern. Some of this fits into compilation, which is what we're calling
architecture, and some of it fits into intent.

Some of the specific things here for architecture are that in Claude Code, an agent cannot exit itself. At
least it couldn't in the past, unless that has changed. The reason we type into the Tmux pane is primarily to
make agents exit. That should be just about the only thing we ever type into the Tmux pane.

Currently, we also send a message with agent management into the Tmux pane, that is, "Your context is high,
you should shut down soon." Again, the only reason we do that is because we don't have notification system
notifications in Flume. Once Flume can send a notification to an agent, we should replace the typing into the
pane to send the agent a message part with the actual Flume notification system.

I'm trying to separate the terms "notification" from "messaging" in this intent and design because
agent-to-agent messaging may be handled in a different way.

This comment was intended to say we should record something in an architecture document, which is Chad
Fowler's idea of compilation. That says the intent is actually that, for example, an agent can shut itself
down and restart itself, but because of specific constraints on the Claude Code harness, a Claude Code agent
itself cannot shut itself down. When we compile into that architecture, when our destination is Claude Code,
that's why we're supporting this Tmux pane writing thing.

The other half of writing into the Tmux pane is to launch a new agent at a command line, and again, we're doing
that for similar reasons. There are different reasons, perhaps, but one of those reasons is that starting an
interactive agent has to be done in that manner, from what I understand. Starting it that way lets the user
interact with it as well.

We don't require that pattern for background agents in Bridle because there are different ways to interact
with them, and we can launch them directly in the background. If we ever add background agents to Flume, we
would do those the same way. Again, background agents, if ever added, would need to be controlled by
configuration because they're not allowed in my work environment."
