---
id: fl-2b5x
title: Context use from the session transcript, for where the status line cannot be changed
kind: feature
created: 2026-12-11
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-22rj, fl-hjfb]
resolved: 2026-12-12T00:45:23Z
---

## The ask

Know an agent's context use even where the status line cannot be changed. At the human's work, `flume statusline` cannot be installed, and it is the only way flume learns an agent's context, so agents there get no handover notice and no restart.

## Design

- When an agent runs any flume command, flume saves its Claude Code session ID (`CLAUDE_CODE_SESSION_ID` in the command's environment) in the agent's entry.
- The daemon finds that session's transcript (`<session-id>.jsonl` in a folder of `~/.claude/projects/`, or of `$CLAUDE_CONFIG_DIR/projects/` when that is set) and reads the context in use from it, the way `flume statusline` already does as a fallback: the last assistant message with usage, subagent messages left out.
- It looks on a timer, only at agents that are running, and reads only the end of the file.
- The thresholds, notices and restart are unchanged; they act on the figure whichever way it came.
- Where `flume statusline` reports for the same session, the newer figure wins.
- No session ID, no transcript or an unreadable one: the context stays unknown, as now, and nothing fails.
- The transcript is Claude Code's own file, not a documented interface: an unknown format means unknown context, never an error.

### To check at work

- `~/.claude/projects/` holds `.jsonl` transcripts.
- `CLAUDE_CODE_SESSION_ID` is set in an agent's commands.

## Discussion (for reference, not authoritative)

The human, 2026-12-11 (to the advisor, verbatim): "At work it seems I cannot override the status line." The advisor proposed the transcript as the source and asked whether to file it. The human, the same day, verbatim: "Yes we need to have some ability to run tests to determine capabilities in a given enterprise or sandbox environment" (the second half is its own ticket).

Checked by the advisor on remus, 2026-12-11: the session ID is in the environment of an agent's command, and the transcript of that name exists.
