---
id: fl-rpz9
title: Short task folder names that start with the area or epic
kind: feature
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-n7wu]
related: [fl-c7qa]
resolved: 2026-12-12T04:52:46Z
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
- `flume task update <id> project <p>` (empty for none) changes a task's project and moves its folder. The name is checked as `--project` is.
- `flume task list` and the other commands read every task folder in these places (found by scanning `projects/*`, not from `flume.yaml`), whatever its name, so one that arrives from an old branch is not lost. `flume check` reports a wrong name, a wrong place or a missing area, with the command that repairs it.

### Names

    boxes-looks-_epic-k7tm         the epic
    boxes-looks-distinct-zm6g      tasks in it
    boxes-looks-legend-p3xd
    boxes-go-to-code-cgnf          no epic
    ranges-empty-fails-pevd        no epic

- A task: `<area>-<epic>-<slug>-<id>`, or `<area>-<slug>-<id>` when it is in no epic.
- An epic: `<area>-<epic>-_epic-<id>`. The underscore sorts it before its tasks (except a slug that starts with a digit; accepted). Its slug is the `<epic>` part; it has no other.
- `area` and `slug` are fields in every task.yaml, between `kind` and `created`. The folder name is made from them and never read back, except the ID.
- **Area**: required, one word of lowercase letters and digits, no hyphen, at most 10 characters. `flume task new --area boxes`. A task in an epic takes the epic's area and cannot have another. With no area and no epic, `flume task new` refuses in a line or two, with the areas in use and a command to copy. A task that leaves an epic keeps its area.
- **Slug**: `flume task new --slug distinct`, at most 20 characters, 10 for an epic. Without it, flume takes the first words of the title that fit, never part of a word; accents are folded, and with nothing left it is `task`. Lowercase letters, digits and single hyphens.
- **Renaming**: `flume task update <id> area <a>` and `flume task update <id> slug <s>` rename the folder, in one commit. So does moving a task to another epic. Changing an epic's area or slug renames its tasks too, open and resolved, in any project; everything is checked before the first write. Each rename is a line in the task's history. The ID never changes. A new title does not rename the folder.
- **Links follow a rename**: any `[[...]]` with the old name as a whole path part (also with a label, a heading or a part) is rewritten in the roadmap and in the Markdown files of every task, open and resolved, in the same commit. Only that part changes. So flume now writes and commits `roadmap.md`, for link targets only. When a file outside the renamed folders needs a rewrite and has uncommitted changes, the rename is refused, naming it, and nothing changes.
- **Agents choose the names**: `flume prime` and `flume help tasks` say to give a slug and to reuse an area already in use. `flume task list` shows the area and filters with `--area`.

### Migration

One migration (`task-folders`, 0.28.0 to 0.29.0, fl-n7wu), run once in each workspace. The main code reads only the new layout, from this release on.

- It moves every task, open or resolved, to its project's folder and renames it, and links follow as for any rename.
- Nobody is asked for names. The slug is the first words of the title that fit. The area is the epic's when there is one; otherwise, and for an epic, it is `misc`. An agent or the human gives better ones afterwards with `flume task update`.
- It refuses, naming every case, when a task.yaml does not parse, an ID is missing, doubled or not the folder's, or a project name cannot be a folder.
- The help and the CHANGELOG say: merge other branches into main before updating. A branch merged later can conflict, and where two tasks have byte-identical files git can put an edit into the wrong one without saying so.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "What about task folder name length? I want to be sure our task folder names are easy to browse. They don't need to match the title. They should start with the area or epic short name for sorting purposes."

The kiln onboarding report (2026-12-11, finding F4) also noted that retitling a task leaves the old name on its folder, which the help does not say.

The human, 2026-12-11 (to the advisor, verbatim), on project folders and a required area: "Hold on rpz9 until I approve. Explain in more details. Folders for projects and also an are or epic required?" Then: "Approve project folders. Question though: should we invert tasks into projects? We already have project folders right?

Second I appprove area or epic but not sure on naming and sorting. It's tempting to sort <area>-<epic>-<slug>-<id>

Not sure if epic is a shortened epic slug or just the epic ID"

The advisor recommended projects/<project>/tasks, the epic's slug and not its ID, and the length limits. The human (verbatim): "Considering calling an epic "<area>-<epic>-_epic-<id>" so it sorta first. Otherwise all agreed. Is that distracting? Also would take up any room for the actual epic slug which then wouldn't be used". Checked: `_epic` sorts first in ls here and in the ordering Obsidian uses.

The advisor's draft let old tasks stay where they were until given an area. The human, 2026-12-11 (verbatim): "Approve but unsure about migration. I'd like to force migrations asap and drop the code asap for older features and layouts". The migration section was rewritten by the advisor to match; its details (the plan file, refusing until migrated) are the advisor's.

The human then chose tracked migrations over a temporary command (verbatim, on fl-n7wu): "I'd rather see the repo tracking and running migrations so we can delete the mainline code asap". The migration section was rewritten to match.

Before building, the worker (task-folders) checked the design against the code and tried the migration in scratch repos, 2026-12-12; the findings (A to E) and manager-5's decisions are on the thread. The Design was brought in line with them.
