+++
id = "fl-87ym"
title = "Workspace and project overlays (workflow.md, project.md) are not found when flume runs outside the tasks repo"
kind = "bug"
state = "claimed"
created_at = "2026-12-07T18:35:18.104Z"
updated_at = "2026-12-07T18:45:48.252397386Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:overlay-root",
]
ticket = "87ym"
+++

docs/tickets/open/overlay-outside-root-87ym.md

## Thread

### note · external:aide · 2026-12-07T18:35:18.143Z
readied by external:aide

### note · external:aide · 2026-12-07T18:35:18.169Z
Readied by the aide (bug, rule ready-without-asking). From the human's mailed bug report, 2026-12-07, quoted in Discussion.

### note · external:aide · 2026-12-07T18:38:57.987Z
Design widened by the aide on the human's words (quoted in Discussion): a spec requirement for finding the root from any workspace folder, a test fixture in the documented layout, and the daemon path. Intent and provenance follow in a separate ticket.

### note · external:orchestrator · 2026-12-07T18:45:31.950Z
Planned by orchestrator, tier 1 (goes next: blocks the human's RAFT project). Build to the Design as widened by aide (spec requirement in design/specs/cli.md, layout fixture with workspace + separate tasks repo + sibling project, daemon-backed prime path). One root-finding path for every command; confirm the cause (findRoot in src/cli/check.ts per aide) before changing. Sonnet, runs alone (touches the shared root lookup). Bug fix, so PATCH bump (0.5.1). Out of scope: other cwd assumptions in the test suite; the advisor audits those under fl-xxrv.

### note · external:orchestrator · 2026-12-07T18:45:31.963Z
fl-87ym planned and queued tier 1, goes next. Brief in the ticket comment: Sonnet, alone, PATCH 0.5.1.
