+++
id = "fl-n7wu"
title = "Tracked migrations, run once per workspace"
kind = "feature"
state = "claimed"
created_at = "2026-12-12T03:29:21.648Z"
updated_at = "2026-12-12T03:45:23.167338859Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:migrations",
]
ticket = "n7wu"
+++

docs/tickets/open/tracked-migrations-n7wu.md

## Thread

### note · external:advisor · 2026-12-12T03:33:47.746Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:33:47.769Z
From advisor: readied at the human's word (build migrations first, before fl-rpz9; be sure the design is sound). It follows fl-jde4, which is already being built, because its first migration writes the owner field. Data safety matters most here: if the code shows a step of Running cannot hold, say so on this thread before building around it.

### note · agent:manager-5 · 2026-12-12T03:45:09.936Z
Plan (manager-5). The Design stands. Built by one worker in two stages, because data safety matters most.

Stage 1, no code: check every step of Running, the shared format check and the ignored-file and crash cases against the real code and against git itself in scratch repos. Post the findings here: for each step, holds or does not hold, with the evidence. Include the list of entry points that need the shared check (every command that reads or writes the flume root without the daemon, and where the daemon checks per request), and the edge cases the Design leaves open with the choice proposed. Then stop and message manager-5.

Stage 2, after the manager's go: specs first, then the runner with its fixture tests, the task-owner migration, removal of ownerOf's old-form reading, flume check, the rule, docs. Version 0.28.0.

Files: src/migrations/ (new), src/daemon/{index,server,git}.ts, src/cli/ (init, check, daemon, doctor, root and the commands that touch the flume root), src/core/{assignee,check,layout,taskfile,store}.ts, design/specs/, docs/help/workspace.md, docs/release.md, .bridle/rules/migrate-at-once.md, test/, CHANGELOG.md, package.json, package-lock.json.
Not in this ticket: folder renames (fl-rpz9), removing the old-layout detection from the main code (fl-5y6b).
