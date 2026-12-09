# The workspace

A flume workspace is the folder that holds your projects and their tasks. Flume finds it from any
folder below it: the one with `.flume/` in it. `flume init` makes it (`flume help setup`).

Agents are expected to be launched from the workspace folder. That is best practice, not a
requirement: launched there, Claude can see the whole workspace. Where you launch is up to you.

## Layout

The usual layout is a folder of repos. The todo app, as the examples use it:

```
todo-work/              the workspace folder: not a git repo; holds .flume/ (git-ignored)
  todo-flume/           the tasks repo: flume.yaml at its top; flume commits changes here
    flume/              the flume root: flume's files and the task folders
  todo-api/             a project repo
  todo-client/          a project repo
```

- The tasks repo (`todo-flume`) holds `flume.yaml`. It names the flume root (`dir: flume`, the
  default; `dir: .` makes the repo's top the flume root) and lists the projects: name, git url and
  an optional branch.
- Each project is a git repo at `<workspace>/<name>`: `todo-work/todo-api/`, `todo-work/todo-client/`.
  `flume project add <git-url>` adds one to `flume.yaml` and clones it; `flume project clone`
  clones the ones listed.

One repo is the other layout. The project's repo also holds its tasks, so the repo is the workspace:

```
todo-api/               a project's repo and the workspace folder: holds .flume/ (git-ignored)
  flume.yaml            dir: flume
  flume/                the flume root: flume's files and the task folders
```

Run `flume init` inside `todo-api`. There is no separate tasks repo, and no project list.

## What is in the flume root

In `todo-work/todo-flume/flume/` (or `todo-api/flume/`):

- `tasks/<slug>-<id>/`: open tasks. `archive/tasks/`: resolved ones.
- `workspace/`: the workspace's own text (`workspace.md`, `workflow.md`, `orientation.md`,
  `first-prompt.md`), with `roles/`, `guides/`, `templates/`, `workflows/` and `packs/` folders
  beside them.
- `projects/<project>/`: the same kinds of files for one project.
- `agents/<agent>/handover.md`: an agent's handover note.
- `roadmap.md`: the roadmap, edited by hand.

Who writes what:

- **The CLI writes and commits**: `tasks/` and `archive/tasks/`, handover notes, `flume.yaml` when a
  project is added, the packs listed in `packs/packs.yaml`, and a workflow copied by
  `flume workflow install`.
- **You write and commit**: the text in `workspace/` and `projects/`, roles, guides, templates and
  `roadmap.md`. Flume does not commit them for you. Run `flume check` after changing them.

## Finding your project

- A project is one git repo. Its folder is `<workspace>/<name>`.
- A command's project is the one whose repo, folder or git worktree you are in. Elsewhere in the
  workspace a flume agent works on its registered project: `flume agent` sets `$AGENT_PROJECT`.
- `--project <p>` names another project from any folder. `--workspace` means the workspace itself,
  from inside a project.
- `flume help tasks` says what the project does to `task new` and `task list`.

## Getting a workspace back

- `flume clone <git-url> [workspace]` clones the tasks repo, runs `init`, and clones each project
  its `flume.yaml` lists. Use it on a new machine.
- `flume project clone [names...]` clones the listed projects that are not here yet.

## Words used in these guides

- **Workspace folder**: the folder with `.flume/` (`todo-work/`, or `todo-api/` for one repo).
- **Tasks repo**: the git repo with `flume.yaml` (`todo-flume/`, or `todo-api/`).
- **Flume root**: the folder inside the tasks repo that holds flume's files (`flume/`).
- **Project**: a git repo listed in `flume.yaml` (`todo-api/`, `todo-client/`).
