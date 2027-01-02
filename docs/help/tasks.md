# Tasks

A task is a unit of work that an agent holds and works. Flume keeps each task as a folder of plain
Markdown and YAML files in the tasks repo. Only the CLI changes them: every change is committed in
the tasks repo and logged in the task's history. `flume help workspace` says where the folders are.

The examples use the todo app of `flume help workspace`. Commands need the daemon, which the human
runs (`flume help usage`).

## Identity and files

- The **ID** (for example `k7tm`) is what every command takes. It never changes.
- `task.yaml` holds the fields: title, kind, area, slug, project, parent, blocked_by, related, owner
  and assignee.
- The **parts** are Markdown files: `body.md` (the ask; every task has one) and any part an agent
  writes under a plain name (`design`, `spec`, `plan`). `comments.md` holds the comments and
  `history.jsonl` the log of changes.
- Each Markdown file flume composes has one `#` heading at the top and skips no heading level: a
  new body starts with `# <title>`, and `comments.md` with `# Comments` and `## <time>, <author>`
  entries. `flume check` reports a body or comments file that breaks this.

## Folder names

    todos-due-_epic-q3rp      an epic: AREA-SLUG-_epic-ID
    todos-due-picker-k7tm     a task in it: AREA-EPIC-SLUG-ID
    sync-retry-m2xd           a task in no epic: AREA-SLUG-ID

- **Area** (`--area`): the part of the work, one word of at most 10 lowercase letters and digits. A
  new task needs one, or an epic as `--parent`, whose area it gets. Reuse one that `flume task
  list` shows; `--area sync` lists one.
- **Slug** (`--slug`): short words joined by hyphens, at most 20 characters, 10 for an epic. Without
  it flume takes the first words of the title.
- `flume task update <id> slug retry` renames the folder; so do `area`, `project` (moves it) and
  `parent`. An epic's tasks follow it. A new title does not rename it.
- `[[old-name]]` links get the new name in `roadmap.md` and the tasks' Markdown files; nothing else
  does (Markdown links, guides, handover notes). Flume commits those files, so it refuses while one
  has uncommitted changes.

## Kinds, parents and relations

- Kinds: `feature` (the default), `bug`, `chore`, `docs`, `research` and `epic`. Give one with
  `flume task new "Add due dates" --area todos -k bug`; change it with `flume task update <id> kind bug`.
- `--parent <id>` names an epic. A parent must be an epic, and an epic has no parent. An epic
  closes only when no child is open: `flume task list --parent <id> --all-projects` lists the open
  children.
- `blocked-by` and `related` take comma separated IDs. They are plain records, not enforced: a
  blocked task can be claimed (`claim` and `assign` warn about open blockers) and closed, and flume
  clears `blocked-by` only if you close with `--unblock`. Put dependencies here, not in the body.

```sh
flume task new "Show overdue" --area todos --blocked-by k7tm --related q3rp,m2xd
flume task update <id> blocked-by k7tm,q3rp    # replaces the list; "" clears it
flume task list --blocked-by k7tm              # the open tasks k7tm blocks
flume task close k7tm --unblock                # close it and remove it from their blocked-by
```

`task list` and `task show` mark a resolved blocker. Closing a task names the open tasks it blocked
on standard error. Whether a blocked task may be started is the workflow's choice.

## Projects

A task belongs to one project, or to none. `task new` takes the project whose repo (or a git
worktree of it) you are in; elsewhere, that of your registered agent (`$AGENT_NAME`); otherwise
none. `--project <p>` names another. `flume task update <id> project <p>` changes it ("" for none).

`task list` shows the tasks of the same project, or every task when there is none. `--all-projects`
shows every task from anywhere, and `--project <p>` one project's.

## States and holding a task

- A task is open or resolved. `flume task close <id>` resolves it as done, with `--dropped "why"`
  as dropped; `flume task reopen <id>` reverses either. Closing moves the folder to `archive/tasks/`.
- The first claim or assign starts a task: it records its workflow and step (`flume task step
  <id>`). In `flume task show`, `follows:` names the workflow and what chose it (`flume help layers`).
- Until the start anyone can choose it: `flume task new ... --workflow light`, or `flume task update
  <id> workflow light` ("" for no choice). After it a change needs the human's approval and
  restarts it at the new workflow's first step.
- An agent gives the human's words with `--consent "TEXT"` to change a started task's workflow,
  `return` a task lent to them, `step go`, or `close` with steps left. They become a comment.
- `flume task claim <id>` takes a task for yourself; `flume task assign <id> [name]` holds it for
  NAME. Yourself is `$AGENT_NAME`; an agent with no name is `agent-` and the first 8 characters of
  its session ID; the human is `human`.
- `flume task assign <id> human` hands it to the human for good; to wait on them, lend it.
- `flume task new ... --assignee NAME` creates the task held by NAME, same rules.
- An agent needs `--force` to take a task held by another, or a lent one, even to itself.
- A task has an owner (responsible for it) and an assignee (who has it now), usually the same.
  `flume task ask <id> <name> --for <what> ["details"]` lends it: the assignee becomes NAME, the
  owner stays. `<what>` is `input`, `decision`, `review`, `validation`, `action` or other short text.
- An agent asking the human names one document of the task, or `--standalone` for none:
  `flume task ask <id> human --for decision --document design --heading "Risks" "Do you agree?"`.
  `flume task requests` lists what waits on the human.
- `flume task return <id> "result"` gives a lent task back to its owner, with a comment. Only who
  has it, the human, or an agent with `--consent` does this, before it edits the document. A lent
  task is not lent on. Closing ends the loan.
- The human's answer needs `--answer`, but for `input` and `action`: `approved` (go on),
  `approved-with-comments` (heed them and go on) or `comments` (not approved: ask again after them).
  Only the human answers in the web UI.
- `flume task list` shows "human, for decision" in ASSIGNEE for a lent task, and an OWNER column;
  `--assignee NAME` lists what one holder has.

## Writing parts

```sh
flume task template <part>          # the template to start a part from (nothing when there is none)
flume task write <id> <part>        # replace a part from standard input; --file PATH reads a file
flume task write <id> <part> --remove
flume task show <id>                # fields and parts; show <id> <part> prints one part
flume task comment <id> --text "..."   # or --body-file PATH
flume task history <id>             # every change, oldest first
```

## Plans

A `plan` part is a checklist in groups: a heading (`## 1. Name`), optional `Guide: <name>` lines and
items (`- [ ] 1.1 text`). Done is `- [x]`; skipped is `- [-]`, with a `Skipped: reason` line under
it. Text before the first group comes with every group; comments (`<!-- -->`) do not.

- `flume task next <id>` prints that text, the current group (the first with an open item) and the
  guides its `Guide:` lines name; `flume guide <name>` prints one.
- `flume task done <id> 1.1 1.2` ticks items.
- `flume task skip <id> 1.3 --reason "not needed"` skips them.

## Output and exit codes

- Exit 0 on success. Exit 1 when a change is refused or fails. Exit 2 for a usage error (a wrong
  flag or argument).
- Errors go to standard error and start with `flume:`. `--json` changes no exit code.
- Most commands take `--json` and print one JSON document, and nothing else, on standard output:
  `flume task show <id> --json | jq -r .name` is the folder name.
- A list prints a header row and aligned columns (ID, KIND, AREA, PROJECT, STATE, ASSIGNEE, TITLE
  for `task list`). `--no-header` drops the header. To parse a list, use `--json`, not the text.

## See also

`flume help usage` (commands, daemon, handover notes), `flume help workspace` (where files are, and
who commits them) and `flume help layers` (workflows).
