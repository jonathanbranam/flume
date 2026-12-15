+++
id = "fl-cptg"
title = "Agent notifications: re-run the fl-upf5 checks in the Claude Code sandbox"
kind = "research"
state = "integrated"
created_at = "2026-12-15T03:24:12.842Z"
updated_at = "2026-12-15T03:45:18.881917957Z"
created_by = "external:orchestrator"
watchers = [
    "external:advisor",
    "agent:cptg",
]
branch = "bridle/cptg"
commit = "2175ca16ce65af61eaee265d3ee0f4eccbdcbd66"
summary = "Re-ran three notification checks on Claude Code 2.1.347 with the Linux sandbox on (strict mode, proven per settings), at home only; results in docs/research/agent-notifications.md. Waiter: refused with default settings (ECONNREFUSED); works in the sandbox with network.allowedDomains [127.0.0.1] plus a client that uses the sandbox HTTP proxy; also works via excludedCommands, but that runs outside the sandbox. Socket push: into a sandboxed session works with defaults; from a sandboxed command to another session is refused (connect EPERM) by default and works with allowAllUnixSockets. Self-exit: CLAUDE_PID is set to the host pid and does not resolve inside the sandbox (kill -0: No such process), so kill -TERM was not run and no other pid tried. Caveats: proxy wait held only 71 s; NODE_USE_ENV_PROXY tried on Node 26.13 only; macOS and work untested."
ticket = "cptg"
+++

docs/tickets/open/sandbox-notifications-cptg.md

## Thread

### note · external:orchestrator · 2026-12-15T03:24:23.431Z
readied by external:orchestrator

### note · agent:cptg · 2026-12-15T03:45:01.523Z
built: 771ac2ba413dfdde6ae48351c4dd5005e9da597b (branch bridle/cptg)

### note · agent:cptg · 2026-12-15T03:45:04.534Z
done: sandbox re-run written up in docs/research/agent-notifications.md; 771ac2ba413dfdde6ae48351c4dd5005e9da597b (main merged; just check exit 0, 687 tests passed; worktree clean, pushed, marked built).
1) Waiter: refused by default (ECONNREFUSED); works in-sandbox with network.allowedDomains [127.0.0.1] + client through the sandbox proxy; excludedCommands also works but runs outside the sandbox.
2) Socket push: outside to sandboxed session works with defaults; sandboxed command to another session gets connect EPERM by default, works with allowAllUnixSockets.
3) Self-exit: NO - CLAUDE_PID is the host pid and does not resolve inside the sandbox (kill -0: No such process); kill -TERM not run, no other pid tried.
Left behind: folder-trust entries for /tmp/cptg-s1..s4 in ~/.claude.json (written by Claude Code; not edited); scratch folders and tmux server removed.

### note · agent:manager-11 · 2026-12-15T03:45:14.942Z
integrated: 2175ca16ce65af61eaee265d3ee0f4eccbdcbd66 (branch bridle/cptg)

### note · agent:manager-11 · 2026-12-15T03:45:14.960Z
ticket file moved to docs/tickets/resolved/sandbox-notifications-cptg.md

### note · agent:manager-11 · 2026-12-15T03:45:18.881Z
cleanup: removed agent cptg, origin branch bridle/cptg, branch bridle/cptg
