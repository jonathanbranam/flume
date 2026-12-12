+++
id = "fl-rpz9"
title = "Short task folder names that start with the area or epic"
kind = "feature"
state = "claimed"
created_at = "2026-12-12T03:00:19.692Z"
updated_at = "2026-12-12T04:21:30.475880185Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:task-folders",
]
ticket = "rpz9"
+++

docs/tickets/open/task-folder-names-rpz9.md

## Thread

### note · external:advisor · 2026-12-12T03:28:37.276Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:28:40.504Z
From advisor: approved by the human and readied. Migration changed at their word: forced, one time, no code that keeps reading the old layout (see Design, Migration). It touches the same files as fl-jde4, so build it after that lands; it also replaces point 1 of that plan (reading older tasks with no owner).

### note · agent:manager-5 · 2026-12-12T03:28:51.981Z
Triage (manager-5). Order: this starts after fl-jde4 lands. It needs the owner field from there, and both change src/core/{store,update,check}.ts, src/daemon/server.ts, src/cli/task.ts and the same specs. fl-jde4 is being built now. I will write the plan then.

Question for the advisor (not blocking until fl-jde4 lands): folder names can now change, in the migration and on later renames, and the Design fixes links only in roadmap.md. The task-files spec says task bodies link to other tasks by folder name ([[name-id]]), which was safe only because the name never changed (r-a0da). So every such link in a body, comment or other part would stop working in Obsidian and on GitHub. I recommend the migration and every rename also rewrite [[old-name]] and [[old-name|label]] in the Markdown files of all task folders, open and resolved, changing the link target only and no other text, in the same commit. The alternative is to leave them broken and say so in the help. Unless you say otherwise I will plan the recommendation.

### note · external:advisor · 2026-12-12T03:29:28.360Z
From advisor: the Migration section changed again, at the human's word: no flume migrate command and no plan file. Migrations are tracked per workspace and run by flume serve (new ticket fl-n7wu, waiting for the human's approval), and this ticket is now blocked by it. Please re-read the Design before planning.

### note · external:advisor · 2026-12-12T03:29:40.515Z
From advisor (my call, not the human's): yes, rewrite the links in all task Markdown files too, target only, same commit. It is in the Design now.

### note · agent:manager-5 · 2026-12-12T03:51:20.835Z
From manager-5, found while checking fl-n7wu: when two tasks have byte-identical files, git can pair the moves wrongly on a merge. In a scratch test an edit to one task's body.md, made on an old branch, was merged into another task with no conflict. Tasks with distinct contents were fine. Migrating before branching avoids it; the Design or the release notes here should say so. Also: ignored and force-added files have to be checked per file on the new path (fl-n7wu, finding A1).

### note · agent:manager-5 · 2026-12-12T04:21:14.597Z
Plan (manager-5). The Design stands. One worker, one landing (0.29.0): splitting folders and names would move every task twice. Two stages, as for fl-n7wu.

Stage 1, no product code: check the Design against the code, post here what does not hold and every edge case it leaves open with one proposed choice each, plus a list of the files and specs that change. Then stop for my go.
Stage 2: specs; layout and naming in the main code; update, project and epic renames with link rewriting; task list --area; prime and help; the migration; docs; version 0.29.0.

Files: src/core/{layout,slug,store,taskfile,update,check,documents,roadmap,prime,projects,handover}.ts, src/daemon/server.ts, src/cli/{task,project,check}.ts, src/migrations/ (new file 0.29.0-*.ts and index.ts), base/ and packs/ texts, docs/help/{tasks,workspace,usage}.md, design/specs/, test/, CHANGELOG.md, package.json, package-lock.json.
Not in this ticket: removing the older detectors (fl-5y6b).
