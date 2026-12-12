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
---

## The ask

Capture flume's intent and provenance while flume is being built, under bridle, starting now. The human, 2026-12-12: "it's actually really critical to capture AS we're building. Even if the bridle-based workflow doesn't completely enforce it, we can make some basic updates to role prompts within flume-bridle."

## Design

Text only: one new project rule and one line in an existing one. Rules reach every role, so no role prompt changes.

### New rule: .bridle/rules/intent-as-we-build.md

Severity must, for the same roles as read-the-principles. It says:

- **Intent and provenance are written as part of the ticket, before any worker sees it.** Whoever writes the ticket with the human (the advisor, the aide or a designer) writes them. Workers never write or change either one.
- **Before designing**, the ticket's author reads `docs/intent/AREA.md` for each area the ticket touches, when there is one.
- **In the ticket's Design**, a subsection `### Intent` lists the items the change touches, adds, changes or goes against, by ID. When the ticket decides nothing lasting (most fixes), it says "none".
- **The human decides intent** (P8). New or changed items are drafted in full in the ticket (title, decision, why). On the human's explicit word, the author writes them to `docs/intent/AREA.md`, and the human's words and the ticket ID to `docs/provenance/AREA.md` under the same item ID, and commits them with the ticket. Only then is the ticket readied. An area with no file yet gets both files.
- **Intent may be ahead of the code**: an item can be in force before its ticket is built.
- **A worker reads the items its ticket lists** and builds to them. When the work shows that an item is wrong, missing or in the way, the worker stops and asks on the ticket; the author takes it to the human.
- **A requirement added or changed** names the items it checks on a line after its sentence: `*Intent*: i-XXXX`. None is allowed, for plain mechanics. This is the worker's, as part of the spec.
- **The manager** sends back a ticket with no `### Intent` before planning it, and checks in review that what was built holds to the listed items and that the branch changes nothing under docs/intent/ or docs/provenance/.
- **No backfilling**: write only what this ticket decides or touches.
- **Form**: as in docs/intent/workspaces.md and docs/provenance/workspaces.md. `## i-XXXX Title`, a short statement, then "Why:". Plain words, no CLI syntax or file formats. The ID is `i-` and four random hex digits not in docs/intent/.ids; append it there. IDs are never reused.

### Changed rule: read-the-principles

Add: read `docs/intent/AREA.md` for the areas your work touches (rule intent-as-we-build). Provenance is read only when you need to know how a decision was made, or are about to change it.

### Not in this ticket

- Any checker or command. By hand first.
- Writing intent for decisions already built.
- Tickets readied before this rule lands: they need no `### Intent`.
- The intent pack for other projects: that is made in the flume-dev workspace.

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the advisor, verbatim): "I do want to start writing intent and provenance here for flume; it's actually really critical to capture AS we're building. Even if the bridle-based workflow doesn't completely enforce it, we can make some basic updates to role prompts within flume-bridle. I think it's worth doing."

Earlier the same day the human had leaned the other way ("trying to add the intent work to bridle-flume will be duplicate effort that isn't reusable by other flume projects"). What is settled: the reusable workflow is the pack; here only the capture, as a rule.

The form and the rule's outline come from fl-srst, whose design the human approved on 2026-11-27 and which was never built past its first draft. Example of what the rule is for: the human's notes had decided that asking someone on a work item never changes its assignee; 0.27.0 (fl-jde4) shipped `flume task ask` changing it, and nobody was pointed to the earlier decision.

The human, 2026-12-12 (to the advisor, verbatim), changing the first design, in which the worker wrote the approved items in the same change as the code: "workers do not write intent or provenance; that is done for a task before it ever sees a worker" and "intent and provenance are written as part of the ticket".
