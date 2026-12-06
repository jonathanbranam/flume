---
id: fl-g4yx
title: "Move flume to its own tasks: a flume root in the flume repo, a stable daemon install, the open tickets moved with their IDs, bridle tickets retired for this repo"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-v7pe, fl-jz9b]
---

## The ask

Move flume's own development from bridle tickets to flume tasks. Set up a flume root inside the flume repo (`flume/`), run the daemon from a stable install, move the open tickets keeping their IDs, and stop using `bridle ticket` for this repo. Because the tasks are in the repo, the bridle gateway shows them, so the human can still read everything from the phone. This is ticket 3 of the dogfooding minimum (docs/research/dogfooding.md section 5), after fl-b6z4 (landed) and fl-v7pe.

## Design

### Setup

- The flume root is `flume/` in the flume repo: tasks, workflows, roles, guides and `.flume` config, all tracked in git with the code.
- The daemon runs from a stable install: the separate clone `~/work/flume-work/local-flume`, updated with `git pull`, never from the checkout under change. That way a broken branch can't take the tasks down.
- The setup step comes first, because fl-v7pe's text goes into this flume root.

### The move

- Move only open tickets. Resolved ones stay in `docs/tickets/resolved/` as history.
- Keep the 4-character IDs. `task new` cannot choose an ID, so the move is a one-off script, checked with `flume check`.
- One system per ticket at a time; no mirroring. Drop each moved ticket's bridle row, giving its new flume task as the reason.

### Retiring bridle tickets for this repo

- After the move, flume work is filed and tracked with the flume CLI only.
- Bridle stays for the aide, the orchestrator, mail and the gateway (reading documents). The aide relays between bridle and flume agents (fl-v7pe).

### Not in this ticket

- Agent management (fl-kwv4) and context reporting (fl-22rj): they build separately.
- Moving resolved tickets, and comments or tickets in the gateway.

## Discussion (for reference, not authoritative)

Filed by the aide, 2026-12-06, from docs/research/dogfooding.md (section 1 setup notes, section 5 item 3).

The human, 2026-12-06 (via aide, verbatim), on whether flume's tasks may live inside the flume repo so the bridle gateway shows them: "Yes agree on 2 as well where flume tickets live."

Open points (a worker may assume and record):

- Bridle threads live on the bridle daemon, not in the ticket files. Should a moved task carry its thread? Suggested: one comment per task linking the bridle thread (`bridle ticket show`), not a full copy.
- Checked: the gateway renders paths outside `docs/`. The human, 2026-12-06 (via aide, verbatim), after opening `design/specs/cli.md` in it: "The CLI design spec file opens fine."

The human, 2026-12-06 (via aide, verbatim), reopening where the flume root lives: "For flumes own workflow, I'm not entirely sure. It does not live inside the flume system itself. It definitely lives in flume's own workflow definition for the flume project, but should that be in the main flume git repo itself? I don't kind necessarily but it might be messy with a lot of commits and merge issues from work trees and branches". Open again: is the flume root `flume/` in the flume repo, or a separate repo? Settled: the text is not a built-in workflow (option b is out).
