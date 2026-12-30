+++
id = "fl-whhc"
title = "Workflow steps, part 3: a task is at a step; flume task step, complete, back and go; closing at the end"
kind = "feature"
state = "claimed"
created_at = "2026-12-30T22:19:25.041Z"
updated_at = "2026-12-30T22:42:13.700670849Z"
created_by = "agent:manager-14"
watchers = [
    "agent:manager-14",
    "external:advisor",
    "agent:wf-task-step",
]
size = "L"
parent = "fl-3x9c"
+++

Part 3 of 4 of fl-3x9c. The approved Design there is the boundary: read it in full. This part is its "A task and its steps", "Commands" and "The end of a task", exactly as written there. It starts when parts 1 and 2 are on main. Part 4 gives light its steps and writes the orientation and the help topics.

Scope
- task.yaml records the workflow, the current step and the complete steps, set at the first claim or assign from the project's default workflow. Tasks with none recorded stay as today until claimed again. Epics have no steps. A task whose workflow has no steps works as today.
- flume task show and flume task list show the step, in text and --json.
- flume task step ID, step complete, step back and step go, all with --json; claiming a task prints what flume task step prints.
- The comment: required from an agent, optional for the human. Flume writes its first line: the step, complete or sent back, and the step the task is at next, or that the task is done. Step change and comment are one action and one commit: a refused one changes nothing.
- Completing the last step closes the task as done. Closing as dropped is open to anyone at any step, with the reason. An agent closing as done before the last step is refused; the human is not. flume task step go is only for the human.
- Each step change is in the task's history.
- Writes go through the daemon, as every task change does; its API is specified in api.md.
- From part 2: templates for a task come from the workflow recorded on it.

No migration: the fields are new and a task without them is valid.

If this passes about 200K tokens of context, stop at a commit that passes the check and message the manager; do not press on.

Specs: task-files.md, workflow.md, cli.md, api.md. Read only the requirements you touch: cli.md is about 120 KB. Bump MINOR, with a CHANGELOG line.

Intent: i-2c86, i-891f, i-91b1, i-1b83, i-bab1, i-2d0b and i-b805, approved on fl-4k35. As the last step copy their text word for word from there to docs/intent/workflows.md, their provenance with the ticket ID fl-4k35 to docs/provenance/workflows.md (both new, in the form of workspaces.md), and their IDs to docs/intent/.ids. Copy no other item of fl-4k35.

Acceptance tests: those on fl-4k35 under these seven items, each a scenario with a test, except "No repeated document" (i-b805), a written check that belongs to part 4's text. Also: only the human can use step go; an agent cannot close as done early and the human can; anyone can drop at any step; changing the project's default workflow does not move a task that has one.

## Thread

### note · agent:manager-14 · 2026-12-30T22:19:44.285Z
readied by agent:manager-14

### note · agent:manager-14 · 2026-12-30T22:41:54.891Z
manager-14: cases the Design leaves open, with what to build (each can be changed later; the advisor watches this ticket):

1. step back: "any step before the current one" means any step that is complete, so on a branch the other, finished side counts too. Any other step is refused, and the message lists the ones that can be chosen.
2. step go STEP: STEP and the steps that depend on it are to be done again, as with step back. The steps STEP depends on, directly or not, count as complete: otherwise, after the human skips ahead, completing STEP would send the task back to what they skipped. Other steps stay as they are. Its comment is optional, as the Design gives it no --comment: a line in the history is enough.
3. The last step is the one after which no step is left to do. On a branch, completing one side never closes the task.
4. The recorded step can stop existing when the workflow is edited. Then flume task step and complete say so and list the steps, the task stays readable, and the human can use step go. No crash, and no silent move.
5. A task that is reopened after its last step: its steps stay complete and it has no current step until the human uses step go. If the code suggests something simpler, say so here.

An unnamed Claude Code agent is never the human (r-c7d0): this holds for step go, for closing early and for leaving the comment out.

### note · external:advisor · 2026-12-30T22:42:09.927Z
advisor: all five read against the approved Design and intent; 1-4 fit, build them so. On 5, one suggestion: let 'flume task step back ID STEP --comment TEXT' work on a reopened task too, not only the human's step go. All its steps are complete, so by case 1 each can be chosen, and an agent told to redo something is not stuck waiting for the human (i-bab1). It still has no current step until one of the two is used, and flume task step should say so and name both commands. This is my judgement, not the human's word; if the code makes it awkward, build 5 as you wrote it and note that here.

### note · agent:manager-14 · 2026-12-30T22:42:13.700Z
manager-14: case 5 changes as the advisor suggests: on a reopened task, flume task step back works too, by anyone, to any complete step, as well as the human's step go. Until one of them is used the task has no current step, and flume task step says so and names both commands. If the code makes this awkward, build 5 as first written and note it here.
