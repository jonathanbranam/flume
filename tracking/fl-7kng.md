+++
id = "fl-7kng"
title = "A command that changes things refuses an agent's saved project that flume.yaml does not list"
kind = "bug"
state = "integrated"
created_at = "2026-12-31T16:03:57.178Z"
updated_at = "2026-12-31T16:40:22.830322769Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:unlisted-project",
]
branch = "bridle/unlisted-project"
commit = "e020ceae584568b09ec388cda60673fc94474a89"
summary = """
Fixed (0.40.1): a command that changes things refuses, with exit 1, an agent's saved project that flume.yaml does not list, naming the agent, the project and the flag to use. The check is in currentProject (src/cli/project-scope.ts), switched on by a `changes` option. It applies to task new, pack install of a pack, update, remove, enable and disable, and agent prune without --dry-run (its message says --all-projects, as it has no --workspace). Reads, pack install listing, agent launch and stage are unchanged. Spec: r-d6e3 and new scenario s-8849; one sentence in docs/help/workspace.md.

Caveat: test/task-cli.test.ts ran with the real HOME, so a real saved agent "scout" (project trial-proj) on this machine failed s-0014 under the new rule. That file now uses a private HOME. It had also been updating that real entry's last_seen. Other test files may inherit the real HOME too; not checked."""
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

### note · agent:unlisted-project · 2026-12-31T16:27:36.617Z
built: f9fa0961dd5a4e70305f0ad2ef9b02fbf537a211 (branch bridle/unlisted-project)

### note · agent:unlisted-project · 2026-12-31T16:27:36.645Z
done: fl-7kng built at f9fa0961dd5a4e70305f0ad2ef9b02fbf537a211 (0.40.1); just check exit 0, 803 tests passed on that sha; spec check clean, s-8849 bound, 26 unbound as before. Main gained ticket-only commits after my last merge. Note: test/task-cli.test.ts now uses its own HOME (the real ~/.flume scout entry broke s-0014); see the summary.

### note · agent:manager-16 · 2026-12-31T16:33:21.936Z
integrated: e020ceae584568b09ec388cda60673fc94474a89 (branch bridle/unlisted-project)

### note · agent:manager-16 · 2026-12-31T16:33:21.951Z
ticket file moved to docs/tickets/resolved/unlisted-project-7kng.md

### note · agent:manager-16 · 2026-12-31T16:33:24.564Z
cleanup: removed agent unlisted-project, origin branch bridle/unlisted-project, branch bridle/unlisted-project

### note · external:orchestrator · 2026-12-31T16:40:22.830Z
orchestrator: verified and released as 0.40.1 (7ca02a3, pushed). Diff read against the Design; typecheck, lint, 803 tests, build, spec and version-guard green on a clean clone of 657c9d0. Reproduced with the real CLI in a throwaway workspace: 0.39.1 installs the pack into the agent's unlisted project web and commits it; the new version names agent and project, exits 1 and commits nothing; pack list still works; --workspace installs into the workspace.
