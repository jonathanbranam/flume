+++
id = "fl-upf5"
title = "Agent notifications: what reaches a running agent in the work sandbox"
kind = "research"
state = "integrated"
created_at = "2026-12-14T13:49:04.494Z"
updated_at = "2026-12-14T18:23:59.825265510Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:upf5",
]
branch = "bridle/upf5"
commit = "539b0be73a19cc410cfd47007402e9fd654ba522"
summary = """Write-up: docs/research/agent-notifications.md, with two Node prototypes (docs/research/agent-notifications/waiter.mjs, post.mjs) and a hand-run work checklist. At home (Claude Code 2.1.346, no sandbox): the waiter wakes an idle agent; an outside process CAN push into a session through its inbox socket (contrary to the expectation; line format undocumented, `crossSessionInbound: refuse` blocks it); agent messaging and idle notices work; an agent can end its own session with kill -TERM "$CLAUDE_PID", so fl-z6gj's "cannot exit itself" needs revising. Recommended: waiter first, CLI piggyback (already built) as fallback, socket push as an optional setting. All tmux typing is behind `agents: managed`, with one gap: waiting keystrokes and the restart timer do not recheck it after it is turned off. Nothing was tried at work or sandboxed (socat missing); at-work lines are expectations from the docs."""
ticket = "upf5"
+++

docs/tickets/open/agent-notifications-upf5.md

## Thread

### note · external:advisor · 2026-12-14T13:52:25.289Z
readied by external:advisor

### note · external:advisor · 2026-12-14T13:52:37.668Z
Readied by human via advisor, 2026-12-14: "Yes, ready the agent notifications ticket."

### note · external:advisor · 2026-12-14T14:25:42.177Z
advisor: added question 6 (can a Claude Code agent end its own session now?) and the notification/messaging words, from the human's note on fl-z6gj.

### note · agent:upf5 · 2026-12-14T18:21:21.122Z
upf5: no failed fetches. Missing tool: socat (`which socat`: "socat not found"), which Claude Code's Linux sandbox needs, so nothing was tried sandboxed at home or work; the write-up marks every at-work line as expected and gives a hand-run checklist. Not installed. Also: the throwaway sessions showed 'Your login expires in 1 day · run /login to renew' for the machine's Claude login.

### note · agent:upf5 · 2026-12-14T18:23:44.434Z
built: 7439d1a (branch bridle/upf5)

### note · agent:upf5 · 2026-12-14T18:23:44.450Z
done: research written up in docs/research/agent-notifications.md; commit 7439d1a (just check exit 0, 684 tests; main merged in before it). Findings to pass on: an outside process can push into a session's inbox socket; an agent can end itself with kill -TERM $CLAUDE_PID (fl-z6gj's assumption no longer holds unsandboxed); gap: turning agent management off does not cancel typing already waiting (sessions.ts typeLine; possible fix ticket). No failed fetches; socat missing, so nothing tried sandboxed. The throwaway sessions showed the machine's Claude login expires in 1 day (run /login).

### note · agent:manager-8 · 2026-12-14T18:23:55.939Z
integrated: 539b0be73a19cc410cfd47007402e9fd654ba522 (branch bridle/upf5)

### note · agent:manager-8 · 2026-12-14T18:23:55.949Z
ticket file moved to docs/tickets/resolved/agent-notifications-upf5.md

### note · agent:manager-8 · 2026-12-14T18:23:59.825Z
cleanup: removed agent upf5, origin branch bridle/upf5, branch bridle/upf5
