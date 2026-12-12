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

- **Before designing**, read `docs/intent/AREA.md` for each area the ticket touches, when there is one.
- **In the ticket's Design**, a subsection `### Intent` lists: the items the change touches (by ID); any new or changed item, in full (title, decision, why); and any item the change goes against. When the ticket decides nothing lasting (most fixes), it says "none".
- **The human decides intent** (P8). A new, changed or contradicted item waits for the human's explicit word before the build. Approving a ticket whose Design shows the item's text is that word.
- **In the same change as the code**, the worker writes the approved items to `docs/intent/AREA.md`, and the human's words and the ticket ID to `docs/provenance/AREA.md`, under the same item ID. An area with no file yet gets both files.
- **A requirement added or changed** names the items it checks on a line after its sentence: `*Intent*: i-XXXX`. None is allowed, for plain mechanics.
- **The manager's review** checks that what landed matches the ticket's `### Intent`.
- **No backfilling**: write only what this ticket decides or touches.
- **Form**: as in docs/intent/workspaces.md and docs/provenance/workspaces.md. `## i-XXXX Title`, a short statement, then "Why:". Plain words, no CLI syntax or file formats. The ID is `i-` and four random hex digits not in docs/intent/.ids; append it there. IDs are never reused.

### Changed rule: read-the-principles

Add: read `docs/intent/AREA.md` for the areas your work touches (rule intent-as-we-build). Provenance is read only when you need to know how a decision was made, or are about to change it.

### Not in this ticket

- Any checker or command. By hand first.
- Writing intent for decisions already built.
- The intent pack for other projects: that is made in the flume-dev workspace.

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the advisor, verbatim): "I do want to start writing intent and provenance here for flume; it's actually really critical to capture AS we're building. Even if the bridle-based workflow doesn't completely enforce it, we can make some basic updates to role prompts within flume-bridle. I think it's worth doing."

Earlier the same day the human had leaned the other way ("trying to add the intent work to bridle-flume will be duplicate effort that isn't reusable by other flume projects"). What is settled: the reusable workflow is the pack; here only the capture, as a rule.

The form and the rule's outline come from fl-srst, whose design the human approved on 2026-11-27 and which was never built past its first draft. Example of what the rule is for: the human's notes had decided that asking someone on a work item never changes its assignee; 0.27.0 (fl-jde4) shipped `flume task ask` changing it, and nobody was pointed to the earlier decision.
