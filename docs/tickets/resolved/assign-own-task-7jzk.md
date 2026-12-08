---
id: fl-7jzk
title: An agent cannot hand its own task back without --force
kind: bug
created: 2026-12-08
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-fm4p]
resolved: 2026-12-08T14:54:35Z
---

## The ask

An agent that holds a task cannot hand it back: `flume task assign ID human`, run by the holding agent (as the workflow tells it to), is refused with "task ... is held by <agent>; use --force to take it over". `assignTask` (src/core/update.ts:111) refuses any agent's reassignment when the task has a holder and there is no `--force`, without checking whether the holder is the agent itself. The spec (r-a0d8) refuses only a task "held by someone else". Found by the fl-fm4p help audit; confirmed by reading the code (only the human-run case, s-8367, is tested).

## Design

- An agent may reassign a task it holds itself (to the human or to another agent) without `--force`; `--force` stays required only when the holder is someone else.
- A scenario under r-a0d8 for an agent handing its own task to the human, and its test.
