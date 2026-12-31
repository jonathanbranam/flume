---
id: fl-t7ny
title: light gets a design step; light and standard get a fuller proposal template with technical considerations
kind: feature
created: 2026-12-31
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-3x9c, fl-4k35]
resolved: 2026-12-31T16:11:50Z
---

## The ask

The proposal template of the `light` workflow holds only the ask, so agents invent their own sections, and `light` has no technical design step. Give `light` a design step, and give the proposals of `light` and `standard` a real structure, with a place for technical points the human already knows when writing the ticket.

## Design

Approved by the human, 2026-12-31. Text only: no command or check changes.

### light

- Steps: proposal, design, plan, code, land, each needing the one before it. `design` writes the document `design`.
- `templates/body.md` is the proposal template below. `templates/design.md` is new, below.
- instructions/proposal.md: write the proposal in the body from the ask, in terms of what someone using the result will see; keep the ask word for word at the end; put technical points in Technical considerations, not in What changes; ask the human about anything unclear.
- instructions/design.md: read the body; write how it will be built, as short as the change allows (a few lines for a small change); answer every point in Technical considerations; ask the human about anything open. The comment says the design is written and does not repeat it.
- instructions/plan.md: also says to read the body and the design first.
- workflow.md: its description says five steps, not four.

### standard

- Gets its own `templates/body.md`, the same proposal template. It stays text only, with its phases as they are.
- workflow.md: the Proposal phase names the new sections in place of "proposal, goal and scope", and keeps the ask word for word; the Design phase says to answer every point in Technical considerations.

### The proposal template (body.md, both workflows)

```markdown
# Proposal

## Why

<!-- The problem this solves, in a sentence or two. -->

## What changes

<!-- What someone using it will see or be able to do. Be specific. -->

## Not included

<!-- What someone might expect here, but is left out. -->

## Technical considerations

<!-- Constraints already known, and questions the design must answer. "None known" when there are none. -->

## Questions

<!-- What the human must decide, each with a suggestion. Leave out if there are none. -->

## Ask

<!-- The human's words, verbatim. -->
```

### The design template (light)

```markdown
# Design

## Approach

<!-- How it will be built. -->

## Decisions

<!-- Each decision, the alternatives and why this one. Answer every point in the proposal's Technical considerations. -->

## Risks

<!-- What could go wrong or is uncertain. Leave out if there is nothing to say. -->
```

### Assumptions

- The shared templates/body.md and templates/design.md do not change: `none` and the users' own workflows use them. A workspace that overlays the shared body.md no longer gets it in `standard`, as is already so in `light`; the changelog says so.
- A task of `light` that is at the proposal when flume is updated goes to design next. One already past it: check what happens to a task at plan, code or land whose design is not complete. It must be able to go on to the end; if it is sent to design afterwards, say so on the thread before building.

### Not in this ticket

Checking that the sections are filled in (fl-6765); waiting for the human's go after a step (fl-j6sy); other workflows, such as one for bug fixes.

---

## Intent

None. The human, 2026-12-31: what a shipped workflow looks like is not an intent of flume (words in the Discussion).

---

## Discussion (for reference, not authoritative)

Found on the first two tasks run with `light` in the trial workspace: both agents quoted the whole ask, then made up their own "Proposal" and "Questions" sections, and the proposal mixed what the app does with how it is built and hosted.

The human, 2026-12-31 (to the advisor):

> Okay, the template for the light proposal should include... I don't know. What does the template look like? I don't think it looks right at all. Have you looked at the OpenSpec proposal?

> Okay, does the light workflow have a design step at all? If not, I don't know. I think I always want a technical design step, even if it's done by the same agent. I think it's a distinct step from the proposal, and the proposal should always be, in my opinion, allowed to raise technical design questions or have a section for important technical considerations or things that the technical design needs to address (because that's kind of missing from OpenSpec). I always want it every single time.
>
> I don't have to go to design just to specify some specific technical constraints that I already know about when I'm writing the ticket.

The advisor suggested the shape above, with two intents: that every shipped workflow with steps has a design step, and that every proposal can carry technical points. The human turned both down and approved the change:

> No, we definitely are not going to have an intent about what a workflow looks like, so definitely not on the first one, and even the second one. Neither of these are intents that relate to Flume. These are intents that relate to the standard workflows we're shipping with Flume. If we want to have an intent file within Flume for those standard workflows, these could go there.
>
> Even still, I don't think either of these applies universally. Flume workflows should be able to do literally anything, and even our standard ones. For example, I think my bug fix or hot fix workflow is probably going to shove everything into the body and not even have a proposal at all in some cases. I don't think these are universally true.
>
> Ignoring that question, yes, let's update the light and standard workflows as you've suggested, but not with these intents.
