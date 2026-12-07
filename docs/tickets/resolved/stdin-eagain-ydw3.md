---
id: fl-ydw3
title: Reading piped standard input sometimes fails with EAGAIN (task new --body-file -, task write)
kind: bug
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T19:14:05Z
---

## The ask

`flume task write <id> log` with text piped on standard input failed once in about 40 scripted calls: `cannot read standard input: EAGAIN: resource temporarily unavailable, read`, followed by the usage text. Read standard input reliably everywhere flume reads it, and report a read failure as an error, not a usage error.

## Design

- Every place flume reads standard input (`readText` in src/cli/task.ts for `--body-file -` and
  `--file -`, src/cli/handover.ts, src/cli/statusline.ts) reads it with one shared helper that
  never fails on EAGAIN. Today they call `readFileSync(0)`, which Node throws EAGAIN from when
  standard input is a non-blocking pipe (a known Node behavior, common on macOS). Either retry
  the read on EAGAIN until end of input, or read the stream asynchronously; the worker picks.
- A failure to read standard input is an ordinary error (message on stderr, exit 1), without the
  command's usage text. Usage text is for wrong arguments.
- A test pipes text to `task new --body-file -` and `task write` from a non-blocking pipe, many
  times, with no failure.

## Discussion (for reference, not authoritative)

Mailed by the human, 2026-12-07 (via email, subject "Report from workspace sandbox on flume
usage"), from their RAFT project, found in 0.5.0, daemon 0.5.0 (e48b89d8151b). The report, in
short and verbatim where quoted: a Python migration script called `flume task new` / `flume task
write` in a tight loop through `subprocess.run(..., input=text, text=True)`, each call
synchronous. "Roughly 15 tasks (about 40 flume invocations) in, one `flume task write <id> log`
call failed":

```
flume task write byy4 log failed: cannot read standard input: EAGAIN: resource temporarily unavailable, read
```

"followed by the command's own usage text. The calls immediately before and after this one ...
succeeded." "switching the script to `--file <path>` (an actual temp file, no stdin piping) ...
made the rest of the run (47+ more calls) complete with zero failures." Their workaround is
written up in RAFT's `flume/workspace/guides/scripting-flume-task-io.md`.
