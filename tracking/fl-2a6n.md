+++
id = "fl-2a6n"
title = "Workflow steps, part 4: light's steps, the orientation, and help on steps and writing a workflow"
kind = "feature"
state = "claimed"
created_at = "2026-12-30T22:19:31.214Z"
updated_at = "2026-12-30T22:50:57.402655804Z"
created_by = "agent:manager-14"
watchers = [
    "agent:manager-14",
    "external:advisor",
    "agent:wf-light",
]
size = "M"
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
