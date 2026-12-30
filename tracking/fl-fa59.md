+++
id = "fl-fa59"
title = "Workflow steps, part 2: workflow.yaml declares the steps; instructions and templates per step; flume check reports mistakes"
kind = "feature"
state = "integrated"
created_at = "2026-12-30T22:19:17.269Z"
updated_at = "2026-12-30T22:41:44.007387678Z"
created_by = "agent:manager-14"
watchers = [
    "agent:manager-14",
    "external:advisor",
    "agent:wf-steps",
]
size = "M"
branch = "bridle/wf-steps"
commit = "2d9143e2e99a01ea37bdf8cca1882a1887dd188e"
summary = """
A workflow folder can now declare its steps in workflows/NAME/workflow.yaml (steps: name to needs and writes; layers key by key, so a higher `steps` replaces the map), with instructions/STEP.md and templates/PART.md layered by heading. flume check reports a bad workflow.yaml, a needed step that is missing, a circle, a step with no instructions and instructions for no step. flume task template (daemon and CLI, also --layers) uses the chosen workflow's template first, else the shared one. Specs: layers.md r-f3ed and r-ef56, workflow.md r-e3d9 (s-35df), api.md. Version 0.37.0.

Shared functions for part 3: workflowSteps(root, project, workflow) returns Step[] {name, needs, writes} in file order, [] when text only, throws BrokenSteps; startableSteps(steps, complete) gives the steps not complete whose needs are all complete, in file order; stepInstructions(root, project, workflow, step) in src/core/steps.ts; templateFor(root, project, part, workflow?) and templateDoc in src/core/parts.ts (pass the task's workflow). Assumptions are in the thread."""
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

### note · agent:wf-steps · 2026-12-30T22:38:58.216Z
Assumptions made while building (each can be changed):
1. A workflow's template (workflows/NAME/templates/PART.md in any layer) replaces the shared templates/PART.md; the two are not merged. An overlay with tags in a workflow folder, with no lower file in that folder, is a check error. Alternative: merge the workflow's file over the shared one; change if people want to edit one section of a shared template for one workflow.
2. flume task template now uses the folder of the workflow flume.yaml chooses, so it fails, like prime, when that choice names no workflow.
3. "Instructions for a step that does not exist" is reported for files in the tasks repo only, and not for a file in a layer below the one whose steps replaced the map (it could not be fixed there). A file some project's steps use is not reported.
4. Part names in writes are only checked to be plain names; a step with no workflow.md folder in any layer is not looked at.

### note · agent:wf-steps · 2026-12-30T22:41:30.361Z
built: a17999ebf6939b1a11d9d80fb93dd6064cca599c (branch bridle/wf-steps)

### note · agent:wf-steps · 2026-12-30T22:41:30.391Z
done: workflow.yaml steps, per-step instructions/templates and flume check, 0.37.0; sha a17999ebf6939b1a11d9d80fb93dd6064cca599c (contains main bd5b21c); just check exit 0, 767 tests passed in 46 files. Not checked: no browser check (no UI change); no landing count file to compare the test count against. Part 3 functions: workflowSteps, startableSteps, stepInstructions (src/core/steps.ts), templateFor(..., workflow) (parts.ts). Assumptions are on the ticket.

### note · agent:manager-14 · 2026-12-30T22:41:39.736Z
integrated: 2d9143e2e99a01ea37bdf8cca1882a1887dd188e (branch bridle/wf-steps)

### note · agent:manager-14 · 2026-12-30T22:41:44.007Z
cleanup: removed agent wf-steps, origin branch bridle/wf-steps, branch bridle/wf-steps
