---
id: fl-3x9c
title: "Workflow steps: a workflow folder with declared steps, instructions and templates; complete or send back with a comment"
kind: feature
created: 2026-12-30
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-4k35]
parent: fl-4k35
resolved: 2026-12-30T22:58:57Z
---

## The ask

Part 1 of fl-4k35 (workflow as config). A workflow is a folder that declares its steps, what each needs and writes, and each step's instructions and templates. A task is at one step; whoever does it completes it or sends it back, always with a comment, and can choose the next step where the workflow branches. One agent goes through every step, started as today. Used before part 2 is designed.

## Design

Approved by the human, 2026-12-30.

### A workflow is a folder

```
workflows/light/
  workflow.md            as today's workflows/light.md: general text, given to agents at every step
  workflow.yaml          optional: the steps
  instructions/STEP.md   one for each step
  templates/PART.md      one for each document a step writes; body.md is the proposal's
```

- workflow.yaml: `steps`, a map from step name to `needs` (the immediate prior steps, none when left out) and `writes`
  (the documents, none when left out).

  ```yaml
  steps:
    proposal: { writes: [body] }
    plan:     { needs: [proposal], writes: [plan] }
    code:     { needs: [plan] }
    land:     { needs: [code] }
  ```

- The folder may be in any layer (base, packs, workspace, project) and holds only what that layer changes. The Markdown
  files layer by heading as every flume document does. workflow.yaml layers key by key, so a project's `steps` replaces
  the whole map.
- A template is looked for in the workflow's folder, then in the shared `templates/`.
- A workflow with no steps is text only, and tasks in it work as they do today.
- flume check reports: a step in `needs` that does not exist, steps that need each other in a circle, a step with no
  instructions, instructions for a step that does not exist.

### A task and its steps

- task.yaml records the task's workflow, its current step and the steps that are complete. They are set when the task is
  first claimed or assigned, from the project's default workflow, so a later change of default does not move the task.
- A task with no step recorded, as all are before this ticket, stays as today until it is claimed again. Epics have no
  steps.
- `flume task show` and `flume task list` show the step.

### Commands

- `flume task step ID`: the current step, its instructions, the documents to write and their templates. Claiming a task
  prints the same.
- `flume task step complete ID --comment TEXT [--next STEP]`: ends the step and prints the next one as above. With no
  `--next`, the first step in the file that can start and is not complete. A `--next` that cannot start is refused, with
  the steps that can.
- `flume task step back ID STEP --comment TEXT`: sends the task back to any step before the current one. That step and
  every step that depends on it, directly or not, are to be done again; other complete steps stay complete.
- `flume task step go ID STEP`: only the human; puts the task at any step.
- An agent must give the comment. Flume writes the comment's first line: the step, complete or sent back, and the step
  the task is at next (or that the task is done).
- All of them take `--json`.

### The end of a task

- Completing the last step closes the task as done (the human: "a task that makes it through the entire workflow is
  "done"").
- Anyone can close a task as dropped at any step, with the reason. An agent cannot close it as done before the last step;
  the human can.

### What flume ships

- `light` gets steps first: proposal, plan, code, land. `standard` and `none` become folders with only their text.
- The orientation every agent gets says to discuss a task on the task, not in messages (i-dbb9), and how to end a step.
- `flume help layers` and `flume help usage` cover steps, with how to write a workflow.

### Migration

- `workflows/NAME.md` in the workspace, the projects and packs' files becomes `workflows/NAME/workflow.md`; a layer's
  `workflow.md`, which overlays `standard`, becomes `workflows/standard/workflow.md`. Where a layer has both, the
  migration stops and names them. No tasks change.
- `flume workflow install` is removed: choosing a workflow by name needs no copy, and one that needs changes is overlaid.

### Not in this ticket

Checking that documents are there and follow their templates (fl-6765); reviews and optional steps (fl-j6sy); roles and
starting agents (fl-4kck, fl-25q3); a workflow per kind or task (fl-h8ty). One agent does every step, started as today.

### Decided by the advisor, approved by the human with the design

- The sending-back rule; `flume task step go`; removing `flume workflow install`; the names of the commands; that the
  human may leave the comment out.

---

## Intent

Approved by the human, 2026-12-30, on fl-4k35: i-2c86, i-891f, i-91b1, i-bab1, i-2d0b, i-b805, i-1b83 and i-dbb9. Their text, provenance and acceptance tests are there; the
worker copies them from there, word for word.

---

## Discussion (for reference, not authoritative)

Split from fl-4k35 on the human's word, 2026-12-30 (to the advisor): "yes, that order works."

The human, 2026-12-30 (to the advisor), on closing after the last step, closing early, and `light` first:

> 1. yes, a task that makes it through the entire workflow is "done"
> 2. yes, a task can be closed at any time if it is "wont-do" or whatever we called that
> 3. sure, light is a good start

(Flume's word for it is "dropped". The steps for `light` were the advisor's suggestion in the same question.)

The human, 2026-12-30 (to the advisor), asked to approve the design for building, with five points named (sending back;
the human moving a task to any step; only the human closing early as done; the human leaving the comment out; removing
flume workflow install): "Yes. Approved"
