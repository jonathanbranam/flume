---
name: light
description: 'five steps: proposal, design, plan, code and land'
---

# Flume workflow

## Working a task

1. Do the step the task is at (`flume task step ID` prints it again). A task
   with steps is ended with `flume task step complete`, not `flume task close`;
   its last step closes it.
2. If you are waiting on the human, lend them the task: `flume task ask ID
   human --for WHAT --document NAME --heading "TEXT" "the question"`. You stay
   its owner. Name the one document (a part of the task) the question is about
   and the headings to look at; give `--standalone` instead when nothing has to
   be read, as in `flume task ask ID human --for action --standalone "Please run
   npm login"`. Another document is another request. WHAT is one of
   `input` (a fact or thoughts), `decision` (a go or no-go, or a pick), `review`
   (findings), `validation` (does it do what was asked) or `action` (a step only
   they can do); any other short text works, or `<kind>-review`. When you are
   the one asked, give it back with `flume task return ID "result"`. Once the
   human has answered you, return the task for them, whoever owns it:
   `flume task return ID --consent "their words"`, before you write anything
   into the document. Do not ask them to run a command.
3. Record important conversations with the human as comments
   (`flume task comment ID`), quoting the human verbatim.
