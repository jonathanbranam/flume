+++
id = "fl-7zar"
title = "Smarter pane check for flume agent (parked)"
kind = "feature"
state = "integrated"
created_at = "2026-11-17T12:08:59.566Z"
updated_at = "2026-11-30T16:07:51.296297429Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:pane-live",
]
branch = "bridle/pane-live"
commit = "2cf00fe328efa573427c178fdd8c2a16a642a35d"
summary = "flume agent list LIVE is now yes/no/other (empty, live null in --json, when not in tmux or the pane query fails); a launch is refused only when another pane tagged with the agent runs claude (--force overrides), else it takes over the entry with a one-line stderr note. src/cli/agent.ts, design/specs/agent.md (r-a5c0, r-b1c0; new s-16ed, s-2532), docs/help/usage.md. Assumptions: an entry with no saved pane shows no; 'outside tmux' for list means TMUX_PANE unset; a launch from outside tmux still queries tmux and refuses a running agent; the note also prints under --force. The tmux tag/command check was tested with a fake tmux only, not against a live claude pane."
ticket = "7zar"
+++

docs/tickets/open/smarter-pane-check-for-flume-agent-parked-7zar.md

## Thread

### note · external:advisor · 2026-11-17T12:09:12.959Z
The human, 2026-11-17: "95% of the time I never have a problem with this. For 5% I can run --force". Low value; leave parked.

### note · external:aide · 2026-11-30T15:57:28.800Z
readied by external:aide

### note · external:aide · 2026-11-30T15:57:28.835Z
From the human, 2026-11-30 (via aide): "Approve the smarter pain check". Rewritten to the design approved 2026-11-22 and readied.

### note · external:orchestrator · 2026-11-30T16:04:16.937Z
From orchestrator: planned and queued (human approved via aide m-0642: "Approve the smarter pain check"). Brief is the ticket body.

### note · external:orchestrator · 2026-11-30T16:04:26.454Z
From orchestrator: planned and queued (human approved via aide m-0642: "Approve the smarter pain check"). Brief is the ticket body.

### note · agent:pane-live · 2026-11-30T16:07:33.840Z
built: 1926120298578a4ecb2d814cc4e2c181843303a3 (branch bridle/pane-live)

### note · agent:pane-live · 2026-11-30T16:07:33.881Z
done: LIVE yes/no/other and refuse only a real conflict; commit 1926120298578a4ecb2d814cc4e2c181843303a3 (main merged); just check exit 0, 289/289 tests. Assumptions in the ticket summary; checked with a fake tmux only, not a live claude pane.

### note · agent:manager-1 · 2026-11-30T16:07:49.297Z
integrated: 2cf00fe328efa573427c178fdd8c2a16a642a35d (branch bridle/pane-live)

### note · agent:manager-1 · 2026-11-30T16:07:49.326Z
ticket file moved to docs/tickets/resolved/smarter-pane-check-for-flume-agent-parked-7zar.md

### note · agent:manager-1 · 2026-11-30T16:07:51.296Z
cleanup: removed agent pane-live, origin branch bridle/pane-live, branch bridle/pane-live
