# Setting up flume

Flume keeps tasks as files in a git repository (the tasks repo). Setup makes a workspace folder
that points at that repo, then the human starts the daemon that the task commands talk to. You do
this once per workspace; the human does it, not an agent. `flume help workspace` says how the
folders fit together.

Agents are expected to be launched from the workspace folder. That is best practice, not a
requirement: launched there, Claude can see the whole workspace.

## The workspace

Pick one of two layouts (`flume help workspace` draws both):

- **A folder of repos**: a folder holding the project repos and one separate tasks repo. Run
  `flume init --root <tasks-repo>` in the folder.
- **One git repo**: the project's repo also holds its tasks. Run `flume init` inside it.

`flume init` creates `.flume/` in the workspace folder (git-ignored; it holds the daemon's address
and the task root). If the tasks repo has no `flume.yaml`, it writes one at its top, naming the
flume root (`flume` by default; `--dir .` uses the repo's top) and commits it. It writes
`push_tasks_repo` (`flume help workspace`, "Pushing the tasks repo") and never starts the daemon.

Your own files live in the flume root: `workspace/` and `projects/<project>/` (workspace and
project text, roles, guides, templates) and `roadmap.md`. Agents receive them through `flume prime`,
never by reading the files. `flume help layers` says how they change flume's built-in text, and how
to write a guide.

## A new project

```sh
cd todo-api              # a git repository
flume init               # tasks live in this repo, under flume/
```

For a folder of repos:

```sh
cd todo-work                       # the workspace folder: holds the project repos and the tasks repo
flume init --root todo-flume       # the tasks repo is the folder named todo-flume
```

Tasks follow the `standard` workflow unless you add `--workflow light` (five steps, from proposal to
land) or `--workflow none` (no steps: do what the task asks, then close it), which `flume.yaml` then
holds. When work needs a task is not in a workflow: to change it, see `flume help layers`.

## An existing project

Run the same `flume init`. It adds one commit (`flume.yaml` and the new
`migrations.yaml`) to the tasks repo and changes nothing
else in your projects. If the tasks repo is already on a server, clone the whole workspace from its
URL:

```sh
flume clone <git-url> [<workspace>]
```

This clones the tasks repo, runs init, and clones each project listed in its `flume.yaml`.

## Projects

`flume.yaml` lists projects (name, git url, optional branch). These commands edit and use that
list. They work on files and git directly, with no daemon:

```sh
flume project list                    # name, url, branch
flume project add <git-url> [--name N] [--branch B]   # add to flume.yaml, commit, clone
flume project clone [names...]        # clone the named projects (default all)
```

## The daemon

Task commands, `guide`, and `roadmap show` go through a local daemon. It listens on localhost only,
commits each change in the tasks repo and pushes that repo. It serves the web UI too (`flume help web`). Only the human runs `flume serve`, in
the workspace folder, in its own pane; agents never do, and flume never starts it for you.

```sh
flume serve     # foreground; prints its version, then its address; leave it running in its own pane
flume status    # in another terminal: "running at <address>" and the task root; exit 1 if not running
flume serve stop  # ask the daemon to exit
```

`flume serve` before `flume init` fails. A command that needs the daemon and finds none says so
and asks the human to run `flume serve`. `flume status --json` and `flume check --json` print JSON
for scripts. `flume check` validates the task files, workflow files, guides, roadmap and packs (one
line per problem, exit 1 if any). `flume help usage` lists which commands need the daemon.

## Context reporting (status line)

Flume tells each agent when its context is getting full, so it can hand over. Claude Code reports
context use to a status line command, and flume ships one: `flume statusline`. The human adds it
once to a project-level `.claude/settings.json` in the workspace folder (a project-level file
overrides the user-level `~/.claude/settings.json` there, which may already run another status
line; flume never edits either file):

```json
{
  "statusLine": { "type": "command", "command": "flume statusline" }
}
```

The status line shows the agent's name, model, context, 5-hour and 7-day usage, folder, branch and
cost, leaving out any part with no data; the parts are joined by a middle dot (U+00B7) with a space
on each side. It sends the context to the daemon (which must be running; with none, the line still prints). `flume agent list` and `flume agent show` then
show it. Thresholds are optional keys in `.flume/config.yaml`; the defaults are:

```yaml
context_notice_tokens: 200000   # "it may be time to write a handover note and restart"
context_final_tokens: 250000    # "write a handover note now"
context_restart_minutes: 5      # with "agents: managed", restart this long after the final notice
```

Without `agents: managed` the final notice asks the agent to write the note and ask you to restart
it. Notices reach an agent on its next flume command (standard error), and with management on the
daemon also types them into its pane when idle.

## What works here (doctor)

`flume doctor` tries each capability flume relies on (node and git, the daemon, files, tmux, the agent's
name, session ID and transcript, the web UI's build) and prints ok, failed, timed out or unknown for each, with what flume
loses. Run it once in your shell and once as an agent: the answers differ in a sandbox. Each run is saved
in the tasks repo (`environment/`); `flume doctor --last` prints the latest of each. It only suggests config.

## Remote Control

With `agents: managed`, `flume agent` starts every agent with `--remote-control <name>` (the agent's
name, plus `-<project>` when it has one), so you can reach it from another device. Set
`remote_control: false` in `.flume/config.yaml` to turn it off, or `remote_control: true` to turn it
on without management. A `--remote-control` you pass after `--` wins. Remote Control may be blocked
by enterprise policy; turn it off there. Agents are expected to be launched from the workspace folder, as above.

## Agents launching agents

With `agents: managed`, any agent may launch an agent it staged: `flume agent stage --name N ...`, then
`flume agent start --name N --task <id>` (or `--epic <id>`). An agent comes back in its own pane. When it
has none, or that is in use, flume picks another: a free shell pane in any window with this workspace's
agents, those of the task's epic first; else a split of one (6 panes at most); else a new window. Stage an
agent with `--flexible` when any pane will do: its old pane is not kept for it. At most `agents_max: 12`
(a line in `.flume/config.yaml`; 12 is the default) agents of this workspace may run at a time. Past that,
`start` refuses and names them. Free a place by ending a flexible agent that has finished or only waits:
`flume agent done --name N` (the pane stays open), with `--handover` when its work may come back to it,
and `--wait` to go on once the place is free. An agent not marked flexible keeps its place: do not end it
to make room.

## Next

`flume help workspace` says where the files are. `flume help usage` says what to run where and
when, and `flume help tasks` covers a task's life.
