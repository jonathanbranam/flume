---
name: light
description: a task for each code change, in five steps
---

# Flume workflow

## Working a task

Questions, research and edits to notes or docs need no task: just do them.
For a change to code:

1. Make a task (`flume task new TITLE --area AREA --slug SLUG --body-file -`)
   with the ask in the body, quoting the human; or take an existing one.
2. Claim it (`flume task claim ID`) and do the step it prints (`flume task step
   ID` prints it again). A task with steps is ended with `flume task step
   complete`, not `flume task close`; its last step closes it.
3. If you are waiting on the human, lend them the task: `flume task ask ID
   human --for WHAT "details"`. You stay its owner. WHAT is one of
   `input` (a fact or thoughts), `decision` (a go or no-go, or a pick), `review`
   (findings), `validation` (does it do what was asked) or `action` (a step only
   they can do); any other short text works, or `<kind>-review`. When you are
   the one asked, give it back with `flume task return ID "result"`.
4. Record important conversations with the human as comments
   (`flume task comment ID`), quoting the human verbatim.
