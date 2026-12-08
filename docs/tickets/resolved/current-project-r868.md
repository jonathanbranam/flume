---
id: fl-r868
title: Every command knows the current project from the folder; --project everywhere, --all-projects where it fits
kind: feature
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-zc33, fl-gk9s, fl-87ym]
resolved: 2026-12-08T15:09:44Z
---

## The ask

Run in a registered project's folder, every flume command that has a project scope uses that project (its overlays, guides, templates, tasks) without --project. --project <p> scopes any such command to p from anywhere in the workspace, and --all-projects is offered where a command can show every project. Today nothing detects the current project: `flume guide` in a project folder shows only workspace guides unless given --project.

## Design

### The current project

- One shared function gives the current project: the registered project whose folder contains the
  current folder (the project's repo in the workspace, a subfolder, or a git worktree of that
  repo); none elsewhere in the workspace.
- Every command with a project scope uses it when `--project` is not given: at least `prime`
  (and `--layers`, `--first-prompt`), `guide` (list and show, `--layers`), `task new`, `task list`,
  `task template`, `pack` (list, install, update, remove, enable, disable), `agent` launch, and
  any other the worker finds. The worker lists them all in the spec.
- `--project <p>` on every one of those commands, from any folder in the workspace; an unknown
  project exits 1 naming it.
- `--all-projects` where a command can show every project's records (`task list`, `guide list`,
  `pack list`, `agent list` if agents carry a project); given with `--project`, exit 2.
- Commands that change workspace-level things (e.g. `pack install` into the workspace layer) need
  a way to say "the workspace" from inside a project folder: `--workspace`. The worker confirms
  which commands need it.
- `--help` of each command states the default (P5).
- fl-zc33 (landed) already has the folder rule for `task list`; this ticket makes its function
  the shared one for every command.

### Which project wins (aide, 2026-12-08)

Today an agent's project comes from its registry entry (src/cli/agent.ts:360: the agent's name
from `--name`, else the tmux pane's name, else `$AGENT_NAME`, then `~/.flume/agents`), and the
folder is never looked at; so the human in a plain shell gets no project, and a human in a tmux
window that happens to carry an agent's name gets that agent's project. One order for every
command:

1. `--project` (or `--all-projects` / `--workspace`);
2. the current folder's project (fl-zc33's `projectOfFolder`, src/cli/project-scope.ts, made the
   shared function);
3. the agent's registered project, when the command runs as a flume agent (`$AGENT_NAME` set by
   the launcher) outside any project folder;
4. none: the workspace.

The tmux pane's name no longer chooses a project (it may still name the agent for prime).
Assumption: folder before the agent's entry, since agents start in their project's folder
(fl-dsny) and the two agree there; the folder is what a human sees. Alternative: the agent's
entry first. Change it if agents regularly work outside their project's folder.

### Rule and intent

- Add to rule cli-json-output, or a new project rule `cli-current-project`: "A command with a
  project scope uses the current folder's project by default, takes --project from anywhere, and
  --all-projects where it can show every project."
- Add an item to docs/intent/cli.md (fl-gk9s creates the file) with provenance in
  docs/provenance/cli.md. Wording confirmed by the human 2026-12-08 ("yes, I approve that"; P8):

> **Flume knows the project you are in.** Run inside a project's folder, every command works on
> that project: its overlays, guides, templates and tasks. `--project` names another project from
> anywhere in the workspace, and `--all-projects` shows every project where that makes sense.
>
> Why: the human and agents work inside a project's folder, and other projects' text is noise
> there; one rule for every command means nothing has to be remembered per command.

- Spec scenarios run in the documented layout fixture (fl-cdea), from a project folder, the
  workspace folder and the tasks repo, for each command. MINOR bump.

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "also - bug report - I ran `flume guide` from
within a project folder from my CLI and it seems like it only shows workspace guides. How can I
list the project guides? This behavior seems to be endemic in flume and totally not expected.
Whenver I'm inside a regustered fkyne project folder from the CLI and I run any flume command,
flume should recognize that I'm inside of that project and apply those project overlays. Didn't
we just fix this for flume tasks? This should apply to ALL flume commands. Also, the fix for tasks
should apply to everything in flume. I should be able to specify the --project to scope the
command to that project specifically from anywhere. If --all-projects makes sense for a command,
then it should also be supported"
