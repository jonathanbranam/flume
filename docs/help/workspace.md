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
- `workspace/`: the workspace's own text (`workspace.md`, `orientation.md`,
  `first-prompt.md`), with `roles/`, `guides/`, `templates/`, `workflows/` and `packs/` folders
  beside them.
- `projects/<project>/`: the same kinds of files for one project, beside its tasks.
- `agents/<agent>/handover.md`: an agent's handover note.
- `roadmap.md`: the roadmap, edited by hand.
- `migrations.yaml`: the form these files are in (see "After an update"). Flume writes it.

Who writes what:

- **The CLI writes and commits**: every `tasks/` and `archive/tasks/`, handover notes, `flume.yaml` when a
  project is added or `flume init --workflow` chooses a workflow, and the packs listed in
  `packs/packs.yaml`.
- **You write and commit**: the text in `workspace/` and `projects/`, roles, guides, templates and
  `roadmap.md`. Flume does not commit them for you, with one exception: when a task's folder is
  renamed, it changes the links to it in `roadmap.md` and commits that file. Run `flume check` after
  changing them.

## Pushing the tasks repo

`flume serve` pushes the tasks repo to its remote `origin` by itself: when it starts and every 5
minutes, whatever is committed, your own commits included. It pushes only that repo and only the
tasks branch, and never pulls, merges, rebases or forces. It never pushes your projects' repos.

The setting is in `.flume/config.yaml`, per computer:

```yaml
push_tasks_repo: true    # false: flume serve pushes nothing
```

The default is `true`, also when the line is missing. `flume init` writes the line: `false` when the
tasks repo also holds a project's code (the one-repo layout), where a push would publish unfinished
code and may start builds. It also writes `false` when the tasks repo already has a `flume.yaml` that
lists no projects, as after `flume clone` of a one-repo tasks repo; set `true` if it holds no code.
Flume cannot tell that a repo holds code when you run `flume init --root` on one with no `flume.yaml`
yet: there it writes `true`, so set `false` yourself.
Any value but `true` or `false`, or a `config.yaml` flume cannot read, means no push, and
`flume status` says why. **A one-repo workspace made with an older flume has no line, so it starts
to push: add `push_tasks_repo: false` before you update.**

The tasks branch is the one `flume.yaml` names (`branch: main`, at its top level, beside `dir`), else
the remote's default branch as your clone knows it, else `main`. `flume clone` checks out a named
branch. With another branch checked out, flume commits there but pushes nothing.

A failed push is tried again at the next look. `flume status` says when flume last pushed, or how
many commits wait and why. Your commands (never an agent's) print a warning when the remote has
commits your clone lacks (merge them: `git pull --no-rebase origin <tasks branch>` in the tasks
repo), when another branch is checked out, when `flume.yaml` cannot be read, or when pushing has failed for an hour (network or login). A push never asks for a
password or passphrase: set up a git credential helper or an ssh agent.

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
  A command that changes things refuses a registered project that `flume.yaml` does not list.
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
