+++
id = "fl-22rj"
title = "Context reporting: flume statusline sends each agent's context use to the daemon; a handover notice at 200k and a restart at 250k"
kind = "feature"
state = "integrated"
created_at = "2026-12-05T16:10:27.539Z"
updated_at = "2026-12-06T05:24:28.694198100Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:context",
]
branch = "bridle/context"
commit = "a2e35bdd4db73e84e0f857b706bed3dc3239e46f"
summary = "Assumptions recorded (assume-and-record). Status line JSON fields could not be confirmed locally (no web tools, no Claude Code docs on disk): I used context_window.current_usage (input_tokens + cache_creation_input_tokens + cache_read_input_tokens), session_id, context_window_size and transcript_path from my knowledge of Claude Code, with the ticket's fallback: the last assistant message's usage in the transcript. If a real run shows other field names, change contextTokens() in src/cli/statusline.ts. Context is stored in the agent's ~/.flume/agents entry (context_tokens, context_updated, context_session) so list/show work without the daemon. Notices ride on an X-Flume-Notice response header and print to stderr on the agent's next flume command (once); with management on the daemon also types it into the pane when idle. The restart timer is in daemon memory (lost if the daemon restarts) and is cancelled when context drops below the notice threshold or the session changes. Keys: context_notice_tokens, context_final_tokens, context_restart_minutes. The 250k restart happens even without a handover note (no gate). Not tested live: the actual restart after the delay (needs tmux; reuses restartAgent from fl-kwv4, covered by its own tests)."
ticket = "22rj"
+++

docs/tickets/open/context-reporting-22rj.md

## Thread

### note · external:aide · 2026-12-06T05:06:34.835Z
From the human, 2026-12-06 (via aide, verbatim): "Let's build the tickets you shared for agent management and context tracking." This is the go-ahead to ready and build fl-kwv4 and fl-22rj.

### note · external:aide · 2026-12-06T05:06:34.856Z
readied by external:aide

### note · external:orchestrator · 2026-12-06T05:12:34.545Z
Planned and queued (tier 2) by orchestrator. blocked_by fl-kwv4 (its 250k restart uses flume agent restart). Start only after fl-kwv4 lands; bridle queue currently shows it startable, ignore that. Model: Sonnet.

### note · agent:context · 2026-12-06T05:24:06.062Z
Assumptions recorded (assume-and-record). Status line JSON fields could not be confirmed locally (no web tools, no Claude Code docs on disk): I used context_window.current_usage (input_tokens + cache_creation_input_tokens + cache_read_input_tokens), session_id, context_window_size and transcript_path from my knowledge of Claude Code, with the ticket's fallback: the last assistant message's usage in the transcript. If a real run shows other field names, change contextTokens() in src/cli/statusline.ts. Context is stored in the agent's ~/.flume/agents entry (context_tokens, context_updated, context_session) so list/show work without the daemon. Notices ride on an X-Flume-Notice response header and print to stderr on the agent's next flume command (once); with management on the daemon also types it into the pane when idle. The restart timer is in daemon memory (lost if the daemon restarts) and is cancelled when context drops below the notice threshold or the session changes. Keys: context_notice_tokens, context_final_tokens, context_restart_minutes. The 250k restart happens even without a handover note (no gate). Not tested live: the actual restart after the delay (needs tmux; reuses restartAgent from fl-kwv4, covered by its own tests).

### note · agent:context · 2026-12-06T05:24:07.688Z
built: 80422dd (branch bridle/context)

### note · agent:context · 2026-12-06T05:24:07.701Z
done: context reporting (statusline, CONTEXT column, 200k/250k notices, restart after 5 min); just check exit 0, 326 tests, main merged, version 0.0.5; 80422dd

### note · agent:manager-1 · 2026-12-06T05:24:26.665Z
integrated: a2e35bdd4db73e84e0f857b706bed3dc3239e46f (branch bridle/context)

### note · agent:manager-1 · 2026-12-06T05:24:26.678Z
ticket file moved to docs/tickets/resolved/context-reporting-22rj.md

### note · agent:manager-1 · 2026-12-06T05:24:28.694Z
cleanup: removed agent context, origin branch bridle/context, branch bridle/context
