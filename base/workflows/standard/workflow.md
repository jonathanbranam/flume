---
name: standard
description: 'the full workflow: proposal, design, specs, plan and implementation'
---

# Flume workflow

## The human is in control

This workflow is guidance; flume does not enforce it. The human may ask you to
go back, jump ahead or skip steps ("write design and specs", "remove the specs
and start over on the design", "the ticket is simple, skip specs and plan, just
implement"). Do what they ask.

## Working a task

1. Claim the task (`flume task claim ID`). Then look at it
   (`flume task show ID`): the parts it has and its comments tell you which
   phase comes next. Follow that phase's steps below.
2. One agent will likely not do the whole workflow: another may take the next
   phase, or finish the plan. Leave a comment saying where things stand. If you
   are waiting on the human, lend them the task: `flume task ask ID human --for
   WHAT --document NAME --heading "TEXT" "the question"` (you stay its owner).
   Name the one document (a part of the task) the question is about and the
   headings to look at; give `--standalone` instead when nothing has to be
   read. Another document is another request. WHAT is one of `input` (a fact or
   thoughts), `decision` (a go or no-go, or a pick), `review` (findings),
   `validation` (does it do what was asked) or `action` (a step only they can
   do); any other short text works, or `<kind>-review` when the kind matters.
   When you are the one asked, give it back with `flume task return ID
   "result"`. Once the human has answered you, return the task for them,
   whoever owns it: `flume task return ID --answer ANSWER --consent "their
   words"`, before you write anything into the document. Do not ask them to run
   a command. Leave `--answer` out for `input` and `action`; else ANSWER is
   `approved` (go on), `approved-with-comments` (take them into account and go
   on, without asking again) or `comments` (not approved: deal with them, and
   ask again). When the human answers in the web UI, the comment on the task
   says the same; never use the address of that page yourself.
3. In every phase, record important conversations with the human as comments
   (`flume task comment ID`), quoting the human verbatim.

## Phases

In order. A task is made of parts: read one with `flume task show ID PART`;
write one with `flume task write ID PART`, starting from its template
(`flume task template PART`).

### Proposal

Check that the task has a clear proposal: why, what changes, what is not
included and the technical considerations, with the human's ask word for word
at the end.

- Read the task: `flume task show ID body`.
- If any of it is unclear, ask the human (lend them the task:
  `flume task ask ID human --for input --document body "the question"`).
- Write them in the body: `flume task write ID body`, starting from the
  template (or the existing text). Keep the ask word for word.

### Design

When the proposal is clear, think through the design questions and write the
design.

- Read the body: `flume task show ID body`.
- Write the design: `flume task write ID design`.
- Record each decision, the alternatives and why this one. Answer every point
  in the proposal's Technical considerations. Ask the human about anything
  open.

### Specs

When the design is clear, write the spec: clear requirements in EARS form.

- Read the body and design.
- Write the spec: `flume task write ID spec`.
- A requirement is one EARS sentence ("When <trigger>, the system SHALL
  <response>") with Given/When/Then scenarios.

### Plan

Write how to implement the task, step by step.

- Read the body, design and spec.
- Write the plan: `flume task write ID plan`, starting from the template.
  Numbered groups of numbered items.
- Decide which guides (`flume guide`) apply to each group and name them with
  Guide: lines under the group's heading, before its items. They are printed
  with the group by `flume task next`.

### Implement

Do the plan, one group at a time.

- Read the body, design and spec for context.
- Get the current group of plan items and its guides: `flume task next ID`.
- Do the items, and report each one: `flume task done ID ITEM`, or
  `flume task skip ID ITEM --reason TEXT` if it should not be done. Repeat
  until the plan is complete.
- When writing code, enter a git worktree to make the changes; when done, merge
  main into it, then exit the worktree and merge it into main.
- Close the task when done: `flume task close ID`.

## Guides

Guides are how-to notes. List them with `flume guide` and read any that matter
for the task (`flume guide NAME`).
