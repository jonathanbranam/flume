# Using flume

Run `flume <command> --help` (or `flume help <command>`) for any command's options. This guide
says what to run, who runs it and when.

## Who runs what

- **The human** runs `flume init`, `clone`, `project`, `serve`, `status`, `stop`, `check` and
  `roadmap`, directs which step of the workflow comes next, and reads task parts.
- **Agents** run the `flume task ...` commands on the task they hold, `flume prime` and
  `flume guide`. Agents never run `flume serve`.
- The human launches agents with `flume agent`; the daemon must be running first.

Run commands from any folder inside the workspace. Task commands need the daemon (`flume help
setup`). Set `AGENT_NAME` to the agent's name (`flume agent` does this); with neither it nor
Claude Code set, a command counts as the human's.

## A task's life

A task is a folder of files in the tasks repo. Its text is in parts: `body` (the ask, which
every task has) and any other part an agent writes, by any plain name. The standard workflow uses
`design`, `spec` and `plan` (a checklist grouped by headings). The workflow itself is text in
`workflow.md`, given to agents by `flume prime`; flume does not enforce it.

The usual order:

```sh
flume task new "Add search" -k feature [--body-file -]   # prints the task ID
flume task list [--assignee NAME|human]                  # a table: ID, KIND, PROJECT, STATE, ASSIGNEE, TITLE
flume task claim <id>          # take it yourself
flume task template <part>     # the template to start a part from (nothing when there is none)
flume task write <id> <part>   # replace a part from stdin, or --file PATH; --remove deletes it
flume task next <id>           # the current plan group and the guides its Guide: lines name
flume task done <id> 1.1 1.2   # tick plan items; skip them with: flume task skip <id> 1.3 --reason "..."
flume task comment <id>        # add a comment (--text TEXT or --body-file PATH)
flume task assign <id> human   # hand the task back to the human
flume task close <id>          # resolve it as done; close <id> --dropped "why" for not done; reopen reverses it
```

In a project's folder (its repo in the workspace, a folder in it, or a git worktree of it) `task
list` shows only that project's tasks, leaving out other projects' tasks and those with no project;
elsewhere in the workspace it shows all. `--project <p>` and `--all-projects` choose from any folder.

Other task commands: `task show <id> [part]` (fields and parts, or one part's text), `task update
<id> <field> <value>` (title, kind, parent, blocked-by, related), `task history <id>` (every change, oldest first). Most take `--json`.
Every list command (`task list`, `task history`, `agent list`, `project list`, `pack list`, `pack
install` with no path, `guide`, `workflow install --list`, `roadmap show`) prints a header row and
aligned columns; `--no-header` drops the header. To parse, use `--json` (with `jq`), not the text
(`pack install` has none). An epic closes
only when no child is open (`task list --parent <id>
--all-projects` lists the open ones).

An agent that finds a task held by someone else needs `--force` to take it. Every change is
committed in the tasks repo and logged in the task's `history.jsonl`.

## Agents

```sh
flume agent --name scout [--project P] [--role R] ["a prompt"]   # launch Claude Code as scout
flume agent list                  # agents, with live and last seen (--json too)
flume agent show scout            # one agent's entry
flume agent start|stop|restart [--name N] [--json] [--no-handover]   # session management, see below
flume prime --name scout          # print the prime text an agent starts with
flume guide                       # list the guides
flume guide <name>                # print one
```

`flume agent` needs `claude` on PATH (`tmux` optional). Its prime text holds the merged
workflow, project and role documents (see below). In tmux, the LIVE column of `flume agent list`
is `yes` (running in its saved pane), `no`, or `other` (that pane is no longer the agent's). A
launch is refused only when the agent is running in another pane; `--force` overrides.

## Handover notes

An agent (or the human) leaves a note before the agent stops, and the agent's next launch picks it
up. There is one note per agent, `agents/<agent>/handover.md` in the flume root, committed by the
daemon. `flume agent handover --help` says what a good note holds.

```sh
flume agent handover write [--name N] [--file PATH]   # the text from a file or stdin
flume agent handover show [--name N] [--json]         # print it (does not mark it read)
flume agent handover mark read|unread [--name N]      # set it aside, or put it back
```

The name defaults to `AGENT_NAME`. A launch with no prompt starts with an unread note and marks it
read; with a prompt, the note stays unread. A note nobody has read is not replaced: read it, then `mark read`.
These need the daemon.

## Changing the workflow

Your files in the flume root (`workspace/`, `projects/<project>/`) change flume's built-in workflow text,
heading by heading; a guide is a file in `guides/`. `flume help layers` says how the layers merge,
how to check and view your files, and how to write a guide. Run `flume check` after changing one.

## Packs

A pack is a folder of layer files (workflow.md, roles/, guides/, templates/ ...) that is a layer of
its own. Installed packs sit in `packs/` inside the workspace folder (`flume/workspace/packs/`) or a
project's (`flume/projects/P/packs/`), listed in `packs/packs.yaml`, whose order is the merge order:
base, workspace packs, workspace, project packs, project. Later wins.

```yaml
packs:
  - name: kubeflow
    source: https://example.com/flume-packs-k8s   # where it came from (optional)
    version: 1.4.0
  - name: experiment
    enabled: false          # on unless false
