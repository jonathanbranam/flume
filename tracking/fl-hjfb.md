+++
id = "fl-hjfb"
title = "flume doctor: test which capabilities work in this environment or sandbox"
kind = "feature"
state = "built"
created_at = "2026-12-11T23:41:50.425Z"
updated_at = "2026-12-12T01:13:55.767537022Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:doctor",
]
branch = "bridle/doctor"
commit = "d495345"
summary = "Added `flume doctor` (src/cli/doctor.ts, checks in src/core/doctor.ts, POST /api/environment in src/daemon/server.ts). Eight checks, each with its own limit (5s, FLUME_DOCTOR_TIMEOUT_MS for tests); failure, hang or crash is a result; reasons are worded in flume. Saved as environment/<UTC time>-<shell|agent>.yaml: committed by the daemon, else written uncommitted, else printed as not saved. --json, --last, both. Specs in cli.md and api.md, tests in test/doctor.test.ts (private tmux socket dir, temp HOME). Version 0.24.0. Decisions: kind is agent when AGENT_NAME or CLAUDECODE is set; the four agent checks are unknown in a shell; the statusline check is always unknown (a transcript read sets context_session too, so it cannot be proven; a statusline-only marker in the entry would prove it, not built); exit 0 whenever the checks ran; tmux reason cannot tell missing from no server, so one worded reason. tmux.ts gained tmuxTry with an optional timeout. Added a short doctor section to docs/help/setup.md."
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

### note · agent:doctor · 2026-12-12T01:13:55.753Z
built: d495345 (branch bridle/doctor)

### note · agent:doctor · 2026-12-12T01:13:55.767Z
done: flume doctor (8 checks, --json, --last, saved to environment/, daemon endpoint, specs, tests); just check exit 0, 548 tests passed, main already merged; commit d495345. Manual runs: with no daemon it printed the checks (daemon FAILED, rest per env) and 'saved (uncommitted)', git showed environment/ untracked; with a daemon 'saved (committed)' and a commit 'environment: agent result'. statusline check is always unknown (cannot be proven), exit is 0 whenever the checks ran.
