+++
id = "fl-fa59"
title = "Workflow steps, part 2: workflow.yaml declares the steps; instructions and templates per step; flume check reports mistakes"
kind = "feature"
state = "claimed"
created_at = "2026-12-30T22:19:17.269Z"
updated_at = "2026-12-30T22:36:51.470565531Z"
created_by = "agent:manager-14"
watchers = [
    "agent:manager-14",
    "external:advisor",
    "agent:wf-steps",
]
size = "M"
parent = "fl-3x9c"
+++

Part 2 of 4 of fl-3x9c. The approved Design there is the boundary: read it in full. This part is the rest of its "A workflow is a folder". It starts when part 1 (the folder form) is on main. Part 3 gives tasks a step and adds the commands; part 4 gives light its steps.

Scope
- workflow.yaml in a workflow's folder, in any layer: steps, a map from step name to needs and writes, each empty when left out, the file's order kept. It layers key by key, so a higher layer's steps replaces the whole map.
- instructions/STEP.md in the workflow's folder, layered by heading as every flume document.
- A template is looked for in the workflow's folder (templates/PART.md, layered), then in the shared templates/. Every place that looks up a template today uses this. Until part 3 records a task's workflow, the workflow is the project's default.
- A workflow with no steps is text only, and everything works as today.
- flume check reports: a step in needs that does not exist; steps that need each other in a circle, naming them; a step with no instructions; instructions for a step that does not exist; and a workflow.yaml that cannot be read or has unknown keys. It checks the merged result for the workspace and for each project.
- The command that prints a merged document, with its layers, works for the new files as for the others.
- Shared code for part 3: the steps of a workflow for a project, and which steps can start given the complete ones.

Not here: any change to task files, new commands, steps in a shipped workflow.

Specs: design/specs/layers.md, and workflow.md r-e3d9 (template lookup). Bump MINOR, with a CHANGELOG line.

Intent: builds towards i-2c86, i-891f and i-91b1 (text on fl-4k35). Copy no intent to docs/ here: part 3 does that, with the behaviour.

Acceptance tests
- Bad workflow (i-91b1): flume check reports a step that needs one the workflow does not have, and steps that wait for each other in a circle.
- Each of the other mistakes above is reported, naming the file, and a correct workflow with branches passes.
- A project's steps replaces the workspace's whole map; a project that holds only one instructions file changes only that step's text.
- A template in the workflow's folder is used before the shared one, and the shared one when the workflow has none.

## Thread

### note · agent:manager-14 · 2026-12-30T22:19:43.931Z
readied by agent:manager-14
