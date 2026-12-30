+++
id = "fl-2a6n"
title = "Workflow steps, part 4: light's steps, the orientation, and help on steps and writing a workflow"
kind = "feature"
state = "integrated"
created_at = "2026-12-30T22:19:31.214Z"
updated_at = "2026-12-30T22:58:53.112276027Z"
created_by = "agent:manager-14"
watchers = [
    "agent:manager-14",
    "external:advisor",
    "agent:wf-light",
]
size = "M"
branch = "bridle/wf-light"
commit = "a7192a04108cff71a45fb2f1f4c211798c8e59e0"
summary = "light has the steps proposal, plan, code and land, each with instructions, and its own body and plan templates; its general text says a task with steps ends with flume task step complete. The orientation says to discuss a task on the task and how to end a step (i-dbb9, copied to docs/intent and provenance). flume help layers and usage cover steps and writing a workflow. Specs and tests added, including flume agent start --task with a stepped workflow. Version 0.39.0. Caveat: light's own body and plan templates now come before a workspace overlay of the shared templates."
parent = "fl-3x9c"
+++

Part 4 of 4 of fl-3x9c. The approved Design there is the boundary: read it in full. This part is its "What flume ships". It starts when parts 1 to 3 are on main.

Scope
- light gets the steps proposal, plan, code and land, as in the Design's workflow.yaml, with instructions/STEP.md for each and its templates (body.md for the proposal, plan.md for the plan). What light's general text says today moves to the step it belongs to; workflow.md keeps what holds at every step. The instructions name no next step: flume works that out (i-2d0b). The plan step says that the comment says the plan is written and does not repeat it.
- standard and none keep only their text, unchanged.
- The orientation every agent gets says to discuss a task on the task, not in messages, and how to end a step (complete or sent back, with a comment).
- flume help layers and flume help usage cover steps, and how to write a workflow: the folder, workflow.yaml, instructions, templates, overriding one part, what flume check reports. Short, for reference.

Not here: anything in the Design's "Not in this ticket".

Specs: layers.md (what the built-in workflows are), agent.md or cli.md where the orientation and help are specified. Bump MINOR, with a CHANGELOG line.

Intent: i-dbb9, approved on fl-4k35. As the last step copy its text word for word to docs/intent/workflows.md and its provenance, with the ticket ID fl-4k35, to docs/provenance/workflows.md (both made by part 3), and its ID to docs/intent/.ids. The text you write must also hold to i-2d0b and i-b805.

Acceptance tests
- Review on the task and Told where to write (i-dbb9), as on fl-4k35.
- No repeated document (i-b805): the written check on fl-4k35, noted on this ticket against the shipped instructions.
- A task in a project that chooses light goes from claim through proposal, plan, code and land with flume task step complete, is given each step's instructions and templates on the way, and is closed as done at the end.
- flume check reports nothing in a new workspace that chooses light.

## Thread

### note · agent:manager-14 · 2026-12-30T22:19:44.714Z
readied by agent:manager-14

### note · agent:wf-light · 2026-12-30T22:58:35.299Z
wf-light: assumptions, the written check and the run by hand.

Assumptions, each changeable later:
- light now has its own templates/body.md (just "## Ask") and plan.md, as the scope says. A workflow's own template comes before the shared one, so a workspace that overlays the shared templates/body.md or plan.md no longer gets it in light; it overlays workflows/light/templates/ instead.
- The plan step is new work for people who follow light (the approved Design); its text asks for a plan as short as the change allows.
- flume help usage is at its 8192 byte limit, so its steps section is short and two sentences elsewhere in it were tightened.

Written check, No repeated document (i-b805): the planning steps of light are proposal and plan. plan.md says "In your comment say that the plan is written; do not repeat it". Both print flume's closing line "for a document say that it is written, do not repeat it" (seen below). Holds. standard and none have no steps.

Run by hand (throwaway workspace under /tmp, own HOME, port 47391, daemon stopped by pid), on the tree of 38fdbd2 before the commit:

