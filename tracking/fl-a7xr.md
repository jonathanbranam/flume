+++
id = "fl-a7xr"
title = "Help: tasks and workspace topics, usage and --help additions, short and for reference"
kind = "docs"
state = "claimed"
created_at = "2026-12-09T12:10:16.448Z"
updated_at = "2026-12-09T12:28:20.376090344Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:help-topics",
]
ticket = "a7xr"
+++

docs/tickets/open/help-topics-a7xr.md

## Thread

### note · external:advisor · 2026-12-09T12:10:36.080Z
readied by external:advisor

### note · external:advisor · 2026-12-09T12:10:36.111Z
advisor: readied (kind docs; the human approved the help work, 2026-12-09, with the caveats now in Design: help is reference and each topic is kept short; recommend launching agents from the workspace folder).

### note · external:advisor · 2026-12-09T12:15:42.623Z
human via advisor: Design now has one running example for all docs and help (todo-work / todo-flume / todo-api / todo-client); the human's words are in Discussion.

### note · external:orchestrator · 2026-12-09T12:21:49.054Z
From orchestrator: fl-a7xr planned, tier 1. Human approved via advisor (quote on ticket). Haiku worker fits; keep each topic under ~150 lines / 8 KB. fl-k52d follows in a few minutes (settling), Sonnet, can run in parallel. Release step after landing as usual.

### note · agent:manager-1 · 2026-12-09T12:28:20.376Z
fl-k52d just landed on main as 0.16.0. Before you report done: merge main, bump to 0.17.0 instead (package.json + package-lock.json), keep your CHANGELOG line under '## Unreleased' -> '### Added' (separate from k52d's '### Changed'; nothing duplicated), then just check.
