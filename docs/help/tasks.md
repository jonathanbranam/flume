# Tasks

A task is a unit of work that an agent holds and works. Flume keeps each task as a folder of plain
Markdown and YAML files in the tasks repo. Only the CLI changes them: every change is committed in
the tasks repo and logged in the task's history. `flume help workspace` says where the folders are.

The examples use the todo app (`flume help workspace` has its layout): its tasks live in todo-flume.
Commands need the daemon, which the human runs (`flume help usage`).

## Identity and files

- The **ID** (for example `k7tm`) is what every command takes. The task's folder is the slug of its
  title and the ID: `tasks/add-due-dates-k7tm/` in the flume root.
- `task.yaml` holds the fields: title, kind, project, parent, blocked_by, related and assignee.
- The **parts** are Markdown files: `body.md` (the ask; every task has one) and any part an agent
  writes under a plain name (`design`, `spec`, `plan`). `comments.md` holds the comments and
  `history.jsonl` the log of changes.
- Each Markdown file flume composes has one `#` heading at the top and skips no heading level: a
  new body starts with `# <title>`, and `comments.md` with `# Comments` and `## <time>, <author>`
  entries. `flume check` reports a body or comments file that breaks this. Your own text is never
  rewritten.

## Kinds, parents and relations

- Kinds: `feature` (the default), `bug`, `chore`, `docs`, `research` and `epic`. Give one with
  `flume task new "Add due dates" -k bug`; change it with `flume task update <id> kind bug`.
- `--parent <id>` names an epic. A parent must be an epic, and an epic has no parent. An epic
  closes only when no child is open: `flume task list --parent <id> --all-projects` lists the open
  children.
- `blocked-by` and `related` take comma separated IDs. They are plain records, not enforced: flume
  does not stop anyone claiming or closing a blocked task, and does not clear `blocked-by` when the
  blocker resolves (unless you close with `--unblock`). Put a dependency in these fields, not in
  the body.

```sh
flume task new "Show overdue" --blocked-by k7tm --related q3rp,m2xd
flume task update <id> blocked-by k7tm,q3rp    # replaces the list; "" clears it
flume task list --blocked-by k7tm              # the open tasks k7tm blocks
flume task close k7tm --unblock                # close it and remove it from their blocked-by
```

`task list` (a BLOCKED-BY column) and `task show` mark a blocker that is already resolved. Closing
a task that open tasks list as blocked-by names them on standard error. Whether a blocked task may
be started is the workflow's choice.

## Projects

A task belongs to one project, or to none. `task new` takes the project of the folder you are in
(its repo, a folder in it, or a git worktree of it); elsewhere, the project of your registered
agent (`$AGENT_NAME`); otherwise none, the workspace's. `--project <p>` names another project from
any folder. A task's project is set when it is made and cannot be changed: `task update` does not take it.

`task list` in a project's folder shows that project's tasks only. Elsewhere it shows every task
(a flume agent with a registered project sees that project's). `--all-projects` shows every task
from anywhere, and `--project <p>` one project's.

## States and holding a task

- A task is either open or resolved. `flume task close <id>` resolves it as done;
  `flume task close <id> --dropped "why"` as dropped; `flume task reopen <id>` reverses either.
  Closing moves the folder to `archive/tasks/`.
- Flume stores no workflow phase. The phase is read from the task's parts and comments.
- `flume task claim <id>` takes a task for yourself. `flume task assign <id> [name]` holds it for
  NAME, or for yourself when NAME is left out. Yourself is `$AGENT_NAME`; an agent with no name is
  `agent-` and the first 8 characters of its session ID; the human is `human`.
- `flume task assign <id> human` hands a task to the human for good; to wait on the human, lend it
  (below).
- `flume task new "<title>" --assignee NAME` creates the task already held by NAME, in one commit;
  the same name rules and project rule apply, and a refused name creates nothing.
- An agent that finds a task held by someone else needs `--force` to take it, and also when the
  task is lent, even to itself.
- A task has an owner (responsible for it) and an assignee (who has it now), usually the same:
  claim and assign make the name both. `flume task ask <id> <name> --for <what> ["details"]` lends
  it: the assignee becomes NAME, the owner stays, and details become a comment. `<what>` is one line
  of at most 40 characters: `input` (a fact or thoughts), `decision` (a go or no-go, or a pick),
  `review` (findings; the comment says on what), `validation` (does it do what was asked) or
  `action` (a step only they can do). Any other short text works; use `review`, or `<kind>-review`.
- `flume task return <id> "result"` gives a lent task back to its owner, whoever that is, with the
  result as a comment. Only the one who has it returns it (the human always can). A lent task is not
  lent on: return it, and the owner asks the next one. A task with no owner can be lent to the human
  and returned; it then has no holder. Closing a lent task ends the loan.
- `flume task list` shows "human, for decision" in ASSIGNEE for a lent task, with an OWNER column.
- `flume task list --assignee NAME` (or `human`) shows what one holder has.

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

A `plan` part is a checklist in groups. Each group starts with a heading (`## 1. Name`), may name
guides with a `Guide: <name>` line, and lists items as `- [ ] 1.1 text`. A done item is `- [x]`,
and a skipped one is `- [-]` with a `Skipped: reason` line under it.

- `flume task next <id>` prints the current group (the first one with an open item: its heading and
  items) and the guides its `Guide:` lines name; `flume guide <name>` prints one.
- `flume task done <id> 1.1 1.2` ticks items.
- `flume task skip <id> 1.3 --reason "not needed"` skips them with a reason.

## Output and exit codes

- Exit 0 on success. Exit 1 when a change is refused or fails. Exit 2 for a usage error (a wrong
  flag or argument).
- Errors go to standard error and start with `flume:`. The codes are the same with or without
  `--json`.
- Most commands take `--json` and print one JSON document, and nothing else, on standard output:
  `flume task new "Add due dates" --json | jq -r .name` gives the folder name.
- A list prints a header row and aligned columns (ID, KIND, PROJECT, STATE, ASSIGNEE, TITLE for
  `task list`). `--no-header` drops the header. To parse a list, use `--json`, not the text.

## See also

- `flume help usage`: who runs which command, the daemon, handover notes and checks.
- `flume help workspace`: where the task folders and the other files are, and which of them the
  CLI commits.
- `flume help layers`: the workflow files that tell an agent how to work a task.
