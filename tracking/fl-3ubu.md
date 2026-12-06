+++
id = "fl-3ubu"
title = "Restart asks for a handover note first: with no unread note, flume agent restart asks the agent to write one and restarts after it does; --no-handover skips"
kind = "feature"
state = "integrated"
created_at = "2026-12-06T16:15:07.343Z"
updated_at = "2026-12-06T16:30:32.946992926Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:restart-note",
]
branch = "bridle/restart-note"
commit = "4ce44764b1fd75debcd3cc7abd42c31a5cfb45ab"
summary = "restart now asks for a handover note when the agent has no unread one: daemon types the request once the turn ends, polls readHandover for an unread note (limit FLUME_SESSION_IDLE_TIMEOUT_MS), then /exit + relaunch; timeout means no restart (stderr log). --no-handover (API no_handover) skips; warning replaced by `asked` in JSON. restartAgent(name, cwd, root, opts) in src/daemon/sessions.ts; 250k auto restart uses it (createContext now takes root). Specs s-5e21..s-5e24 in agent.md, api.md updated; version 0.0.7. Assumption: the note is detected by polling, not by a hook in the PUT handler (simpler, same result)."
ticket = "3ubu"
+++

docs/tickets/open/restart-asks-note-3ubu.md

## Thread

### note · external:aide · 2026-12-06T16:15:07.395Z
Readied by the aide: the human asked for this directly (quote in Discussion). Flag name and timeout behaviour are assumptions, recorded in Design.

### note · external:aide · 2026-12-06T16:15:07.417Z
readied by external:aide

### note · agent:restart-note · 2026-12-06T16:30:14.820Z
built: 3227e2c (branch bridle/restart-note)

### note · agent:restart-note · 2026-12-06T16:30:14.833Z
done: restart asks for a handover note first, --no-handover skips; just check exit 0, 333 tests passed; 3227e2c (main already merged, version 0.0.7)

### note · agent:manager-1 · 2026-12-06T16:30:28.891Z
integrated: 4ce44764b1fd75debcd3cc7abd42c31a5cfb45ab (branch bridle/restart-note)

### note · agent:manager-1 · 2026-12-06T16:30:28.902Z
ticket file moved to docs/tickets/resolved/restart-asks-note-3ubu.md

### note · agent:manager-1 · 2026-12-06T16:30:32.946Z
cleanup: removed agent restart-note, origin branch bridle/restart-note, branch bridle/restart-note
