# Using flume

Run `flume <command> --help` (or `flume help <command>`) for any command's options. This guide
says who runs what and when. It is reference: look up the part your question is about, and read
only that. The other topics answer the rest:

- `flume help tasks`: a task, its fields, kinds, parts, plans, holding it, and the output rules.
- `flume help workspace`: the folders, the flume root, and which files the CLI commits.
- `flume help setup`: setting up a workspace, the daemon, the status line.
- `flume help layers`: how your workflow files merge, and how to write a guide.
- `flume help packs`: installing and writing packs.

## Who runs what

- **The human** runs `flume init`, `clone`, `project`, `serve` and `serve stop`, decides which step
  of the workflow comes next, reads the task parts, and launches agents with `flume agent`.
  Only when the workspace says `agents: managed` (`.flume/config.yaml`) may any agent also launch
  an agent it staged (`flume agent stage`, then `flume agent start --name <n> --task <id>`), at
  most `agents_max` (default 12) agents at a time, and end an agent that is finished with
  `flume agent done`.
- **Agents** run the `flume task ...` commands on the task they hold, `flume prime`, `flume guide`,
  `flume agent handover`, `flume check`, and `flume roadmap show` and `roadmap check`. Agents never
  run `flume serve`. `task claim` and `task assign` warn about open `blocked-by` tasks, but do not
  stop the claim (`flume help tasks`).

Agents are expected to be launched from the workspace folder, as best practice, not a
requirement: there Claude sees the whole workspace (`flume help workspace`). The daemon must be running first.

Run commands from any folder inside the workspace. Set `AGENT_NAME` to the agent's name (`flume
agent` does this); with neither it nor Claude Code set, a command counts as the human's.

## Steps

`flume task claim ID` prints the task's workflow and step; so does `flume task step ID`.
`step complete ID` or `step back ID STEP`, with `--comment`, ends a step; the last closes
the task. `step go` is the human's. See `flume help layers`.

## The daemon

Only the human starts the daemon, with `flume serve` in the workspace folder. Commands that need it:

```
needs the daemon       task, guide (not --layers), roadmap show, agent handover
works without it       help, init, clone, project, check, pack, workflow, guide --layers
degrades without it    prime and agent launch (base text only), statusline
```

When a command finds no daemon, it says so and asks the human to run `flume serve`. Tell the human;
never start it yourself. After a flume update the daemon must restart (`flume serve stop`, then
`flume serve`). A command warns on standard error when the daemon runs another version. `FLUME_URL`,
if set, is the daemon's address; without it flume reads the address from `.flume/`.

## Roles

A role is a document that says how an agent works: `roles/<role>.md` in the workspace's or a
project's folder of the flume root (`flume help workspace`). Flume ships two, in the built-in pack `coordinator`
(`flume pack install --builtin coordinator`): `coordinator` (plans an epic, starts and reviews
workers) and `worker` (claims a task and works it). Your own `roles/<role>.md` overlays a pack's.
`flume agent roles` lists a project's roles and the layers each comes from (`--all-projects`,
`--json`). Launch with `flume agent --name N --role R`; `flume prime --role R` prints the text.

## Agents

```sh
flume agent --name scout [--project P | --workspace] [--role R] ["a prompt"]   # launch Claude as scout
flume agent list                  # agents, with live and last seen (--json too)
flume agent show scout            # one agent's entry
flume agent roles                 # the roles --role takes
flume agent stage --name scout --project web "first task"   # pre-register an agent and its first prompt; launch with: flume agent --name scout
flume agent remove scout [--force]   # delete an entry and its note; not if live or holding an open task
flume agent prune [--older-than 7d] [--dry-run] [--json]   # remove every idle entry (needs the daemon)
flume agent start|stop|restart [--name N] [--json] [--no-handover]   # session management, see below
flume prime --name scout          # print the prime text an agent starts with
flume guide                       # list the guides (flume guide list is the same)
flume guide <name>                # print one
```

- A name is lowercase letters, digits and hyphens, starting with a letter or digit. It comes from
  `--name`, else from the tmux pane's `@flume_agent` option.
- A launch sets `$AGENT_NAME`, and `$AGENT_PROJECT` when the agent has a project. Entries are in
  `~/.flume/agents/<name>.yaml` (your home folder, not the workspace).
- `flume agent` needs `claude` on PATH (`tmux` is optional). A launch is refused only when the agent
  runs in another pane; `--force` overrides. In tmux, `flume agent list` shows LIVE as `yes`, `no`
  or `other` (that pane is no longer the agent's).

## Handover notes

An agent (or the human) writes a note before it stops, and the agent's next launch picks it up.
There is one note per agent, `agents/<agent>/handover.md` in the flume root.
`flume agent handover --help` says what a good note holds.

```sh
flume agent handover write [--name N] [--file PATH]   # the text from a file or stdin
flume agent handover show [--name N] [--json]         # print it (does not mark it read)
flume agent handover mark read|unread [--name N]      # set it aside, or put it back
```

A launch with no prompt starts with an unread note and marks it read; with a prompt, the note stays
unread. A note nobody has read is not replaced: read it, then `mark read`.

## Agent session management (opt-in)

Off unless the workspace's `.flume/config.yaml` has the line `agents: managed`. When on, the daemon
types into an agent's tmux pane (the one tagged `@flume_agent=<name>`). `flume agent stop` types
`/exit` once the agent's turn ends. `flume agent start` opens a shell window and types the launch
command. `flume agent restart` replies at once, types `/exit` after the turn ends, then the launch
command, and the relaunch picks up an unread handover note. With no unread note, `restart` first
asks for one. With management off these commands exit 1 and say what the human does
by hand. Anyone may run them on any of the workspace's agents (`--name N`, else the pane's, else
`AGENT_NAME`).

## Context reporting

Flume warns an agent when its context fills (200k tokens, then 250k), so it can write a handover
note and restart. Only the workspace it was launched in does so. `flume agent list` shows
CONTEXT. Status line and thresholds: `flume help setup`.

## Changing the workflow, packs, checks and the roadmap

- Your files in the flume root change flume's built-in text: workflow, workspace and project text,
  roles and guides. `flume help layers` says how they merge and how to write a guide.
- Packs are shared folders of layer files, installed with `flume pack`. `flume help packs` says how.
- `flume check` validates the task files, workflow files, guides, roadmap and packs (one line per
  problem; exit 1 if any). Run it after changing your files.
- The roadmap is `roadmap.md` in the flume root, edited by hand; flume writes it only to follow a
  renamed task folder. A list item with a wiki link is an
  entry. The link is the task's **folder name**, not its ID, so Obsidian and GitHub can follow it:

```markdown
## Now

- [[todos-due-dates-k7tm|Due dates]]  <!-- right: names the task's folder -->
- [[k7tm|Due dates]]                  <!-- wrong: names no folder -->
```

`flume task show <id> --json` and `flume task new ... --json` give the folder name in the `name`
field. `flume roadmap show` prints each task's state (needs the daemon); `flume roadmap check`
reports links to no task and resolved tasks listed as upcoming.

## Getting help

`flume --help` lists every command. `flume help` lists the guides. `flume help changelog` prints
what changed in each version. `flume help bug` prints a bug-report template with front matter (its
`found_in` is the release) to paste into an email.
