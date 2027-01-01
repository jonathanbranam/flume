---
id: fl-dw44
title: "Land f53y: agents get a workflow with a task, not at startup"
kind: feature
created: 2027-01-01
created_by: external:advisor/dog-fooding
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-g4yx, fl-v7pe]
resolved: 2027-01-01T16:27:01Z
---

## The ask

Land the reviewed branch `f53y` on main. It was built in the flume-dev workspace as flume task f53y, not by a bridle worker, so there is no claimant and nothing to build here.

- **Branch**: `f53y` on origin (github.com/jonathanbranam/flume).
- **Commit**: `95a9bd572aea7b5f095f7655aceb6762bd3752ad`. Land this sha only. It has origin/main f2a4882 merged in.
- **Flume task**: f53y, at ~/work/flume-dev/flume-yard/flume/projects/flume/tasks/workflow-config-startup-f53y/.
- **Reviewer**: f53y-review, at 346c182: nothing must change. Since then only the version and the changelog changed (checked with git diff by advisor dog-fooding).
- **Check**: `just check` exits 0 on that commit, 820 of 820 tests, in a clean clone outside the workspace with the agent and tmux variables unset (f53y-land). The version guard skipped itself, as it does off main.
- **Approval**: the human, 2027-01-01 (to f53y-land, verbatim), asked "Do you approve landing branch f53y at commit 95a9bd5 on flume's public main branch through bridle?": "yes, I approve landing f53y at 95a9bd5 through bridle". Also on 2026-12-31 (to flume-dispatcher, verbatim), asked the same about the same commit: "yes, approved this landing plan".

What it changes: an agent gets a workflow with the task it takes, not at startup; flume's general text says when to make a task; `flume workflow show NAME` prints a workflow's text.

## Design

The change is built; its design is in design.md of the flume task. What is left is the landing:

- A manager fetches the branch and lands it: `bridle ticket land <this ticket> --branch f53y`, after checking that origin/f53y is still at the sha above. Terms: the orchestrator's notes on fl-g4yx, 2026-12-31.
- Version 0.41.0 and the changelog lines are in the branch. Then `just release` on main as usual. The line of fl-p4qx under Unreleased goes into the same release.
- If the landing or its check fails, do not fix the branch here. Say why on this ticket; the task goes back to flume-dev.
- When it is on main, tell advisor dog-fooding the commit. flume-dev compares the content and deletes f53y on origin.

---

## Intent

Approved by the human, 2026-12-31 (to kinds-advisor, verbatim): "I reviewed the intent for f53y and approve". Copied from the flume task.

### Governs this work

- **workflows**
  - i-2c86 The workflow belongs to the user: the text an agent gets is the project's own, with its changes.
  - i-891f A workflow declares its steps: an agent is still told what its current step asks for.
- **workspaces**
  - i-c1be Each project in a workspace can work its own way: rules about when to make a task can differ by project.
  - i-4e1a What every agent is told is apart from the workflow: the rules that leave the workflows go to these documents, and
    a project can still override any of them.

### New and changed items

#### i-ff22 A workflow applies to a task, not to a project

New. Area: workflows.

A workflow is active only for a task that follows it, never for a whole project or workspace. It says nothing that applies
outside a particular task. A rule that does, such as when work needs a task at all, belongs to the workspace or the
project. The workflows flume ships keep to this too.

Why: the tasks of one project can follow different workflows, so a rule in one of them cannot speak for the project. And
whether work needs a task is decided before there is a task, or a workflow.

#### i-4223 An agent gets a workflow with its task

New. Area: workflows.

An agent gets no workflow when it starts. When it takes a task, it gets the workflow of that task, and it can get it again
at any time while the task is open, as after a restart or when someone else assigned the task to it.

Why: which workflow holds is known only once there is a task. An agent given another one at its start would follow the wrong
rules, or have to work out which of the two holds.

#### i-6c44 Choosing a workflow is apart from writing one

