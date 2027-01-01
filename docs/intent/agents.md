# Intent: agents

Agents are the Claude Code sessions flume launches, tracks and, when the workspace says so, manages.

## i-6163 A workspace's daemon acts only on its own agents

A daemon watches, notifies, starts, restarts and ends only the agents of its own workspace. It does nothing to an agent of another workspace, and a command run in one workspace that would do so is refused, naming the workspace the agent belongs to. An agent whose workspace is not known gets nothing done to it automatically.

Why: several workspaces run on one computer, each with its own daemon, settings and records. A daemon looks for an agent's notes and tasks in its own workspace, so for any other agent it acts on wrong facts: it can tell it the same thing twice, or end or start it for no reason.