```

```sh
flume pack list [--project P] [--json]      # every pack, in order, disabled ones too
flume pack disable NAME [--project P]       # turn a pack off (its folder stays) and commit
flume pack enable NAME [--project P]
flume pack install SOURCE [PATH] [--ref R] [--project P] [--force]   # git URL, bare repo or folder
flume pack install --builtin [PACK] [--project P] [--force]          # packs shipped with flume
flume pack update NAME [--ref R] [--project P] [--force]
flume pack remove NAME [--project P] [--force]
```

`install` with no PATH lists the packs in the source (any folder holding a `pack.yaml`, at any
depth; not inside a pack). With a PATH it fetches the source with your shell's git (or copies the
folder), shows what the pack holds, copies it to `packs/NAME`, adds a `packs.yaml` entry (name,
source, path, ref, commit, version) and commits; nothing is pushed. `--ref` is a branch or tag
(git sources). It asks first when it replaces an installed pack of the same source or the pack's
`workflow.md` is `@replace`; `update` and `remove` always ask. `--force` answers yes, and with no
terminal on stdin you must give it. A name already installed from another source is refused.
`update` overwrites the whole pack folder (edits inside it are lost; git history is the backup);
keep your own changes in the workspace or project files above the packs. Built-in packs are the
folders of `packs/` in flume's own checkout.

`flume check` reports a pack folder that packs.yaml does not list (it is not merged), an entry whose
folder is missing, and layer errors in a pack's files.

## Checks and the roadmap

```sh
flume check             # validate task files, workflow files, guides and roadmap; exit 1 if any
flume roadmap show      # the roadmap with each task's state (needs the daemon)
flume roadmap check     # links to no task, resolved tasks listed as upcoming
```

The roadmap is `roadmap.md` in the flume root, edited by hand. A list item with a wiki link is an
entry. The link is the task's **file name** (the name of its folder), not its short ID, so that
Obsidian and GitHub can follow it:

```markdown
## Now

- [[add-search-k7tm|Search]]      <!-- right -->
- [[k7tm|Search]]                 <!-- wrong: names no task file -->
```

`flume task show <id> --json` and `flume task new ... --json` give it in the `name` field, e.g.
`flume task new "Add search" --json | jq -r .name`.

## Getting help

`flume --help` lists every command; `flume help` lists these guides (`flume help changelog` prints what changed in each version); `flume help bug` prints a
bug-report template with front matter (its `found_in` is the release) to paste into an email.

## Agent session management (opt-in)

Off unless the workspace's `.flume/config.yaml` has the line `agents: managed`. When on, the
daemon types into an agent's tmux pane (the one tagged `@flume_agent=<name>`): `flume agent stop`
types `/exit` once the agent's current turn ends (up to ten minutes of waiting); `flume agent start` opens a shell window and types the launch command; `flume agent
restart` (which replies at once; an agent restarting itself should end its turn now) types `/exit` after the turn ends, then the launch command once the pane is back at its shell, and the
relaunch picks up an unread handover note. With no unread note, `restart` first asks the agent
to write one and restarts once it has (no note within ten minutes: no restart; `--no-handover`
skips the request). Writing a note never restarts by itself. Anyone may run these on any agent (`--name N`, else the
pane's, else `AGENT_NAME`); the agent must have been launched by hand once. With management off they
exit 1 and say what the human does by hand. flume refuses to type while claude shows a permission
prompt or its input line has text (a fresh session's placeholder hint counts as text).

With management on, agents also launch with `--remote-control <name>[-<project>]` (setting
`remote_control: true|false` in `.flume/config.yaml`; `flume help setup`).

## Context reporting

`flume statusline` (set up once by the human: `flume help setup`) reports each agent's context use.
`flume agent list` shows it in the CONTEXT column and `flume agent show <name>` (also with `--json`)
has `context_tokens`. At 200k tokens an agent is told it may be time to write a handover note; at
250k, to write it now. With management on it is restarted 5 minutes later; with it off it is asked to
have the human restart it. Notices appear on standard error of the agent's next flume command. The
thresholds and delay are keys in `.flume/config.yaml` (`flume help setup`).