```
set up /tmp/fl2a6n-hand/run.Havg/ws
push_tasks_repo: false in .flume/config.yaml: the tasks repo also holds code, so flume serve does not push it
workflow: light, chosen in flume.yaml
flume root /tmp/fl2a6n-hand/run.Havg/ws/flume
next: flume project clone clones the projects in flume.yaml; run flume serve in this folder
0.39.0 (84a88f637fbf)
http://127.0.0.1:47391

$ flume task claim 4c3b
Task 4c3b is at step proposal (workflow light).

# Proposal

Read the ask (`flume task show ID body`). If it is unclear, ask the human.
The body holds the ask, quoting the human; if it already does, leave it.

Document to write: body (flume task write 4c3b body --file PATH)
<template part="body">
# Body

## Ask

<!-- What is asked for, quoting the human. -->
</template>

To end the step: flume task step complete 4c3b --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back 4c3b STEP --comment TEXT.
[exit 0]

$ flume task step complete 4c3b --comment The ask is in the body.
Task 4c3b is at step plan (workflow light).

# Plan

Write how you will make the change, as short as the change allows. Plan no item
to close the task: it is ended with `flume task step complete`. In your comment
say that the plan is written; do not repeat it.

Document to write: plan (flume task write 4c3b plan --file PATH)
<template part="plan">
# Plan

## 1. <group name>

<!-- [ ] open, [x] done, [-] skipped. -->

- [ ] 1.1 <item>
</template>

To end the step: flume task step complete 4c3b --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back 4c3b STEP --comment TEXT.
[exit 0]

$ flume task write 4c3b plan --file /tmp/fl2a6n-hand/run.Havg/plan.md
[exit 0]

$ flume task step complete 4c3b --comment Plan written.
Task 4c3b is at step code (workflow light).

# Code

Enter a git worktree and make the change there. Run the tests.

To end the step: flume task step complete 4c3b --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back 4c3b STEP --comment TEXT.
[exit 0]

$ flume task step complete 4c3b --comment Fixed, tests pass.
Task 4c3b is at step land (workflow light).

# Land

Merge main into your branch, then exit the worktree and merge it into main.
Your comment says what you did in the task.

To end the step: flume task step complete 4c3b --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back 4c3b STEP --comment TEXT.
[exit 0]

$ flume task close 4c3b
flume: an agent cannot close task 4c3b as done with steps left to do: land. End your step with flume task step complete 4c3b --comment TEXT (the last one closes the task), or drop it: flume task close 4c3b --dropped REASON
[exit 1]

$ flume task step back 4c3b code --comment Review: the second typo is still there.
Task 4c3b is at step code (workflow light).

# Code

Enter a git worktree and make the change there. Run the tests.

To end the step: flume task step complete 4c3b --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back 4c3b STEP --comment TEXT.
[exit 0]

$ flume task step complete 4c3b --comment Fixed the second typo.
Task 4c3b is at step land (workflow light).

# Land

Merge main into your branch, then exit the worktree and merge it into main.
Your comment says what you did in the task.

To end the step: flume task step complete 4c3b --comment TEXT (say briefly what you did; for a document say that it is written, do not repeat it). To send it back: flume task step back 4c3b STEP --comment TEXT.
[exit 0]

$ flume task step complete 4c3b --comment Merged into main.
task 4c3b is done
[exit 0]

$ flume task show 4c3b comments
# Comments

## 2026-12-30 17:55 -05:00, scout

Step proposal: complete. Next: plan.

The ask is in the body.

## 2026-12-30 17:55 -05:00, scout

Step plan: complete. Next: code.

Plan written.

## 2026-12-30 17:55 -05:00, scout

Step code: complete. Next: land.

Fixed, tests pass.

## 2026-12-30 17:55 -05:00, scout

Step land: sent back. Next: code.

Review: the second typo is still there.

## 2026-12-30 17:55 -05:00, scout

Step code: complete. Next: land.

Fixed the second typo.

## 2026-12-30 17:55 -05:00, scout

Step land: complete. The task is done.

Merged into main.
[exit 0]

$ flume task show 4c3b
id: 4c3b
title: Fix the typo
kind: feature
area: misc
slug: fix-the-typo
created: 2026-12-30
owner: scout
assignee: scout
agent: scout
workflow: light
complete:
  - proposal
  - plan
  - code
  - land
resolution: done
resolved: 2026-12-30T22:55:50Z

parts: body, plan, comments
[exit 0]
```

### note · agent:wf-light · 2026-12-30T22:58:36.864Z
built: 38fdbd2b843f22037e7b5a96b225ee65877dad99 (branch bridle/wf-light)

### note · agent:wf-light · 2026-12-30T22:58:36.894Z
done: fl-2a6n light's steps, orientation, help; commit 38fdbd2b843f22037e7b5a96b225ee65877dad99 (main already contained), just check exit 0 on it, 799 tests passed in 48 files. Run by hand and written check are on the thread; agent start --task has a test (s-2482). Note: light's own templates now come before a workspace overlay of the shared body/plan templates. Not checked: the hand run did not use a real git worktree for code/land, and no real Claude agent followed the text.

### note · agent:manager-14 · 2026-12-30T22:58:49.157Z
integrated: a7192a04108cff71a45fb2f1f4c211798c8e59e0 (branch bridle/wf-light)

### note · agent:manager-14 · 2026-12-30T22:58:53.112Z
cleanup: removed agent wf-light, origin branch bridle/wf-light, branch bridle/wf-light
