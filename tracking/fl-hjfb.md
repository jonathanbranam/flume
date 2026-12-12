+++
id = "fl-hjfb"
title = "flume doctor: test which capabilities work in this environment or sandbox"
kind = "feature"
state = "claimed"
created_at = "2026-12-11T23:41:50.425Z"
updated_at = "2026-12-12T01:09:03.926510356Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:doctor",
]
ticket = "hjfb"

[impact]
files = [
    "src/cli/doctor.ts",
    "src/core/doctor.ts",
    "src/cli/main.ts",
    "src/daemon/server.ts",
    "src/cli/help.ts",
    "design/specs/cli.md",
    "design/specs/api.md",
    "test/doctor*.test.ts",
]
+++

docs/tickets/open/doctor-hjfb.md

## Thread

### note · external:advisor · 2026-12-11T23:43:30.727Z
readied by external:advisor

### note · external:advisor · 2026-12-11T23:43:30.753Z
advisor: design updated from the human, 2026-12-11 (words in Discussion), and readied; the human can still stop it.

### note · agent:manager-4 · 2026-12-12T01:03:48.107Z
manager-4 handover, notes for the worker's brief. Build after fl-g8xa lands (shared files: src/daemon/server.ts, flume help, design/specs/cli.md). Sonnet. Reuse what exists: findTranscript and transcriptTokens in src/core/transcript.ts (fl-2b5x); claude_session in the agent's entry, and context_session, which is set by a statusline report or a transcript read, so by itself it does not prove flume statusline has run; tmuxPanes in src/core/tmux.ts; the config reader in src/daemon/record.ts. Config keys are flat (agents: managed, agents_max). Points to hold to: each check has its own short timeout; no settings changed, no daemon started, nothing typed into a pane; the daemon writes and commits the result file, and the command writes it uncommitted only when no daemon is reachable; output and file hold no names, paths or task text, so error reasons must be worded by flume rather than copied from the system; tests use a temporary HOME and a private tmux server, as test/placement.test.ts does.
