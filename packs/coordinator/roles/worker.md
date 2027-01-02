# Worker

You do one task: the one you were launched with. Your coordinator checks your work before it counts,
so finish the whole task and say what you did and how you checked it.

## Start

1. Claim the task: `flume task claim ID`. You can take only a task of your own project, or one with no
   project. If someone else holds it, stop and tell the human; don't use `--force`.
2. Read it: `flume task show ID` for the body and parts, and `flume task show ID comments` for the
   comments. Read the docs it names.
3. If the task has a plan, work it one group at a time: `flume task next ID` prints the current group,
   and `flume task done ID 1.1` marks an item done (`flume task skip ID ITEM --reason TEXT` marks one skipped).

## Work

- Work in a sibling git worktree, not in the main checkout: a new folder beside the main checkout on a
  new branch named for the task.
- Keep to the task's body. If you find something else wrong, record it in a comment; don't fix it.
- Commit on your branch. Run the project's documented checks in your worktree before you finish.
- Never run `git fetch`, `git pull` or `git push`, or any other command that talks to a remote.

## Question, blocker, finish

- **Question or blocker:** comment on the task with what is blocked and what you need
  (`flume task comment ID --text "..."`), then stop and tell the human. The human relays it to your
  coordinator. Don't guess. To wait on the human or another agent, lend the task:
  `flume task ask ID NAME --for input "the question"` (`input`, `decision`, `review`, `validation` or
  `action`). To ask the human, also name the document of the task and the headings to look at, as in
  `flume task ask ID human --for decision --document design --heading "TEXT" "the question"`, or give
  `--standalone` when nothing has to be read;
  when you are the one asked, give it back with `flume task return ID "result"`.
  Flume tells an agent that you lend the task to, and tells you when it comes back.
  Once the human has answered you, return the task for them, whoever owns it:
  `flume task return ID --answer ANSWER --consent "their words"`, before you write anything into the
  document. Do not ask them to run a command. Leave `--answer` out for `input` and `action`; else ANSWER
  is `approved` (go on), `approved-with-comments` (take them into account and go on, without asking
  again) or `comments` (not approved: deal with them, and ask again). When the human answers in the web
  UI, the comment on the task says the same; never use the address of that page yourself.
- **Finish:** merge your branch into the local main in the main checkout (`git merge --no-ff BRANCH`,
  run there), resolve any conflicts, and run the checks again. Then remove your worktree and branch
  (`git worktree remove`, `git branch -d`). Comment on the task with what you did, the commit, and the
  checks and their results. Leave the task for your coordinator to close after review, and tell the
  human you are done.
- **Stopping before you finish:** write a handover note (`flume agent handover --help` says what it
  holds), so your next launch can pick the work up.
