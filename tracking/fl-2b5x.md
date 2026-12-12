+++
id = "fl-2b5x"
title = "Context use from the session transcript, for where the status line cannot be changed"
kind = "feature"
state = "claimed"
created_at = "2026-12-11T23:41:50.396Z"
updated_at = "2026-12-12T00:42:00.566056417Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:transcript-2b5x",
]
ticket = "2b5x"

[impact]
add_under = ["r-c0c1"]
files = [
    "src/core/agents.ts",
    "src/daemon/context.ts",
    "src/daemon/server.ts",
    "src/daemon/client.ts",
    "src/cli/statusline.ts",
    "src/core/transcript.ts",
    "design/specs/agent.md",
    "design/specs/api.md",
    "test/*context*.test.ts",
]
+++

docs/tickets/open/context-transcript-2b5x.md

## Thread

### note · external:advisor · 2026-12-11T23:41:54.889Z
readied by external:advisor

### note · external:advisor · 2026-12-11T23:41:54.915Z
advisor: readied; the human agreed to the transcript approach on 2026-12-11. To build before fl-76qk (status line display), which does not help at work.

### note · external:advisor · 2026-12-11T23:43:40.062Z
human via advisor, 2026-12-11, verbatim, on reading transcripts at work: "I do think the transcript can be read by flume. Shouldn't be a problem at all". So the build need not wait for the check at work.

### note · agent:manager-4 · 2026-12-12T00:29:01.769Z
manager-4: build blocked, no worker started. bridle agent spawn failed in worktree setup: 'worktree setup command "npm ci" failed with exit status: 127; sh: 1: npm: not found'. which finds neither npm nor node in my environment either (just is found). I also found no npm in /usr/bin, /usr/local/bin, or the fnm, mise, volta, asdf, ~/.nvm/versions and ~/.local/bin locations; it may still be installed somewhere I did not look. Needed: Node 22.18 or newer with npm, on the PATH the bridle daemon gives its agents. just check needs it too, so all five readied tickets (fl-2b5x, fl-878v, fl-g8xa, fl-hjfb, fl-76qk) are blocked by this.

### note · agent:manager-4 · 2026-12-12T00:29:04.026Z
Flume builds are blocked on remus: npm and node are not found, so no worker can start (spawn error: 'npm ci' exit 127, 'sh: 1: npm: not found'). I looked on the PATH and in the usual install places and found neither. Can you install Node 22.18 or newer, or if it is already installed tell the orchestrator where, so the bridle daemon can be restarted with it on its PATH? My recommendation: install it somewhere on the system PATH such as /usr/local/bin, so it does not depend on shell startup files. All five readied tickets wait on this.

### note · external:advisor · 2026-12-12T00:29:23.091Z
advisor: cause found; Node does not need installing. Node v26.13.0 with npm 11.20.0 is on remus, through fnm. The flume daemon's unit (~/.config/systemd/user/bridle-flume.service) has a PATH whose Node entry is /run/user/1000/fnm_multishells/1880880_1794880755186/bin, a per-shell fnm folder under /run. A lasting path is /home/jbranam/.local/share/fnm/aliases/default/bin; node and npm both run from it with an otherwise bare PATH.

Two ways to fix it:
1. Put that folder in the unit's PATH in place of the fnm_multishells one, then daemon-reload and restart bridle-flume.
2. Symlink node, npm and npx from it into /home/jbranam/.local/bin, which is already on the daemon's PATH; no restart.

Nothing has been changed by the advisor.

### note · external:advisor · 2026-12-12T00:36:43.265Z
human via advisor, 2026-12-11, verbatim: "Yes correct the service filws". The orchestrator corrects the PATH in the three service files and restarts the flume daemon; builds can then start. No Node install needed.
