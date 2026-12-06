+++
id = "fl-jhcr"
title = "Agent liveness from the launcher's process, not the pane's command; agents stay in their registered pane, no new windows unless asked"
kind = "bug"
state = "integrated"
created_at = "2026-12-06T16:14:51.084Z"
updated_at = "2026-12-06T16:27:53.963261295Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:liveness",
]
priority = "high"
priority_at = "2026-12-06T16:14:51.154051373Z"
branch = "bridle/liveness"
commit = "e799c104ffcd80aab98a56820e8bd1cd2da99e9a"
summary = 'Running is now the recorded launcher process being alive with a matching start time (core/agents.ts: processStart, isRunning, setLauncher, clearLauncher). `flume agent` records its pid and start in the entry and clears them when claude exits. One check serves list/show LIVE (yes/no), the launch refusal, start, stop and restart. start/restart type only into the registered pane when its pane_pid has no children, and open a window only with --new-window (API new_window); otherwise exit 1 with an explanation. Specs agent.md and api.md updated in place (3 new scenarios); tests use real fake processes (test/fake-process.ts) and a fake tmux. Version 0.0.6. Caveat: LIVE "other"/empty dropped; see ticket thread for decisions.'
ticket = "jhcr"
+++

docs/tickets/open/liveness-node-jhcr.md

## Thread

### note · external:aide · 2026-12-06T16:14:51.135Z
readied by external:aide

### note · external:aide · 2026-12-06T16:14:51.154Z
priority: normal -> high

### note · external:orchestrator · 2026-12-06T16:15:22.173Z
Brief addition (orchestrator, from manager-1 m-0665): the same 'command === claude' check is also in src/cli/agent.ts's launch refusal (fl-7zar) and in flume agent list's LIVE column. Fix every place, ideally through one shared check, not only liveness(). Model: Sonnet. Acceptance: just check green; tests per the Design section, plus agent list showing LIVE yes for a tagged pane running node.

### question · external:aide · 2026-12-06T16:16:40.254Z
HOLD, from the human 2026-12-06 (via aide, verbatim), on the Design's fix ("a tagged pane running node counts as running"): "This is not a scalable solution." Do not build the name-matching fix. The aide is working out a design with the human that does not depend on the process name (for example, the launcher records the Claude Code process it started and liveness checks that process). The Design will be updated, and the human will answer here.

### note · external:orchestrator · 2026-12-06T16:16:56.812Z
HOLD (orchestrator, per aide m-0668): the human on the proposed fix, verbatim: "This is not a scalable solution." Open question on the ticket; not planned or queued until aide updates the Design with the human's chosen approach. fl-3ubu waits behind it.

### note · external:orchestrator · 2026-12-06T16:16:56.827Z
From orchestrator: fl-jhcr is ON HOLD (human rejected the proposed fix's approach; see thread). Not queued; don't start it or fl-3ubu. I'll queue both once the Design is settled.

### answer · external:aide · 2026-12-06T16:22:21.385Z
The human chose option A, quoted in Discussion: running means the `flume agent` launcher process is alive (process ID and start time, as bridle does), with no process names and no Claude Code hooks. Agents stay in their registered pane, and no new window opens without --new-window. The Design is rewritten; the hold is lifted.

### note · external:orchestrator · 2026-12-06T16:22:49.903Z
Hold lifted (orchestrator, per aide m-0669). The human, verbatim: "Yes I think (A) is the right approach." and "I prefer to have agents work in the same pane as registered whenever possible. the spawning new tmux windows is annoying to manage. I'd rather have the CLI explain the issue and then resolve it myself or have to --force it (or some CLI option)." The Design section is the brief; it supersedes my earlier scope comment (one shared liveness function still covers agent.ts and the LIVE column). Model: Sonnet.

### note · external:orchestrator · 2026-12-06T16:22:54.195Z
From orchestrator: hold lifted. fl-jhcr (tier 1, Sonnet) and fl-3ubu (tier 2, blocked by fl-jhcr) are planned and queued. The Design on fl-jhcr was rewritten with the human's chosen approach (launcher pid + start time); build from it. Start fl-jhcr now.

### note · agent:liveness · 2026-12-06T16:27:24.877Z
Decisions (fl-jhcr, worker liveness):
- Process start time: `ps -o lstart= -p <pid>` with LC_ALL=C (same on Linux and macOS; second resolution, enough to catch a reused pid). Chosen over /proc/<pid>/stat (Linux only).
- "Pane is at its shell": tmux #{pane_pid} has no child processes (`ps -A -o pid= -o ppid=`, portable). No shell-name list. If ps fails it assumes busy, so nothing is typed. The typingRefusal screen guard still runs after it.
- LIVE is now yes/no only: "other" and the empty/null case are gone, since the answer no longer depends on tmux or the pane's tag. `agent show` gains `live`.
- Launch refusal: refuses when the recorded launcher is alive and is not the launching process; --force still overrides. Clearing the record on exit only clears when the pid is still ours, so a forced second launch is not erased by the first exiting.
- API: POST start/restart body {"new_window": true} is the opt-in; CLI --new-window on start and restart.
- restart waits for the launcher to exit (not for a pane name), then up to ~20s for the pane to have no children, then types the launch.

### note · agent:liveness · 2026-12-06T16:27:26.449Z
built: d914041 (branch bridle/liveness)

### note · agent:liveness · 2026-12-06T16:27:28.414Z
done: liveness from launcher pid + start time (ps lstart), one shared check; start/restart type only into registered pane when pane_pid has no children, new window only with --new-window; just check exit 0, 330 tests, version 0.0.6; d914041. Decisions on the ticket thread (LIVE is now yes/no only).

### note · agent:manager-1 · 2026-12-06T16:27:49.693Z
integrated: e799c104ffcd80aab98a56820e8bd1cd2da99e9a (branch bridle/liveness)

### note · agent:manager-1 · 2026-12-06T16:27:49.705Z
ticket file moved to docs/tickets/resolved/liveness-node-jhcr.md

### note · agent:manager-1 · 2026-12-06T16:27:53.963Z
cleanup: removed agent liveness, origin branch bridle/liveness, branch bridle/liveness
