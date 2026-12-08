---
id: fl-xgyb
title: "flume help packs: what a pack is, using packs, and writing one"
kind: feature
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-8nn4]
related: [fl-8nn4, fl-j4dn]
resolved: 2026-12-08T14:49:58Z
---

## The ask

Add a `flume help packs` topic, so an agent can learn packs from flume itself (P5): what a pack is, how to list, install, update, remove, enable and disable one, the built-in packs, and how to write a pack.

## Design

- A help topic `docs/help/packs.md`, listed in `flume help`. Sections:
  - **What a pack is**: a folder of layered files (workflow, roles, guides, templates) with a
    pack.yaml, enabled per workspace or project, merged between flume's base and the workspace
    (link to `flume help layers`).
  - **Using packs**: `flume pack list`, `install` (git URL with `--ref`, local folder,
    `--builtin`; with no path it lists a source's packs), `update`, `remove`, `enable`,
    `disable`, `--project`; what install prints and when it asks; the built-in packs
    (`flume pack install --builtin` with no name lists them).
  - **Writing a pack**: the folder layout, pack.yaml fields, the files a pack may hold, tags
    (`@replace`), checking it (`flume check`, `--layers` on prime, guide and task template), and
    publishing it in a git repo.
- Source of truth: docs/intent/packs.md and design/specs/packs.md; the topic explains, it does not
  restate the specs.
- `flume pack --help` points to `flume help packs`.
- A test that `flume help packs` prints and that `flume help` lists it.

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "i don't see a \"flume help packs\" or similar; I
think that is something very important we need to add. I thought there was \"flume help layers\"
as well but I don't see that. we need to beef up the flume help for agents"
