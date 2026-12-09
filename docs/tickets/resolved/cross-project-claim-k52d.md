---
id: fl-k52d
title: "Claim across projects: what claim does when a task's project is not the agent's"
kind: feature
created: 2026-12-09
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-fhay, fl-r868, fl-h8ty, fl-4k35]
resolved: 2026-12-09T12:28:11Z
---

## The ask

An agent can claim another project's task, and flume says nothing. Refuse it: an agent claims only
its own project's tasks. To work a ticket in another project, the user starts an agent in that
project.

## Design

- When an agent (`$AGENT_NAME` set) runs `flume task claim` on a task whose `project` is not the
  agent's project, flume refuses. Exit 1, with a message on stderr naming the task's project and
  the agent's, and telling the user to start an agent in the task's project
  (`flume agent --project <p>`).
- The same goes for `flume task assign` run by an agent with that agent as the assignee.
- The agent's project is the one it was registered with (`flume agent --project`, its entry; the
  same as `$AGENT_PROJECT`), not the folder it runs in.
- A workspace task (no project) can be claimed by any agent. An agent with no project (a
  workspace agent) can claim only workspace tasks.
- Assumption (assume-and-record): an agent has no override, and `--force` keeps its meaning (take a
  task someone else holds). The human (no `$AGENT_NAME`) is never refused and can still assign any
  task to anyone (P2). Add an agent override only if a real need shows up.
- Spec and tests for the refusal (rule specs-for-every-surface).

### Not in this ticket

- Which workflow an agent follows. Today prime prints one workflow, chosen by the agent's project
  (the first of `workflows.default` in flume.yaml). In the end state the workflow belongs to the
  ticket, chosen by its project and kind (fl-h8ty, fl-4k35), and an agent follows the workflow of
  the ticket it is working. This ticket doesn't change that, and doesn't depend on it.
- How `task new` and `task list` pick a project (the folder wins over the agent's project, from
  fl-r868). Left as it is.

## Discussion (for reference, not authoritative)

Advisor, 2026-12-08 (question to the human): today an agent's workflow is fixed when it is launched
with --project. `task claim` doesn't check the task's project. `task list` scopes by folder, so from
the workspace folder an agent sees every project's tasks. Proposed A (claim refuses another
project's task without --force) and B (an agent's task list and task new default to
$AGENT_PROJECT).

The human, 2026-12-09 (to the advisor, verbatim): "And then, for cross-project claiming, write a
ticket for that, and then let's discuss it."

The human, 2026-12-09 (to the advisor, verbatim): "An agent's workflow should not be fixed at
launch. That is definitely not how the end-state system works. I guess we didn't really fix that
at all here, did we? I don't know. I don't know which workflow is printed. It's the project-level
default, which can be overridden. Is that workflow always printed to an agent when it starts?

Really, the workflow is a tickets workflow, not an agent's workflow. In the end state, whatever
workflow is associated with the ticket, based on project and kind, is the workflow the agent should
be following, but we're not at that point yet.

I think it's fine. I think at this point we should just refuse an agent trying to claim a ticket
from another project, and that may be our final decision for that. That's perfectly reasonable, I
think, to ask the user to start an agent in the correct project in order to work a ticket."
