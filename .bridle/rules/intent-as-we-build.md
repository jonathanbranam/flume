---
id: intent-as-we-build
severity: must
roles: [orchestrator, project-manager, manager, worker, reviewer, planner, prototyper, designer, document-reviewer, advisor, aide]
---
Flume's intent and provenance are captured as flume is built. This rule says how:

- **Intent and provenance are written as part of the ticket, before any worker sees it.** Whoever
  writes the ticket with the human (the advisor, the aide or a designer) writes them. Workers never
  decide or reword either one; they only copy them into docs/ as the last step (below).
- **Before designing**, the ticket's author reads `docs/intent/AREA.md` for each area the ticket
  touches, when there is one.
- **Each has its own section in the ticket**, after the Design and before the Discussion, set apart
  by a `---` line before and after it:
  - `## Intent`: the items the change touches or goes against, by ID, and each new or changed item
    in full (title, decision, why). "None" when the ticket decides nothing lasting (most fixes);
    then the other two sections are left out.
  - `## Provenance`: for each new or changed item, under its ID: the human's words verbatim, the
    date, and what was rejected.
  - `## Acceptance tests`: for each item listed, how we will know it holds: the behaviour a test
    must show, or a short written check where no test can judge it.
- **An acceptance test says what flume does, never how.** It is written from the point of view of
  someone using flume, in their words, and uses only what can be seen from outside: commands and
  their output, files, the API, the UI. It names no code, module, library or internal state, so it
  would still pass, unchanged, against a flume rewritten in another language. Tests of internals
  are useful, but they are not acceptance tests.
- **The human decides intent** (P8). A ticket with new or changed items is readied only on the
  human's explicit word on them.
- **docs/ is updated when the ticket is completed, in the same branch as the work.** As its last
  step the worker copies the new and changed items from the ticket, word for word, to
  `docs/intent/AREA.md`, and their provenance, with the ticket ID, to `docs/provenance/AREA.md`. A
  changed item replaces the old one in the intent file; its older provenance stays. An area with no
  file yet gets both files.
- **So a new item reaches docs/intent/ on main together with the work that builds it.** Approved
  intent that is not built yet is in its open ticket.
- **A worker reads the items its ticket lists** and builds to them, and makes the acceptance tests
  real as scenarios in the specs, with tests. When the work shows that an item is wrong, missing or
  in the way, the worker stops and asks on the ticket; the author takes it to the human.
- **A requirement added or changed** names the items it checks on a line after its sentence:
  `*Intent*: i-XXXX`. None is allowed, for plain mechanics. This is the worker's, as part of the
  spec.
- **The manager** sends back a ticket with no `## Intent` before planning it, and checks in review
  that each acceptance test is there, passes and says what, not how, and that the branch's changes
  under docs/intent/ and docs/provenance/ are exactly the ticket's items, word for word. It does not
  land the branch
  without them.
- **No backfilling**: write only what this ticket decides or touches.
- **Form**: as in docs/intent/workspaces.md and docs/provenance/workspaces.md. `## i-XXXX Title`, a
  short statement, then "Why:". Plain words, no CLI syntax or file formats. The ID is `i-` and four
  random hex digits, made when the ticket is written with the command in the flume workflow's
  instructions for the intent step. There is no list of IDs to add it to. IDs are never reused.

Tickets readied before this rule landed need no `## Intent` section.

Why: the human, 2026-12-12 (via advisor, verbatim): "it's actually really critical to capture AS
we're building. Even if the bridle-based workflow doesn't completely enforce it, we can make some
basic updates to role prompts within flume-bridle." And: "workers do not write intent or
provenance; that is done for a task before it ever sees a worker" and "intent and provenance are
written as part of the ticket". (ticket fl-9v4u)