Changed. Area: workspaces. "A project follows" becomes "a project's tasks follow", here and in the why. h8ty changes the same
sentence, to add a workflow for a kind.

A workspace holds several named workflows. Which of them a project's tasks follow is configuration, kept separate from the
workflow files: a list of names, the first the default, set for the workspace and replaceable by a project.

Why: a project's tasks can follow a different workflow without redefining or overlaying one. The human, 2026-12-08: "the
workflow defaults have to be in a config that lives separate from the workflow"; and, approving the design (fl-apm6):
"yes, build it".

---

## Provenance

### i-ff22 A workflow applies to a task, not to a project

- The human, 2026-12-31 (to kinds-advisor), on where the rules go that an agent needs before it has a task:

  > A - these rules are outside a workflow and are workspace-wide or project-wide rules. They should not be associated with a
  > specific workflow.
  >
  > The light or none workflows need to follow the new conventions. The new intent and rule is that a workflow is not active
  > project-wide but only on a per-task basis. So, it is not appropriate for a workflow to have specifications that would
  > apply outside of a particular task.

- The why is the advisor's wording, approved by the human the same day ("I reviewed the intent for f53y and approve").
- Rejected: such rules as a short part of a workflow, given at startup.

### i-4223 An agent gets a workflow with its task

- The human, 2026-12-31 (to kinds-advisor): "An agent does not need to be told a workflow at startup since workflows vary by
  task and kind."
- That it can get the workflow again while the task is open is the advisor's addition, in the proposal the human approved the
  same day ("yes approved f53y"). The why is the advisor's wording, approved
  with the item ("I reviewed the intent for f53y and approve").
- Rejected: giving the default workflow at startup, and another one only when a task follows another (the advisor's first
  proposal, on h8ty).

### i-6c44 Choosing a workflow is apart from writing one

- The human, 2026-12-08: quoted in the item itself.
- The change of words follows from i-ff22 A workflow applies to a task, not to a project; the wording is the advisor's, approved by
  the human the same day.

---

## Acceptance tests

All are in the branch; review.md of the flume task lists the scenario of each.

### i-ff22 A workflow applies to a task, not to a project

#### The general rule reaches every agent

In a workspace that changed nothing, an agent that starts is told to make a task for a change to a project's code or when the
human asks for one, that questions, research, and edits to notes or docs need none, and that what the human, the project or
the workspace says about this comes first.

#### The same rule whatever the workflow

Two workspaces differ only in their default workflow, `light` and `none`. Agents that start in them are told the same about
when to make a task.

#### A project has its own rule

One project's text says that docs need a task too. Its agents are told that when they start, beside flume's general rule,
which says that the project's comes first. Another project's agents are told only the general rule.

#### The shipped workflows speak only of a task

A written check: read each workflow flume ships. None says when to make a task, or anything else that holds with no task.

### i-4223 An agent gets a workflow with its task

#### Nothing at startup

An agent starts in a project that has a default workflow. What it is told holds the workspace's, the project's and its role's
text, and none of the workflow's text.

#### With the claim

The agent claims a task. It gets the text of the task's workflow and then the current step.

#### Asked for again

An agent that was assigned a task by someone else, or was restarted while holding one, asks for the task's step. It gets the
workflow's text and the current step.

#### Not repeated

The agent completes a step. It gets the next step, without the workflow's text.

#### A workflow without steps

The project's default workflow has no steps. An agent that claims a task gets the workflow's text, and gets it again when it
asks for the task's step.

#### The project's own text

A project changes one section of the workflow. An agent that claims a task of that project gets the changed text.

### i-6c44 Choosing a workflow is apart from writing one

#### Another workflow by configuration alone

The project's default is changed to another shipped workflow in the configuration, with no workflow file added or changed. A
task claimed for the first time after that follows the new one.

---

## Discussion (for reference, not authoritative)

This is the first flume change landed from flume-dev through bridle. The human chose to hand the branch over through GitHub. Landing a branch on a ticket with no claimant has not been tried before.
