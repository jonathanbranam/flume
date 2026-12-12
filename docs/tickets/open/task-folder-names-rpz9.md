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

Task folder names that are easy to browse: short, and starting with the area or epic's short name so related tasks sort together. They need not match the title. Today the name is the title cut at 50 characters, often mid-word (`an-empty-range-is-constructible-and-fails-every-ro-pevd`).

## Design

Draft (advisor, 2026-12-11), for the human's review.

A folder is named `<area>-<short name>-<id>`:

    boxes-epic-k7tm
    boxes-distinct-look-zm6g
    boxes-go-to-code-cgnf
    ranges-empty-fails-pevd

- **Area**: one short word or two, at most 12 characters, saved as the field `area` in task.yaml. `flume task new --area boxes`. A task with a parent takes its epic's area unless one is given, so an epic and its tasks sort together.
- **Short name**: `flume task new --slug distinct-look`, at most 24 characters. Without it, flume takes the first words of the title that fit, never part of a word. An epic's defaults to `epic`.
- **Renaming**: `flume task update <id> area <a>` and `flume task update <id> slug <s>` rename the folder, and fix links to the old name in the roadmap. The ID never changes. A new title does not rename the folder. Changing an epic's area also changes its tasks that had the same one.
- **Agents choose the names**: `flume prime` and `flume help tasks` say to give a slug, and to reuse an area already in use. `flume task list` shows the area and filters with `--area`.
- **Existing tasks** keep their names until renamed; `flume check` accepts both.

### Open for the human

- With no area and no epic, does `flume task new` refuse (advisor's pick), or make a name with no prefix?

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "What about task folder name length? I want to be sure our task folder names are easy to browse. They don't need to match the title. They should start with the area or epic short name for sorting purposes."

The kiln onboarding report (2026-12-11, finding F4) also noted that retitling a task leaves the old name on its folder, which the help does not say.
