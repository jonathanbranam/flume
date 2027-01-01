# Intent: agents

Agents are the Claude Code sessions flume launches, tracks and, when the workspace says so, manages.

## i-6163 A workspace's daemon acts only on its own agents

A daemon watches, notifies, starts, restarts and ends only the agents of its own workspace. It does nothing to an agent of another workspace, and a command run in one workspace that would do so is refused, naming the workspace the agent belongs to. An agent whose workspace is not known gets nothing done to it automatically.

Why: several workspaces run on one computer, each with its own daemon, settings and records. A daemon looks for an agent's notes and tasks in its own workspace, so for any other agent it acts on wrong facts: it can tell it the same thing twice, or end or start it for no reason.

## i-bac7 The agent limit and the agent commands keep to the workspace

How many agents may run is set for each workspace and counts only that workspace's agents. Flume has no limit for the whole
computer: what it can carry in all is for the user to manage. Commands about agents, run in a workspace, show and change only
that workspace's agents. Only looking can go further: the user can ask to see the agents of every workspace.

Why: each workspace is set up by itself and knows only its own tasks. Counting other workspaces' agents lets one workspace stop
the work in another, and changing them acts on agents whose tasks it cannot see.

## i-4fc6 A pane's label names the agent launched in it

An agent here is a Claude Code session started with flume; its label is the name flume puts on its tmux pane.

Flume labels a tmux pane for an agent, and records the pane as that agent's, only when it is launching the agent in that pane. A launch run from anywhere else, such as a test, a script or another agent's session, changes neither, even when it inherits that pane's environment. A pane where another agent is running keeps its label in every case. When flume leaves a label alone, it says so and why.

Why: flume finds an agent's pane, types into it and starts the agent again by its label and record. A wrong one makes flume refuse the agent its own pane, or type into someone else's. Agents run flume and its tests all day inside panes that are theirs, so a rule that depends on each caller being careful does not hold.

## i-8eb8 Flume types to an agent only between its turns, and never over the human's words

When flume types to an agent, it waits until the agent's turn is over, and does not type while the human has text in the input line or the agent waits for an answer. Only what the human has typed counts as such text: what the agent's own program shows there, such as a hint or a suggestion, does not hold flume back. What flume types arrives whole and as text, whatever mode the human left the input line in, and their settings for it stay theirs. When flume cannot tell, or cannot make sure of that, it does not type, and says so.

Why: typing into the human's half-written line, or answering a question meant for them, does something they did not choose (P2). Typing in the middle of a turn disturbs the work. But a check that takes hints for words keeps notices and restarts from agents that need them. And text that is read as commands does something nobody chose, while the notice or restart is lost.

## i-543e When a restart is requested, flume does not stop an agent it cannot restart

When a restart is asked for, or flume restarts an agent by itself, flume first checks what can be known beforehand. If the agent could not be started again, its session goes on, and whoever asked is told why and what to do. This is only about a restart: stopping an agent or marking it done is never refused because it could not be started again.

Why: a restart exists to bring the agent back. Ending the session first and finding the problem afterwards turns a working agent into a missing one. Someone who shuts an agent down does not want it back, so there it would only be in the way.

## i-c851 An agent comes back where it was, and new windows are the last resort

Starting or restarting an agent brings it back in its own pane. A wrong label does not prevent that when no other agent is running there; flume corrects the label. When its pane is gone or in use, flume takes a free pane among the agents' panes, or else adds a pane to a window that holds agents. It opens a new window by itself only when those windows are full, and does not suggest one while another way is open.

Why: the human arranges the agents' windows and finds each agent by its place. A window nobody asked for breaks that arrangement and has to be cleaned up by hand.

## i-2d82 An agent that failed to come back is visible

When an agent's session was ended to restart it and it did not start again, the list of agents shows that and why, until the agent runs again. This holds whoever or whatever asked for the restart.

Why: the failure comes after the command has answered, so nobody is waiting for it. An agent working alone would otherwise just be gone.
