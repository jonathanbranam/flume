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

- `projects/PROJECT/tasks/`: the open tasks of a project, a folder each (`flume help tasks` has the
  names). `projects/PROJECT/archive/tasks/`: its resolved ones.
- `tasks/` and `archive/tasks/`: the tasks of no project.
- `workspace/`: the workspace's own text (`workspace.md`, `workflow.md`, `orientation.md`,
  `first-prompt.md`), with `roles/`, `guides/`, `templates/`, `workflows/` and `packs/` folders
  beside them.
- `projects/<project>/`: the same kinds of files for one project, beside its tasks.
- `agents/<agent>/handover.md`: an agent's handover note.
- `roadmap.md`: the roadmap, edited by hand.
- `migrations.yaml`: the form these files are in (see "After an update"). Flume writes it.

Who writes what:

- **The CLI writes and commits**: every `tasks/` and `archive/tasks/`, handover notes, `flume.yaml` when a
  project is added, the packs listed in `packs/packs.yaml`, and a workflow copied by
  `flume workflow install`.
- **You write and commit**: the text in `workspace/` and `projects/`, roles, guides, templates and
  `roadmap.md`. Flume does not commit them for you, with one exception: when a task's folder is
  renamed, it changes the links to it in `roadmap.md` and commits that file. Run `flume check` after
  changing them.

## After an update

A new flume may keep its files in a new form. `flume serve` brings yours to it when it starts: it
runs each missing migration once, as one commit, and adds it to `migrations.yaml`. Until then every
other command says to restart `flume serve`.

Merge your other branches into main before you update. The update to 0.29.0 moves every task folder. A
branch merged later can conflict, and where two tasks had a file with exactly the same content (the
same title and an unwritten body), git can put an edit into the wrong one without saying so. If you
must merge one later, look at each task file the merge changed.

Before you start `flume serve` after an update:

1. Stop every `flume serve` on the tasks repo, from each workspace that uses it.
2. Commit open changes in the flume root and `flume.yaml`. It refuses to start otherwise, and names
   the files.
3. Be on the main branch. The migration is a commit on the branch that is checked out: merge it into
   the other branches before you use flume on them. A task that an older branch brings in later may
   be in the old form: `flume check` names it, and gives the command that corrects it or says what to
   add.

If a migration fails or is interrupted, nothing is committed and `flume serve` prints the one command
that puts the files back. It deletes nothing.

To undo a migration, stop `flume serve` and run `git revert` on its commit (the newest first), then use
the older flume: the newer one migrates again. This works only while it is the latest commit on the
flume root; the first task change after it ends that.

## Finding your project

- A project is one git repo. Its folder is `<workspace>/<name>`.
- A command's project is the one whose repo, folder or git worktree you are in. Elsewhere in the
  workspace a flume agent works on its registered project: `flume agent` sets `$AGENT_PROJECT`.
- `--project <p>` names another project from any folder. `--workspace` means the workspace itself,
  from inside a project.
- `flume help tasks` says what the project does to `task new` and `task list`.

## Getting a workspace back

- `flume clone <git-url> [workspace]` clones the tasks repo, runs `init`, and clones each project
  its `flume.yaml` lists. Use it on a new machine. If the files are in an older form it stops before
  the projects: run `flume serve`, then `flume project clone`.
- `flume project clone [names...]` clones the listed projects that are not here yet.

## Words used in these guides

- **Workspace folder**: the folder with `.flume/` (`todo-work/`, or `todo-api/` for one repo).
- **Tasks repo**: the git repo with `flume.yaml` (`todo-flume/`, or `todo-api/`).
- **Flume root**: the folder inside the tasks repo that holds flume's files (`flume/`).
- **Project**: a git repo listed in `flume.yaml` (`todo-api/`, `todo-client/`).
