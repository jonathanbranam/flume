---
name: light
description: a task for each code change, with hardly any steps
---

# Flume workflow

## Working a task

Questions, research and edits to notes or docs need no task: just do them.
For a change to code:

1. Make a task (`flume task new TITLE --area AREA --slug SLUG --body-file -`)
   with the ask in the body, quoting the human; or take an existing one.
2. Claim it (`flume task claim ID`) and read the ask (`flume task show ID
   body`). If the ask is unclear, ask the human.
3. Enter a git worktree to make the change. Run the tests.
4. When done, merge main into it, then exit the worktree and merge it into main.
5. Add a comment saying what you did (`flume task comment ID`), then close the
   task (`flume task close ID`).
6. If you are waiting on the human, lend them the task: `flume task ask ID
   human --for WHAT "details"`. You stay its owner. WHAT is one of
   `input` (a fact or thoughts), `decision` (a go or no-go, or a pick), `review`
   (findings), `validation` (does it do what was asked) or `action` (a step only
   they can do); any other short text works, or `<kind>-review`. When you are
   the one asked, give it back with `flume task return ID "result"`.
7. Record important conversations with the human as comments
   (`flume task comment ID`), quoting the human verbatim.
