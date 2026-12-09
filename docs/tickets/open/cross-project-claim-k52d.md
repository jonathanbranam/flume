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
related: [fl-fhay, fl-r868]
---

## The ask

An agent launched for one project can claim another project's task, and flume says nothing. The
agent then works that task under its own project's workflow and rules, not those of the task's
project (intent i-b231, draft). Decide what `flume task claim` should do when the task's project is
not the agent's project.

## Design

Not agreed yet: to discuss with the human. The proposal:

- When an agent (`$AGENT_NAME` set) claims or is assigned a task whose `project` is not the agent's
  registered project, flume refuses with a message naming both projects and the flag that
  overrides it. The human (no `$AGENT_NAME`) is never refused.
- A workspace task (no project) can be claimed by any agent.
- How to override it: open. `--force` already means "take a task someone else holds". Reuse it, or
  add its own flag (`--other-project`)?

### What is built today (checked 2026-12-09, 0.15.0)

- `task claim` / `task assign` (src/cli/task.ts) send only the assignee, `force` and the actor. No
  one checks the task's project.
- `task new` and `task list` already pick a project by the order in rule cli-current-project
  (fl-r868): `--project`, then the folder's project, then the agent's registered project, then the
  workspace. So the folder wins over the agent's project. An agent launched for project A but
  sitting in project B's folder files and lists B's tasks. This was part B of the advisor's earlier
  proposal ("an agent's list and new default to its project"), and it is mostly built that way.

### Open questions

1. Refuse, or warn and go ahead?
2. Reuse `--force`, or a separate flag?
3. Which project is "the agent's": the registered one (from `flume agent --project`), or the
   folder it runs in? Should an agent's registered project win over its folder for `new` and
   `list` too?
4. Does this wait for the workspaces intent (fl-fhay, not yet approved), since i-b231 is in it?

## Discussion (for reference, not authoritative)

Advisor, 2026-12-08 (question to the human): today an agent's workflow is fixed when it is launched
with --project. `task claim` doesn't check the task's project. `task list` scopes by folder, so from
the workspace folder an agent sees every project's tasks. Proposed A (claim refuses another
project's task without --force) and B (an agent's task list and task new default to
$AGENT_PROJECT).

The human, 2026-12-09 (to the advisor, verbatim): "And then, for cross-project claiming, write a
ticket for that, and then let's discuss it."
