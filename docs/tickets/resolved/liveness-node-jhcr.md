---
id: fl-jhcr
title: Agent liveness misses Claude Code running as node, so restart starts a second copy of a running agent
kind: bug
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-kwv4]
resolved: 2026-12-06T16:27:49Z
---

## The ask

flume decides an agent is running from the command its tmux pane shows (`claude`). On this machine Claude Code shows as `node`, so a running agent looks stopped, and `flume agent restart` started a second copy of it in a new window. In the human's trial (2026-12-06), two scouts then worked on the same task in the same worktree. Judge whether an agent is running from the process flume launched, never from a process name. Keep each agent in its registered pane, and never open a new window without being asked.

## Design

### Running means the launcher is alive

- `flume agent` stays the parent of Claude Code for the whole session (`spawnSync`, `src/cli/agent.ts`). At launch it records its own process ID and start time in the agent's entry (`~/.flume/agents`), plus the pane from `TMUX_PANE` when there is one. It clears them when Claude Code exits.
- An agent is **running** when the recorded process is alive and its start time matches. The start time guards against a reused process ID. Nothing else counts: no process names, no `pane_current_command`, no Claude Code hooks.
- One shared function gives the answer everywhere: the LIVE column of `flume agent list` and `show`, the launch refusal (fl-7zar), `start`, `stop` and `restart`.
- This is how bridle does it: `~/.bridle/orchestrator.pid` holds `<pid> @<launch epoch> <launch epoch>` for the `bridle session` launcher, which is the parent of `claude`.

### Typing only into the agent's own pane

- flume types into a pane only when the agent is running and the pane is the one its launcher recorded. Never into a pane chosen by tag or command alone.
- An agent launched outside tmux has no pane. `stop` and `restart` say so and exit 1 with what the human does by hand.

### Same pane, no new windows unless asked

- `flume agent start` (and `restart`'s relaunch) type the launch command into the agent's registered pane when it is at its shell.
- **They never open a new window on their own.** If the registered pane is gone, or busy with something else, the command explains what it found and what the human can do, then exits 1. `--new-window` is the explicit opt-in to open one.
- **The agent is already running:** `start` refuses and says where. `restart` goes through the stop path in that same pane.
- Launching by hand while the agent is running is still refused, and `--force` still overrides, as today.

### No Claude Code hooks

The human's enterprise sandbox allows none (P4). Hooks are a last resort for the personal workspace only, and not needed here.

### Tests

- Fake processes and a fake tmux:
  - a live launcher means running, whatever the pane shows (`node`, `claude`);
  - a dead launcher, or a reused process ID with a different start time, means not running;
  - a pane running `vim` after the agent exited means not running, and nothing is typed.
- Restart of a running agent types `/exit` into its recorded pane and opens no window. Start with the pane gone exits 1 unless `--new-window` is given.
- Spec scenarios updated to match.

## Discussion (for reference, not authoritative)

Found by the aide in the human's trial workspace (`~/work/flume-trial-work`), 2026-12-06 ~11:14 AM ET:

- The human ran `flume agent restart --name scout` while scout was busy. Output: "flume: no unread handover note for scout; it restarts without one ... scout: restart in pane %28".
- `tmux list-panes` showed scout's original pane `%24` (tagged `scout`, command `node`) still running, and a new window `scout` (pane `%28`, tagged `scout`, command `node`) opened by the restart.
- `flume agent list` showed `scout %28 ... LIVE no` while `%28` was running Claude Code.
- The two scouts found each other over Claude Code messaging, both working on task 7z6k in the same worktree, and one backed off.
- Cause: `liveness()` compares `pane_current_command` with `"claude"` only. The restart path for an agent that isn't running (fl-kwv4: "Restart of a non-running agent just starts it") then opened a new window.

Good news from the same trial: the status line works. CONTEXT showed 67k, so the field names fl-22rj assumed are right.

The human, 2026-12-06 (via aide, verbatim), on the first design ("a tagged pane running node counts as running"): "This is not a scalable solution." And, asked whether it fails when the pane runs anything besides claude: "this will fail right if the pane is running literally ANYTHING besides claude?" Yes, both ways: a name match misses Claude Code shown as `node`, and "anything but a shell" would type `/exit` into vim or a dev server.

The human, 2026-12-06 (via aide, verbatim), choosing option A (the launcher records its own process; options B, Claude Code hooks, and C, a status line heartbeat, were rejected): "Yes I think (A) is the right approach. 1. This seems to work well in bridle, which tracks PIDs AFAIK. Please investigate and if confirmed, yes that approach seems to work 2. I cannot use any claude hooks in my work/enterprise sandbox, so ideally we would avoid them. However, agent management in my personal workspace _could_ use claude hooks; i'd still rather avoid them where possible, but this is a fallback. 3. I prefer to have agents work in the same pane as registered whenever possible. the spawning new tmux windows is annoying to manage. I'd rather have the CLI explain the issue and then resolve it myself or have to --force it (or some CLI option)."

Checked by the aide: bridle's `~/.bridle/orchestrator.pid` is `781477 @1796537291 1796537291`. Process 781477 is `bridle session orchestrator --project remus-home`, the parent of `claude` (pid 781497). 1796537291 is its launch time (2026-12-06 06:08:11 UTC, matching `ps`). Confirmed: bridle tracks the launcher's process ID and start time.

The opt-in for a new window is named `--new-window` (assumed), not `--force`, because `--force` already means "launch even though running elsewhere".
