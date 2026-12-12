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

ON HOLD: the human said "Hold on rpz9 until I approve" (2026-12-11). Do not ready it without their go.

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

### Existing tasks

They are still read where they are, under their old names, and `flume check` accepts them. Giving one an area renames it and moves it to its project's folder.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "What about task folder name length? I want to be sure our task folder names are easy to browse. They don't need to match the title. They should start with the area or epic short name for sorting purposes."

The kiln onboarding report (2026-12-11, finding F4) also noted that retitling a task leaves the old name on its folder, which the help does not say.

The human, 2026-12-11 (to the advisor, verbatim), on project folders and a required area: "Hold on rpz9 until I approve. Explain in more details. Folders for projects and also an are or epic required?" Then: "Approve project folders. Question though: should we invert tasks into projects? We already have project folders right?

Second I appprove area or epic but not sure on naming and sorting. It's tempting to sort <area>-<epic>-<slug>-<id>

Not sure if epic is a shortened epic slug or just the epic ID"

The advisor recommended projects/<project>/tasks, the epic's slug and not its ID, and the length limits. The human (verbatim): "Considering calling an epic "<area>-<epic>-_epic-<id>" so it sorta first. Otherwise all agreed. Is that distracting? Also would take up any room for the actual epic slug which then wouldn't be used". Checked: `_epic` sorts first in ls here and in the ordering Obsidian uses.
