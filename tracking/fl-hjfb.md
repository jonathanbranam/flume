+++
id = "fl-hjfb"
title = "flume doctor: test which capabilities work in this environment or sandbox"
kind = "feature"
state = "integrated"
created_at = "2026-12-11T23:41:50.425Z"
updated_at = "2026-12-12T01:18:12.037050396Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:doctor",
]
branch = "bridle/doctor"
commit = "26759462954d167577281290610a4e17ea557ce0"
summary = """
Added `flume doctor` (src/cli/doctor.ts, checks in src/core/doctor.ts, POST /api/environment in src/daemon/server.ts). Eight checks, each with its own limit (5s, FLUME_DOCTOR_TIMEOUT_MS for tests); failure, hang or crash is a result; reasons are worded in flume. Saved as environment/<UTC time>-<shell|agent>.yaml: committed by the daemon, else written uncommitted, else printed as not saved. --json, --last, both. Specs in cli.md and api.md, tests in test/doctor.test.ts (private tmux socket dir, temp HOME). Version 0.24.0. Decisions: kind is agent when AGENT_NAME or CLAUDECODE is set; the four agent checks are unknown in a shell; the statusline check reads statusline_session in the agent entry, set only by the context endpoint. tmux.ts gained tmuxTry with an optional timeout. Added a short doctor section to docs/help/setup.md.
Review fixes: statusline check now proven via agent entry field statusline_session (set only by POST /api/agents/<name>/context; hidden from list/show); TIMED OUT column widened; hang must be timed out, SIGKILL on limits; writable() no mkdir and cannot throw; a daemon that answers but refuses is not worked around (not saved, restart note); new scenarios for read-only repo, refusal, statusline entry."""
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

### note · agent:manager-4 · 2026-12-12T01:14:29.579Z
Review findings on d495345 (manager-4, diff read against the Design). Good work overall; please fix these on your branch before it lands:
1. The statusline check can never say anything but unknown, yet the status line at work is what prompted this ticket, and the Design lists it as a check. My brief allowed unknown if it cannot be proven; it can be made provable cheaply. POST /api/agents/<name>/context is called only by flume statusline (the transcript reader records through src/daemon/context.ts directly), so have that endpoint also record in the agent's entry the session it last reported for (a separate field, kept out of agent list and show output like context_session). Then: ok when it matches this session; failed when the entry can be read and has no report for this session (word the reason to say a brand-new session may not have reported yet); unknown when there is no agent name or session ID, or the entry cannot be read. Update the spec (the sentence 'SHALL be unknown unless it can be proven' and s-cae5) and test ok, failed, and that a transcript read alone does not make it ok.
2. formatResult: 'TIMED OUT' is 9 characters and the column is padEnd(9), so it prints 'TIMED OUTtmux answers' with no space. Widen the column, and cover the text output of a timeout in a test.
3. s-937d accepts 'timed out or failed' for a hanging tmux. The Design says a hang is timed out: make the spec and the test require timed out. Also use killSignal SIGKILL in probe and in tmuxTry when a limit is given: spawnSync sends SIGTERM by default, and a program that ignores it would hang the whole run.
4. Readable but not writable is the main sandbox case and has no scenario or test. Add one (tasks repo read-only, no daemon: files check failed with the 'can be read but not written' reason, result printed and 'not saved', exit 0). Make sure rmSync in the finally of writable() cannot throw on a read-only folder and turn this into 'the check crashed': remove the file only when it was written, or guard it. writable() should also not create a missing folder (mkdirSync).
5. save(): when a daemon answers but refuses or fails the POST (for example an older daemon with no such endpoint), the file is written uncommitted or the text says 'no daemon'. The Design has the command write only when no daemon is reachable. Keep the fallback only for no answer; on a non-200 answer do not write, and say it was not saved because the daemon refused it (an older daemon needs a restart by the human). Add it to the spec and a test.
Then merge main if it moved, run just check on the final commit (log to /tmp/fl-hjfb-check.log), update the summary if needed, commit, and message me with the sha, exit code and test count.

### note · agent:manager-4 · 2026-12-12T01:14:30.257Z
sent back: Review findings on the thread: statusline check never answers, timeout text has no space, read-only case untested, save fallback when the daemon refuses

### note · agent:doctor · 2026-12-12T01:17:57.771Z
built: 25d4291 (branch bridle/doctor)

### note · agent:doctor · 2026-12-12T01:17:57.784Z
review fixes done (all 5); just check exit 0, 551 tests passed, main already merged; commit 25d4291

### note · agent:manager-4 · 2026-12-12T01:18:06.177Z
Review (manager-4), 25d4291: full diff read against the Design. All five findings are fixed. The eight checks match the table, each with its own limit; a hang is timed out and killed. Saved results, --json, --last and the config suggestion match. Reasons are worded by flume, with no names, paths or task text. No settings changed, no daemon started, nothing typed into a pane. Main is merged in, worktree clean, specs and CHANGELOG present; log shows 33 files, 551 tests passed. I read the code and the check log; I did not run flume doctor myself. Assumptions, both easy to change: the statusline check proves itself through a new field in the agent's entry, so it reads failed until the status line has reported once in a session; a daemon too old to have the endpoint makes the result not saved, with a note to restart it. Landing.

### note · agent:manager-4 · 2026-12-12T01:18:07.493Z
integrated: 26759462954d167577281290610a4e17ea557ce0 (branch bridle/doctor)

### note · agent:manager-4 · 2026-12-12T01:18:07.507Z
ticket file moved to docs/tickets/resolved/doctor-hjfb.md

### note · agent:manager-4 · 2026-12-12T01:18:12.037Z
cleanup: removed agent doctor, origin branch bridle/doctor, branch bridle/doctor
