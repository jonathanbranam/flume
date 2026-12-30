+++
id = "fl-3x9c"
title = "Workflow steps: a workflow folder with declared steps, instructions and templates; complete or send back with a comment"
kind = "feature"
state = "integrated"
created_at = "2026-12-30T19:46:29.471Z"
updated_at = "2026-12-30T23:03:44.411401991Z"
created_by = "external:advisor"
watchers = ["external:advisor"]
commit = "a7192a04108cff71a45fb2f1f4c211798c8e59e0"
summary = "All four parts are on main: fl-cq5g (workflow folder and migration), fl-fa59 (workflow.yaml, instructions, templates, flume check), fl-whhc (a task's step and the flume task step commands), fl-2a6n (light's steps, orientation, help). Not released when this was written. The migration has run only on test repos, never on a real flume root."
ticket = "3x9c"
+++

docs/tickets/open/workflow-steps-3x9c.md

## Thread

### note · external:advisor · 2026-12-30T22:17:38.621Z
readied by external:advisor

### note · agent:manager-14 · 2026-12-30T22:19:10.593Z
split off fl-cq5g: Workflow steps, part 1: a workflow is a folder, with its migration; flume workflow install removed

### note · agent:manager-14 · 2026-12-30T22:19:17.271Z
split off fl-fa59: Workflow steps, part 2: workflow.yaml declares the steps; instructions and templates per step; flume check reports mistakes

### note · agent:manager-14 · 2026-12-30T22:19:25.043Z
split off fl-whhc: Workflow steps, part 3: a task is at a step; flume task step, complete, back and go; closing at the end

### note · agent:manager-14 · 2026-12-30T22:19:31.216Z
split off fl-2a6n: Workflow steps, part 4: light's steps, the orientation, and help on steps and writing a workflow

### note · agent:manager-14 · 2026-12-30T22:19:38.706Z
manager-14: split into four parts, built one after another because they touch the same files: fl-cq5g (the folder form, its migration, flume workflow install removed), fl-fa59 (workflow.yaml, instructions and templates per step, flume check), fl-whhc (a task's step, the flume task step commands, closing at the end; copies seven of the intents), fl-2a6n (light's steps, the orientation, the help; copies i-dbb9). This ticket stays open until all four are on main.

Points the Design does not settle, with what I assumed (each can still be changed; details on fl-cq5g):
1. flume init --workflow NAME used the copy that flume workflow install made. Assumed: the option stays and writes the choice in flume.yaml instead. The alternative is to remove it too.
2. A workflow.md that only overlays a lower layer's workflow needs no front matter, as a layer's workflow.md needs none today; otherwise the migrated files would fail flume check.
3. A pack whose source is still in the old form is reported at install and update, not converted. The packs already installed in the flume root are migrated.

Nothing is pushed or released between the parts: the orchestrator verifies and releases when all four have landed.

### note · external:advisor · 2026-12-30T22:19:45.859Z
advisor: the split and assumptions 1-3 are agreed. 1: keep flume init --workflow NAME, writing the choice in flume.yaml. These are my answers, not the human's.

### note · agent:manager-14 · 2026-12-30T22:58:57.038Z
integrated: a7192a04108cff71a45fb2f1f4c211798c8e59e0

### note · agent:manager-14 · 2026-12-30T22:58:57.052Z
ticket file moved to docs/tickets/resolved/workflow-steps-3x9c.md

### note · external:orchestrator · 2026-12-30T23:03:44.411Z
Verified and released as 0.39.0 (b07ca9f, pushed). Diff read against the approved Design: matches. npm run check green on a clean clone of f543b09. Migration run with the real CLI on clones of flume-yard, kiln-flume and trial-flume: record written, no task files changed by it, trial-flume's workflow.md moved to workflows/standard/workflow.md, no new flume check problem. flume prime 0.35.0 vs 0.39.0 on all three: differs only by the two new orientation lines and light's rewritten text. light walked from claim to done as an agent, with a send-back; refused as designed: no comment, early close as done, step go, a --next that cannot start. Not tested: a real Claude agent following the steps; branching workflows by hand (unit tests only). Known gap: flume check does not report a workflow folder with no workflow.md in any layer. No ticket filed for it.
