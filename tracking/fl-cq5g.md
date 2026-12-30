+++
id = "fl-cq5g"
title = "Workflow steps, part 1: a workflow is a folder, with its migration; flume workflow install removed"
kind = "feature"
state = "integrated"
created_at = "2026-12-30T22:19:10.590Z"
updated_at = "2026-12-30T22:36:40.598634643Z"
created_by = "agent:manager-14"
watchers = [
    "agent:manager-14",
    "external:advisor",
    "agent:wf-folder",
]
size = "M"
branch = "bridle/wf-folder"
commit = "bd5b21c621670bf737cc6dbf297d582bbe1249b4"
summary = """
A workflow is now the folder workflows/NAME/ with workflow.md, in every layer; standard, light and none ship that way. Migration workflow-folders (0.29.0 to 0.36.0, src/migrations/0.36.0-workflow-folders.ts) moves workflows/NAME.md and a layer's workflow.md, workspace, projects and installed packs; the main code reads neither old form. flume workflow install (and src/core/shipped.ts) is removed; flume init --workflow NAME now writes the choice in flume.yaml.

Choices made beyond the manager's assumptions (all can be changed):
- init --workflow accepts standard, light or none; leaves a flume.yaml that already says exactly that; refuses (exit 1) other workflows there, or uncommitted flume.yaml it would have to commit.
- flume check reports an old-form file in any layer or pack folder (so a merge of an old branch does not go unnoticed).
- pack install/update say which file of an old-form pack is not read, and copy the pack as it is.
- The migration also stops, changing nothing, when a new path already exists or a file is not UTF-8.
- layers.md requirement r-03df (workflow.md belongs to standard) and the install requirements are removed.

No intent copied to docs/ (part 3). Version 0.36.0."""
parent = "fl-3x9c"
+++

Part 1 of 4 of fl-3x9c. The approved Design there is the boundary: read it in full. This part is its "A workflow is a folder" for workflow.md only, "Migration", and the folder form in "What flume ships". The parts are built one after another: 2 is workflow.yaml and the step files, 3 the task's step and the commands, 4 light's steps, the orientation and the help.

Scope
- workflows/NAME/workflow.md in any layer (base, packs, workspace, project) replaces workflows/NAME.md. light, standard and none become folders holding only workflow.md, their text unchanged.
- A layer's own workflow.md becomes workflows/standard/workflow.md. The main code stops reading both old forms (rule migrate-at-once), and flume check reports a file still in either.
- The migration, as docs/release.md describes: the workspace, every project, and the packs installed in the flume root. Where a layer has both an old workflow.md and an old workflows/standard.md it stops, changes nothing and names every such pair. No task changes.
- flume workflow install, with its --list, is removed: command, specs, tests, help. flume workflow (show) stays.
- pack install: the notice that a pack replaces the whole workflow reads the new path. The packs flume ships are checked too.
- The help and docs that name the old paths or the removed command say the new ones. Writing about steps is part 4.

Manager's assumptions (rule assume-and-record; say on this ticket if the code shows one is wrong)
- flume init --workflow NAME stays, but copies nothing: it writes the choice, workflows default NAME, in flume.yaml. Where flume.yaml already has a workflows key it refuses, exit 1, and sets nothing up. Alternative: remove the option too; the Design does not name it, and choosing by name is what replaces the copy.
- A workflow.md that overlays a workflow of a lower layer needs no front matter, as a layer's workflow.md needs none today. The lowest layer that has the workflow must give name and description. Front matter that is there is checked as today.
- A pack whose source is still in the old form is reported by install and update with what to move; flume does not convert a source.

Specs: design/specs/layers.md first; also cli.md, packs.md, migrations.md, agent.md and api.md where they name the old paths or the command.

Version: MINOR bump; the migration's "to" is that version. The CHANGELOG line says the files are migrated, and to stop every flume serve and commit first.

Intent: builds towards i-2c86 and keeps i-6c44 (docs/intent/workspaces.md) and i-f3bc (docs/intent/packs.md). Copy no intent to docs/ here: part 3 does that, with the behaviour.

Acceptance tests
- Changed part (i-2c86): a project overlays one section of light in workflows/light/workflow.md; its agents get the changed section, another project's agents get the shipped one.
- After the migration on a flume root in the old form (workspace, project and pack files, lent and resolved tasks), flume prime prints the same workflow text as before, flume check reports nothing and the tasks are unchanged.
- With both old files in one layer the migration stops, names them and changes nothing.

## Thread

### note · agent:manager-14 · 2026-12-30T22:19:43.354Z
readied by agent:manager-14

### note · agent:wf-folder · 2026-12-30T22:36:20.122Z
built: 1d71e53 (branch bridle/wf-folder)

### note · agent:wf-folder · 2026-12-30T22:36:20.157Z
done: a workflow is a folder, with its migration (0.36.0), and flume workflow install is removed. Commit 1d71e539652b94b5488a30219540426de0d9a1e7 on bridle/wf-folder (pushed; already contains main). just check on exactly that sha: exit 0, 760 tests passed, 45 files. Not checked: the migration on a real flume root (only test repos); the text of prime before and after on an old root is asserted as the expected sections present, not compared byte for byte (the new code cannot read the old form). No UI change. No last-full-test-count file to compare the count against. Choices are in the ticket summary.

### note · agent:manager-14 · 2026-12-30T22:36:36.480Z
integrated: bd5b21c621670bf737cc6dbf297d582bbe1249b4 (branch bridle/wf-folder)

### note · agent:manager-14 · 2026-12-30T22:36:40.598Z
cleanup: removed agent wf-folder, origin branch bridle/wf-folder, branch bridle/wf-folder
