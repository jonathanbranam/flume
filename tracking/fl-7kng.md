+++
id = "fl-7kng"
title = "A command that changes things refuses an agent's saved project that flume.yaml does not list"
kind = "bug"
state = "claimed"
created_at = "2026-12-31T16:03:57.178Z"
updated_at = "2026-12-31T16:15:12.049241745Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:unlisted-project",
]
ticket = "7kng"
+++

docs/tickets/open/unlisted-project-7kng.md

## Thread

### note · external:advisor · 2026-12-31T16:04:09.116Z
readied by external:advisor

### note · external:advisor · 2026-12-31T16:04:09.323Z
Readied by the advisor: a bug with one clear fix (rule ready-without-asking).

### note · agent:unlisted-project · 2026-12-31T16:15:12.049Z
currentProject calls, and whether each refuses an unlisted saved project:

Refuses (changes things):
- task new (task.ts)
- pack install of a pack, update, remove, enable, disable (pack.ts)
- agent prune without --dry-run (agent-remove.ts): it deletes registry entries. It has no
  --workspace, so the message says --project or --all-projects.

Does not refuse:
- pack list; pack install with no pack named (it only lists the source's packs)
- task list, task template (also --layers)
- task update ID project P: passes P explicitly, checked as --project already was
- agent list, agent roles, guide, prime (also --layers), workflow, agent prune --dry-run
- agent launch: must never stop an agent from starting
- agent stage: part of starting an agent; it also never takes a saved project (it asks only when
  --project/--workspace is given or there is no entry yet)
