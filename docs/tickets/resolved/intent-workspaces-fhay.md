---
id: fl-fhay
title: "Intent: workspaces (docs/intent/workspaces.md and its provenance)"
kind: docs
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-87ym, fl-84w9, fl-tf7c, fl-e9dc]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: closed, not moved: done, docs/intent/workspaces.md has its items.

## The ask

Write the workspaces intent, docs/intent/workspaces.md (with docs/provenance/workspaces.md): how a flume workspace is laid out (the workspace folder and its .flume, the flume root repo, project repos beside it, the <project>-flume names), and that every command finds the flume root the same way from any folder in the workspace. Bug fl-87ym got through because nothing stated this. Drafted for the human's review (P8).

## Design

Drafted with the human 2026-12-07, for their review and approval (P8): docs/intent/workspaces.md
(i-65b3, i-b03a, i-7685, i-0b9b, i-c1be, i-d9d9, i-b231, i-bc68, i-c81d, i-6f6c, i-91f1) and docs/provenance/workspaces.md.

- Covers the multi-repo workspace layout only. A single repository holding its own flume files is
  still supported and used; how it fits is fl-tf7c.
- The flume root's name (`<workspace>-flume`, Yard, HQ) is not part of the intent.
- The main reason for the layout is the agents' scope: a Claude Code agent works within the folder it
  is launched in (i-65b3). The workspace folder is never tracked in git (i-b03a).

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim), on bug fl-87ym: "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this." Then, asked whether to file an intent ticket for workspaces and a check of the test suite: "Yes, file both" ... "ask the orchestra to make a new unnamed advisor for Flume. Then you can pass these off to that advisor."

The human, 2026-12-07 (to the advisor, verbatim), on whether naming the root after the workspace belongs in the intent: "no". On whether the one-repo setup stays with fl-tf7c: "yes I still have single-repo setups they just aren't my workhorses".

The human, 2026-12-07 (to the advisor, dictated), added the agents' scope as the overriding reason for the layout, and that the workspace root is never tracked in git (submodules, or a repo ignoring its project folders, both break things); quoted in full in docs/provenance/workspaces.md under i-65b3 and i-b03a.

The human, 2026-12-07 (to the advisor, dictated), added that projects in one workspace may differ in workflow, agents, roles, guides, responsibility, architecture, language and security needs, with agents under different constraints (browser use); quoted in docs/provenance/workspaces.md under i-c1be and i-d9d9.

The human, 2026-12-07 (to the advisor, dictated), added that agents and tasks usually belong to one project, and that work can span projects (tasks with no project, paired tasks, dependencies across projects); quoted in docs/provenance/workspaces.md under i-b231 and i-bc68.
