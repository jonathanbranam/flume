---
id: fl-9v4u
title: "Capture intent and provenance as flume is built: one rule"
kind: docs
created: 2026-12-12
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-srst, fl-acpm]
resolved: 2026-12-12T13:38:52Z
---

## The ask

Capture flume's intent and provenance while flume is being built, under bridle, starting now. The human, 2026-12-12: "it's actually really critical to capture AS we're building. Even if the bridle-based workflow doesn't completely enforce it, we can make some basic updates to role prompts within flume-bridle."

## Design

Text only: one new project rule and small changes to two existing ones. Rules reach every role, so no role prompt changes.

### New rule: .bridle/rules/intent-as-we-build.md

Severity must, for the same roles as read-the-principles. It says:

- **Intent and provenance are written as part of the ticket, before any worker sees it.** Whoever writes the ticket with the human (the advisor, the aide or a designer) writes them. Workers never decide or reword either one; they only copy them into docs/ as the last step (below).
- **Before designing**, the ticket's author reads `docs/intent/AREA.md` for each area the ticket touches, when there is one.
- **Each has its own section in the ticket**, after the Design and before the Discussion, set apart by a `---` line before and after it:
  - `## Intent`: the items the change touches or goes against, by ID, and each new or changed item in full (title, decision, why). "None" when the ticket decides nothing lasting (most fixes); then the other two sections are left out.
  - `## Provenance`: for each new or changed item, under its ID: the human's words verbatim, the date, and what was rejected.
  - `## Acceptance tests`: for each item listed, how we will know it holds: the behaviour a test must show, or a short written check where no test can judge it.
- **An acceptance test says what flume does, never how.** It is written from the point of view of someone using flume, in their words, and uses only what can be seen from outside: commands and their output, files, the API, the UI. It names no code, module, library or internal state, so it would still pass, unchanged, against a flume rewritten in another language. Tests of internals are useful, but they are not acceptance tests.
- **The human decides intent** (P8). A ticket with new or changed items is readied only on the human's explicit word on them.
- **docs/ is updated when the ticket is completed, in the same branch as the work.** As its last step the worker copies the new and changed items from the ticket, word for word, to `docs/intent/AREA.md`, and their provenance, with the ticket ID, to `docs/provenance/AREA.md`. A changed item replaces the old one in the intent file; its older provenance stays. An area with no file yet gets both files.
- **So a new item reaches docs/intent/ on main together with the work that builds it.** Approved intent that is not built yet is in its open ticket.
- **A worker reads the items its ticket lists** and builds to them, and makes the acceptance tests real as scenarios in the specs, with tests. When the work shows that an item is wrong, missing or in the way, the worker stops and asks on the ticket; the author takes it to the human.
- **A requirement added or changed** names the items it checks on a line after its sentence: `*Intent*: i-XXXX`. None is allowed, for plain mechanics. This is the worker's, as part of the spec.
- **The manager** sends back a ticket with no `## Intent` before planning it, and checks in review that each acceptance test is there, passes and says what, not how, and that the branch's changes under docs/intent/ and docs/provenance/ are exactly the ticket's items, word for word. It does not land the branch without them.
- **No backfilling**: write only what this ticket decides or touches.
- **Form**: as in docs/intent/workspaces.md and docs/provenance/workspaces.md. `## i-XXXX Title`, a short statement, then "Why:". Plain words, no CLI syntax or file formats. The ID is `i-` and four random hex digits not in docs/intent/.ids, chosen when the ticket is written; the worker appends it there with the copy. IDs are never reused.

### Changed rule: read-the-principles

Add: read `docs/intent/AREA.md` for the areas your work touches (rule intent-as-we-build). Provenance is read only when you need to know how a decision was made, or are about to change it.

### Changed rule: ticket-layout

The body's sections become, in order: The ask, Design, Intent, Provenance, Acceptance tests, Discussion, with `---` lines around the three new ones. What each holds is in rule intent-as-we-build.

### Not in this ticket

- Any checker or command. By hand first.
- Writing intent for decisions already built.
- Tickets readied before this rule lands: they need no `## Intent`.
- The intent pack for other projects: that is made in the flume-dev workspace.

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the advisor, verbatim): "I do want to start writing intent and provenance here for flume; it's actually really critical to capture AS we're building. Even if the bridle-based workflow doesn't completely enforce it, we can make some basic updates to role prompts within flume-bridle. I think it's worth doing."

Earlier the same day the human had leaned the other way ("trying to add the intent work to bridle-flume will be duplicate effort that isn't reusable by other flume projects"). What is settled: the reusable workflow is the pack; here only the capture, as a rule.

The form and the rule's outline come from fl-srst, whose design the human approved on 2026-11-27 and which was never built past its first draft. Example of what the rule is for: the human's notes had decided that asking someone on a work item never changes its assignee; 0.27.0 (fl-jde4) shipped `flume task ask` changing it, and nobody was pointed to the earlier decision.

The human, 2026-12-12 (to the advisor, verbatim), changing the first design, in which the worker wrote the approved items in the same change as the code: "workers do not write intent or provenance; that is done for a task before it ever sees a worker" and "intent and provenance are written as part of the ticket".

The human, 2026-12-12 (to the advisor, verbatim): "intent, provenance, evaluations, etc should be either in the ticket text separated clearly with markdown HR --- sections or in bridle file parts". Sections were chosen: bridle's file parts are its version 2 tickets, whose stages are fixed (none for intent or provenance), start designer agents, and whose trial is unfinished (br-ewk8).

The human, 2026-12-12 (to the advisor, verbatim), on what happens to the intent after the ticket is done: "What should happen is that we have all of the intent documented in something like docs/intent docs/provenance, etc. and those files are updated when the task is complete; either the worker does it or the manager." Before this, the design had the author copy the items to docs/ when the human approved them. The advisor chose the worker over the manager: the copy then lands in the same merge as the code, and the manager checks it against the ticket.

The human, 2026-12-12 (to the advisor, verbatim), on the word "evaluations", which this design used until then: "I do prefer acceptance tests, I think, over evaluations. Is there any other term? I think David Farley has me convinced. We do need to be clear about what acceptance tests are and that they should be as system-agnostic as possible."
