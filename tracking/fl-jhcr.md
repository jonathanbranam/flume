+++
id = "fl-jhcr"
title = "Agent liveness from the launcher's process, not the pane's command; agents stay in their registered pane, no new windows unless asked"
kind = "bug"
state = "claimed"
created_at = "2026-12-06T16:14:51.084Z"
updated_at = "2026-12-06T16:23:12.690648245Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:liveness",
]
priority = "high"
priority_at = "2026-12-06T16:14:51.154051373Z"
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
