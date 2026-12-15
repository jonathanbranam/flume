---
id: fl-cptg
title: "Agent notifications: re-run the fl-upf5 checks in the Claude Code sandbox"
kind: research
created: 2026-12-15
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-upf5, fl-z6gj]
resolved: 2026-12-15T03:45:14Z
---

## The ask

fl-upf5 tried every way to notify a running agent with no sandbox, because `socat` was missing on remus. The
human has now installed it. Re-run three of its checks with Claude Code's Linux sandbox on, and record the
results in `docs/research/agent-notifications.md`: the waiter, the socket push, and an agent ending its own
session.

The human, 2026-12-15 UTC (via advisor, m-0919, verbatim): "socat just installed now". And earlier (m-0915):
"I approve the orchestrator installing socat if possible. If not share the command and I will do it."
The advisor asked the orchestrator to schedule this re-run.

## Design

Run each check in a separate, throwaway interactive Claude Code session in its own scratch folder, with the
sandbox switched on in that folder's `.claude/settings.json` only. Use the existing prototypes in
`docs/research/agent-notifications/` (`waiter.mjs`, `post.mjs`). Never change the user's or managed settings.

0. **Prove the sandbox is on first.** Record how (`/sandbox`, and a command the sandbox must refuse), with
   `claude --version`. Turn off the unsandboxed retry (`sandbox.allowUnsandboxedCommands: false`), so a
   command that quietly ran outside the sandbox is not read as a pass.
1. **Waiter.** A background wait inside the sandbox against a server outside it: does it connect, and does its
   exit wake an idle agent? Try the default settings first, then the smallest setting that makes it work
   (the write-up names `excludedCommands`). Record which one was needed.
2. **Socket push.** A process outside the sandbox posts into the sandboxed session: does it arrive and wake
   an idle agent? Then the reverse: a sandboxed command posts to another session's socket, with the default
   settings and with `allowAllUnixSockets`.
3. **Self-exit.** The sandboxed agent runs `kill -TERM "$CLAUDE_PID"`. Record whether the variable is set,
   what the process ID means inside the sandbox, whether the session exits, and the exact error if not.
   Signal only that session's own process ID; never by name (rule no-kill-by-name). If the ID does not
   resolve to that session's own process, record that and stop: try no other process ID.

Update the write-up in place: the "no sandbox" statement at the top, the summary table, sections 1, 2 and 6,
and "Not tried, and missing". Keep "in the sandbox at home" apart from "at work": work's settings may differ,
so the work checklist stays. A blocked result is a result; record the error text.

If the worker's own environment cannot start a nested session or a sandbox, report that as a failure with the
exact error (rule report-task-failures); do not substitute a hand-made bwrap test for Claude Code's sandbox.

Not in this ticket: the 95-minute wait, macOS, anything at work, building notifications, and fl-z6gj's text
(it waits for the human's word; the advisor revises it from the self-exit result).

Verify: each of the three checks has a recorded result with its settings and its output or error. Docs only:
no version bump and no release.

---

## Intent

None. Research: it records what the sandbox allows and decides nothing lasting.
