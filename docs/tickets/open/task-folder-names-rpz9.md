---
id: fl-rpz9
title: Short task folder names that start with the area or epic
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-c7qa]
---

## The ask

Task folders that are easy to browse: each project's tasks are in that project's folder, and names are short and start with the area, then the epic, so related tasks sort together. Names need not match the title. Today every project's tasks share one folder, and the name is the title cut at 50 characters, often mid-word (`an-empty-range-is-constructible-and-fails-every-ro-pevd`).

## Design

### Where

In the flume root:

    projects/glassbox/project.md
    projects/glassbox/guides/
    projects/glassbox/tasks/            open tasks of the project
    projects/glassbox/archive/tasks/    resolved ones
    tasks/                              open tasks with no project
    archive/tasks/                      resolved ones

- A setup with no projects does not change.
- Changing a task's project moves its folder.
- `flume task list` and the other commands read all of these places.

### Names

    boxes-looks-_epic-k7tm         the epic
    boxes-looks-distinct-zm6g      tasks in it
    boxes-looks-legend-p3xd
    boxes-go-to-code-cgnf          no epic
    ranges-empty-fails-pevd        no epic

- A task: `<area>-<epic>-<slug>-<id>`, or `<area>-<slug>-<id>` when it is in no epic.
- An epic: `<area>-<epic>-_epic-<id>`. The underscore sorts it before its tasks. Its slug is the `<epic>` part; it has no other.
- **Area**: required, at most 10 characters, the field `area` in task.yaml. `flume task new --area boxes`. A task in an epic takes the epic's area and cannot have another. With no area and no epic, `flume task new` refuses and lists the areas in use.
- **Slug**: `flume task new --slug distinct`, at most 20 characters, 10 for an epic. Without it, flume takes the first words of the title that fit, never part of a word.
- **Renaming**: `flume task update <id> area <a>` and `flume task update <id> slug <s>` rename the folder and fix links to the old name in the roadmap. So does moving a task to another epic. Changing an epic's area or slug renames its tasks too. The ID never changes. A new title does not rename the folder.
- **Agents choose the names**: `flume prime` and `flume help tasks` say to give a slug and to reuse an area already in use. `flume task list` shows the area and filters with `--area`.

### Migration

Every workspace is migrated once, at the update. No command reads the old layout except the migration.

- While any task, open or resolved, is in the old layout, every command that reads or writes tasks refuses, says why and names `flume migrate`. So does `flume serve`.
- `flume migrate --plan` writes a file listing every task with its ID, title, project and epic, and a proposed slug, and an empty area. An agent or the human fills in the areas and changes slugs they do not like.
- `flume migrate <file>` checks the whole file first (every task listed, every area given, all names valid) and changes nothing if anything is wrong. Then it moves and renames every folder and fixes the links in the roadmap, in one commit. It works without the daemon, and refuses while one is running.
- It also writes `owner` into tasks that have an assignee and no owner (fl-jde4), and the code that reads such tasks as owned by their assignee is removed here.
- The release notes say to migrate, with the steps.
- The migration code is temporary: a follow-up ticket removes it once the human says every workspace is migrated.
- Add a project rule, `.bridle/rules/migrate-at-once.md`, with the human's words below: a change of format or layout ships with a forced one-time migration, no code keeps reading the old form, and the migration itself is removed as soon as every workspace has run it.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "What about task folder name length? I want to be sure our task folder names are easy to browse. They don't need to match the title. They should start with the area or epic short name for sorting purposes."

The kiln onboarding report (2026-12-11, finding F4) also noted that retitling a task leaves the old name on its folder, which the help does not say.

The human, 2026-12-11 (to the advisor, verbatim), on project folders and a required area: "Hold on rpz9 until I approve. Explain in more details. Folders for projects and also an are or epic required?" Then: "Approve project folders. Question though: should we invert tasks into projects? We already have project folders right?

Second I appprove area or epic but not sure on naming and sorting. It's tempting to sort <area>-<epic>-<slug>-<id>

Not sure if epic is a shortened epic slug or just the epic ID"

The advisor recommended projects/<project>/tasks, the epic's slug and not its ID, and the length limits. The human (verbatim): "Considering calling an epic "<area>-<epic>-_epic-<id>" so it sorta first. Otherwise all agreed. Is that distracting? Also would take up any room for the actual epic slug which then wouldn't be used". Checked: `_epic` sorts first in ls here and in the ordering Obsidian uses.

The advisor's draft let old tasks stay where they were until given an area. The human, 2026-12-11 (verbatim): "Approve but unsure about migration. I'd like to force migrations asap and drop the code asap for older features and layouts". The migration section was rewritten by the advisor to match; its details (the plan file, refusing until migrated) are the advisor's.
