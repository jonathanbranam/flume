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

When flume types to an agent, it waits until the agent's turn is over, and does not type while the human has text in the input line or the agent waits for an answer. Only what the human has typed counts as such text: what the agent's own program shows there, such as a hint or a suggestion, does not hold flume back. When flume cannot tell, it does not type, and says so.

Why: typing into the human's half-written line, or answering a question meant for them, does something they did not choose (P2). Typing in the middle of a turn disturbs the work. But a check that takes hints for words keeps notices and restarts from agents that need them.
