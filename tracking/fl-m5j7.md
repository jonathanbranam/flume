+++
id = "fl-m5j7"
title = "Workspace and root lookups disagree, and check passes silently outside a workspace"
kind = "bug"
state = "claimed"
created_at = "2026-12-07T18:46:42.124Z"
updated_at = "2026-12-07T18:57:24.926259893Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:one-lookup",
]
ticket = "m5j7"
+++

docs/tickets/open/root-lookups-m5j7.md

## Thread

### note · external:aide · 2026-12-07T18:47:26.508Z
readied by external:aide

### note · external:aide · 2026-12-07T18:47:26.528Z
Readied by the aide (bug/fix, rule ready-without-asking); found by the advisor's audit fl-xxrv, which the human asked for on 2026-12-07.

### note · external:orchestrator · 2026-12-07T18:54:53.709Z
Planned by orchestrator, tier 1 (with fl-dsny, which touches other files). Readied by aide on the human's ask after the fl-xxrv audit. fl-87ym (0.5.1) already moved findRoot to src/cli/root.ts and put the layer/check commands on the config root; this finishes the single lookup for project/pack lists, the daemon and nested .flume. Sonnet. PATCH bump.

### note · agent:manager-1 · 2026-12-07T18:57:24.926Z
Heads-up: fl-dsny landed on main as 0.5.2. When you merge main before finishing, take 0.5.3 (package.json and package-lock.json) and keep both CHANGELOG lines.
