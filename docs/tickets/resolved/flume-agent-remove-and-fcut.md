---
id: fl-fcut
title: "flume agent remove and prune: clean up finished agents' entries"
kind: feature
created: 2026-12-09
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-09T14:11:09Z
---

## The ask

A short-lived flume agent launched for one task can be removed from the agent list once it is done. Today `flume agent` has no way to remove an entry (only list, show, start, stop, restart, handover), so every one-task agent stays in `flume agent list --all-projects` forever, and the only workaround is editing the daemon's state by hand. From the human's mailed report (found in 0.17.0).

## Design

- `flume agent remove <name>`: deletes the agent's entry, and its handover note if it has one. Takes the project scope like every agent command (rule cli-current-project).
  - Refused (exit 1, says why and names `--force`) when the agent is live, or holds an open task (claimed or assigned and not closed).
  - `--force` removes it anyway; it never stops a live session (use `flume agent stop` for that).
  - An unknown name exits 1 naming it.
- `flume agent prune`: the bulk form for stale entries, removing every entry that is not live and holds no open task. `--older-than <duration>` (e.g. `7d`) narrows it to entries last seen before then. `--dry-run` lists what it would remove. It prints the names removed; `--json` per rule cli-json-output.
- Tasks the removed agent worked keep their history (author, claimed-by names stay as text).
- `--help` for both, `flume help` agent text updated, spec scenarios and tests.
- Version: MINOR (new commands).

### Assumptions

- "Holds an open task" is the safety line; an agent's stale handover note alone does not block removal.
- `prune` without `--older-than` is allowed (it already skips live agents and agents holding open tasks); the human's `--closed` is the default behaviour, not a flag.

## Discussion (for reference, not authoritative)

The human's report, by email 2026-12-09 (subject "cleaning up agents bug report"), verbatim excerpts:

"A short-lived agent launched for one task can be cleaned up once that task is done, for example: `flume agent remove aw-raft-patterns    # or: flume agent forget / prune` This removes its entry from the agent list (and, ideally, its handover note if one exists). Useful behaviour around it: Refuse, or need `--force`, if the agent is live or still holds an open task. A bulk form for stale entries, e.g. `flume agent prune --closed` (entries holding no open task) or `--older-than 7d` (by last-seen). The workflow is to launch one named agent per task and let it end with the task. Old entries should not pile up in the global `flume agent list` forever."

"There is no way to remove an entry. `flume agent` has only `list`, `show`, `start`, `stop`, `restart` and `handover`. `stop` only types `/exit` into the pane (and needs `agents: managed`). The entry stays after the task is closed and the session has exited [...] The only workaround is editing the daemon's state files by hand, which agents are told never to do. Every one-task agent therefore stays in the global list (10 entries here after two days, most of them finished) and makes it harder to see which agents matter."

Full report: the mail's attachment `flume-agent-remove.md` (found_in 0.17.0, daemon 0.17.0 (8064b5b74787)).
