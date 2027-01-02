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
   `flume task return ID --answer ANSWER --consent "their words"`, before you
   write anything into the document. Do not ask them to run a command.
   Leave `--answer` out for `input` and `action`; else ANSWER is
   `approved` (go on), `approved-with-comments` (take them into account and go
   on, without asking again) or `comments` (not approved: deal with them, and
   ask again). When the human answers in the web UI, the comment on the task
   says the same; never use the address of that page yourself.
3. Record important conversations with the human as comments
   (`flume task comment ID`), quoting the human verbatim.
