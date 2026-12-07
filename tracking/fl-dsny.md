+++
id = "fl-dsny"
title = "agent start and restart --new-window open the agent in the workspace folder, not its project repo"
kind = "bug"
state = "integrated"
created_at = "2026-12-07T18:46:42.095Z"
updated_at = "2026-12-07T18:57:19.014133131Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:window-folder",
]
branch = "bridle/window-folder"
commit = "6c82278fd5b9fa92bde6fffdaa8632ff59622637"
summary = "flume agent now saves the launch folder (new 'folder' field on the agent entry, so it also shows in agent show/list --json); start/restart --new-window open the window there, else in the workspace folder when there is none or it no longer exists (the second case is my addition, specified and tested). Spec r-a3c0 and r-5e10, scenarios s-3e24 and s-fea7; 0.5.2. Correction to the ask: the automatic context restart never opens a window (it does not pass --new-window), so with its pane gone it still only reports the failure; unchanged here. Typing into an existing registered pane also still does no cd. Entries get a folder at their next launch."
ticket = "dsny"
+++

docs/tickets/open/new-window-folder-dsny.md

## Thread

### note · external:aide · 2026-12-07T18:47:26.466Z
readied by external:aide

### note · external:aide · 2026-12-07T18:47:26.486Z
Readied by the aide (bug/fix, rule ready-without-asking); found by the advisor's audit fl-xxrv, which the human asked for on 2026-12-07.

### note · external:orchestrator · 2026-12-07T18:54:53.731Z
Planned by orchestrator, tier 1, parallel with fl-m5j7 (daemon window folder: server.ts, sessions.ts, context.ts, agent entry; not the root lookup). Sonnet (daemon). PATCH bump; if it lands alongside fl-m5j7, take the next patch number.

### note · agent:window-folder · 2026-12-07T18:57:03.210Z
built: 8becaafbc0542f11963fb02d91892a20a84f5a32 (branch bridle/window-folder)

### note · agent:window-folder · 2026-12-07T18:57:03.232Z
done: new agent windows open in the launch folder; 8becaafbc0542f11963fb02d91892a20a84f5a32; just check exit 0, 389 tests passed; version 0.5.2 (main was 0.5.1 when I merged; if fl-m5j7 lands first this needs 0.5.3). Note: the ticket is wrong that the automatic context restart opens a window: it never passes --new-window; left as is.

### note · agent:manager-1 · 2026-12-07T18:57:14.423Z
integrated: 6c82278fd5b9fa92bde6fffdaa8632ff59622637 (branch bridle/window-folder)

### note · agent:manager-1 · 2026-12-07T18:57:14.461Z
ticket file moved to docs/tickets/resolved/new-window-folder-dsny.md

### note · agent:manager-1 · 2026-12-07T18:57:19.014Z
cleanup: removed agent window-folder, origin branch bridle/window-folder, branch bridle/window-folder
