---
id: fl-zc33
title: "task list: a project column, --project and --all-projects, scoped to the current project by default"
kind: feature
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T23:08:26Z
---

## The ask

`flume task list` lists every project's tasks from any folder and doesn't show which project each belongs to. Add a project column and a `--project <p>` filter. Run inside a project's folder, list only that project's tasks by default, since other projects' tasks are noise and wasted context for an agent working on one project. `--all-projects` lists every project's.

## Design

### Columns

- Columns: ID, kind, **project**, state, assignee, title. The header row, alignment and
  `--no-header` come from the list-headers ticket (the rule for every list command). Project is empty for a task with no project.
- `--json` is unchanged (it already has `project`) and takes the same filters.

### Which projects are listed

- **In a project's folder** (the project's repo in the workspace, a subfolder of it, or a git
  worktree of that repo): only that project's tasks.
- **Anywhere else in the workspace** (the workspace folder, the tasks repo): every project's
  tasks, and tasks with no project, as today.
- `--project <p>`: only project p's tasks, from any folder. An unknown project exits 1, naming it.
- `--all-projects`: every project's tasks, from any folder. Given with `--project`, exit 2.
- The other filters (`--closed`, `--all`, `--kind`, `--parent`, `--assignee`) combine with these
  as today. `--all` keeps its meaning (open and resolved tasks); hence `--all-projects`.
- `flume task list --help` states the default, so an agent can see why other projects' tasks are
  missing (P5).
- Spec scenarios for each folder kind and flag, run in the documented layout fixture (fl-cdea);
  tests for each.

### Assumptions (aide, 2026-12-07)

- In a project's folder, tasks with no project are left out too. Alternative: include them.
  Chosen because the human called other tasks "wasted fluff and context". Change it if
  workspace-level tasks turn out to matter to project agents.
- The project comes from the folder only, not from `$AGENT_PROJECT`; agents start in their
  project's folder (fl-dsny). Alternative: fall back to `$AGENT_PROJECT` outside a project folder.
- Before 1.0, changing the default output is an incompatible change: MINOR bump.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim): "looking at flume at work; some questions on
`flume task` * it is tab separated? * there are no column headers? * it looks like it scopes to
the project folder automatically, yes? * I'd like to be able to see tasks from different
projects, both from within a project and from the workspace root * from the workspace root, it
seems to list tasks from any project, is that right?"

The aide answered: tab separated, no header, and no project scoping today (it lists every task
from any folder, with no project column or filter); proposed a project column and `--project`,
and asked whether to scope by folder.

The human (verbatim): "yes, add a --project filter and column; I also think the default should
be to list only the tasks from the current project, if it is invoked from within a project
folder. It is just wasted fluff and context to see open tasks from other projects for an agent
working on a specific project. But then we would need a flag to see "all" projects as well. I
see that `project` is in the JSON, so that's one avenue, but a filter would be good. agents can
use jq to filter with the JSON, so that's reasonable."
