---
id: fl-4k35
title: "Workflow as config: steps, instructions, parts, gates and kinds declared per workflow, reintroduced one step at a time"
kind: arch-revision
created: 2026-11-25
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-94yx]
related: [fl-94yx, fl-h8ty, fl-mv4r, fl-vpvk, fl-apm6, fl-z6gj]
resolved: 2026-12-31T16:28:02Z
---

## The ask

Flume ships several workflows, and a user can fully override any part of the workflow system and
replace it with their own, the way OpenSpec's schemas work: a workflow declares its steps, each
with its instructions, template and dependencies. A workspace and a project have one default
workflow; a project maps ticket kinds to workflows (one default for every kind, a specific one for
specific kinds); a ticket can choose a different workflow. fl-94yx removes the rigid built-in
phases first; this ticket brings workflow back as config, slowly, carefully, one step at a time.

## Design

Built in parts, one child ticket each, each used before the next is designed (the human, 2026-12-30: "yes, that order
works"; it replaces the five steps of November):

1. **fl-3x9c** Steps: the workflow folder, instructions and templates per step, complete or sent back with a comment,
   branches. One agent does every step.
2. **fl-6765** Checks: required documents, the template check, the human's override.
3. **fl-j6sy** The human: reviews and optional steps per task, handing over partway.
4. **fl-4kck** Roles: who does a step and with which model, agents made ready, the list of what to start, fresh agents.
5. **fl-25q3** Handoff: flume starts or notifies the next agent. Needs notifications.
6. **fl-h8ty** A workflow per kind and per task. Can move earlier; it needs only part 1.

**Guides and steps** (open): whether guides attach to steps again (they were pushed to phases
before fl-94yx) and how they relate to the plan's Guide: lines. Guides need revisiting here as
a whole. Taken out before this step (fl-up3r): the guide's optional stage field (front matter,
the stage attribute in guide elements, the stage column of flume guide, stage in the JSON),
because it was a leftover of the phases and had no defined meaning. If guides attach to steps,
this is where something like it comes back, designed.

### Architecture (draft, 2026-12-30; not agreed yet)

How the intent below is met; kept apart from it. Agreed with the human so far: a step's instructions and its template
are separate files, so either can be copied or overridden by itself, and a workflow has a folder. Proposed by the
advisor:

```
workflows/feature/
  workflow.yaml            name, description, the steps, what each needs and writes
  instructions/STEP.md     one for each step
  templates/DOCUMENT.md    one for each document a step writes
```

- The steps are a graph. `needs` names the immediate prior steps; a step without it can start at once. OpenSpec's flow:

  ```yaml
  steps:
    proposal: { writes: [body] }
    design:   { needs: [proposal], writes: [design] }
    specs:    { needs: [proposal], writes: [spec] }
    tasks:    { needs: [design, specs], writes: [plan] }
    apply:    { needs: [tasks] }
  ```

- A task is at one step, with one assignee, as today; it also records which steps are complete. The command that completes a
  step takes an option naming the next one (the human, 2026-12-30). Without it, flume takes the first step in the file
  that can start and is not complete (the advisor's proposal).
- When a step is sent back, the steps that depend on it, directly or not, are to be done again; a branch that does not
  depend on it stays as it is (approved by the human with fl-3x9c, 2026-12-30).
- Proposed, not agreed: an optional step that is switched off is passed over: what needs it then needs the steps it
  needed.
- A workspace's or project's workflows/feature/ holds only the files it overrides. A file that is not there comes from
  the layer below.
- Instructions and templates layer as every flume document does: merged by heading, with the same tags, and
  `@replace` on the H1 for a file that stands alone. A copied file whose headings do not fit is an error that says how
  to fix it. No special rule for workflow files (the human, 2026-12-30).
- workflow.yaml layers key by key, as the workflows setting in flume.yaml does: a project's `steps` replaces the
  workspace's whole list, and a key it leaves out comes from the layer below (the advisor's assumption, not confirmed).

- Bringing in an agent (i-9457): flume stages it with the step's role and model, assigns it the task, then starts it, in
  that order (the human, 2026-12-30). Today flume agent start assigns the task after starting.
- A running agent that flume cannot notify: the task is assigned back to it, and flume shows the human the agent, the task
  and a short line to type to it. A first answer; the human is not sure yet that it is the right one.
- Which agent (agreed with the human, 2026-12-30): sent back, the one that last did that step, or as going forward when it
  is gone; going forward, one with the step's role.
- A task lent to the human partway through a step (i-2a28) records its step, so that work can go on when the agent that
  lent it has been shut down (the human, 2026-12-30).

- The shipped feature workflow starts with a proposal step, always (the human, 2026-12-30: "a proposal should always be
  first"): the user story, with how it works, what it is for, the scope, the business use case, and any important
  technical details known in advance, staying out of design. It is what the shipped workflow does, not a rule of
  flume's (i-2c86).
- The proposal is written in the task's body. Every workflow has its own body template, overridable like its other files,
  with flume's default body template for a workflow that has none (the human, 2026-12-30: "definitely every workflow
  should have its own body template"). A kind gets its own through its workflow (i-0818). The human would make it a separate file if the body is a problem.

Not in this ticket: several steps of one task running at once. The human, 2026-12-30: "The only parallel execution that I
would expect in the future would be to run multiple reviews at once. But let's not implement or define that for now."

Open, to settle in step 1 or later: whether users can configure plans (the plan form stays as
flume defines it for now); the workflow file's format (YAML like OpenSpec's schema.yaml, or
Markdown); the model is docs/research/openspec.md.

---

## Intent

**Approved by the human, 2026-12-30:** i-2c86, i-891f (with "if any"), i-77c8, i-0818, i-1b83, i-bab1, i-2d0b, i-b805,
i-dbb9, i-3ef3, i-0618, i-2a28, i-c8a1, i-c49f, i-dd12, i-5981, i-91b1 and i-9457: all of the items below. The words are in
the Discussion. New area: workflows. Builds on i-6c44
(choosing a workflow is apart from writing one), which stays as it is.

### i-2c86 The workflow belongs to the user

Flume ships several workflows. A workspace or a project can change any part of one, or replace it with its own.
Flume does not assume which steps a workflow has.

Why: the built-in phases worked but were too rigid. Projects and tasks differ, so one fixed way of working
cannot fit them all.

### i-891f A workflow declares its steps

A workflow says what its steps are and, for each step, the instructions the agent gets, the documents it must
write, if any, the template for each, and the steps it depends on. An agent is told what its current step asks for.

Why: flume can only guide an agent through a workflow, or check it, when the workflow says what its steps are.

### i-91b1 A workflow can branch

A workflow may contain branches and parallel sections. Each step in the workflow says which steps immediately before it
must be completed for it to start. A task is still at one step at a time, with one agent. Where more than one step could
come next, whoever completes a step, the human or an agent, can choose which; when they do not, flume chooses. The
others are done after it, before any step that needs them.

Why: some steps do not depend on each other, such as the design and the specs, which both need only the proposal, so
their order should be free. One step at a time keeps it clear where a task is and who has it.

### i-77c8 Flume enforces what the workflow asks it to, and no more

A workflow can have flume stop an agent from moving on until a step's conditions are met. Where the workflow
does not ask for that, flume does not stop anyone. The human can always override.

Why: enforcement should not depend on an agent following written instructions, and it is the user's choice (P2, P3).

### i-0818 A task's kind chooses its workflow, and a task can choose another

A project has one default workflow for every kind of task, and can name a different one for a kind. A single task
can use a different workflow from the one its kind gives.

Why: a research task, a docs update, a bug fix and a new feature do not need the same steps.

### i-1b83 A task can hold documents its workflow does not ask for

An agent or the human can add any document to a task, beside the ones the workflow requires.

Why: a workflow cannot foresee everything a task will need to record.

### i-bab1 Work can go back to an earlier step

A step can send the task back to any earlier step, as when a code review asks for the code to be revised. The two
steps can repeat, one after the other, until the later one is satisfied.

Why: a review is only useful if what it finds is fixed and looked at again; work does not only move forward.

### i-2d0b A step ends as complete or sent back

A step ends in one of two ways, in every workflow: complete, and the task moves on; or sent back, and the task goes to
an earlier step. When a step is complete, flume works out what comes next; the agent does not need to know.

Why: two outcomes fit every step, so neither flume nor a workflow's author has to list more. Words such as accepted and
rejected are about reviews, and leave unclear whether the review or the work was rejected.

### i-b805 An agent says what it did when it finishes a step

An agent that ends a step says briefly what was done, in the same action; without that the step does not end. This
holds in every workflow: it is the one thing flume itself asks for (compare i-77c8). Flume keeps it as a dated comment
on the task, and itself puts at the top which step ended, whether it was complete or sent back, and the step the task
is at next. Where the step wrote a document, the agent says it is written and does not repeat it.

Why: whoever opens the task can follow how it moved from step to step in one place, the comments, without reading the
history or every document. Flume writes the part it knows, so the agent cannot get it wrong.

### i-dbb9 Discussion of a task is kept on the task

What agents say to each other, or to the human, about a task is written on the task: as a comment, or as one of the
task's documents, such as a review. A message may tell someone to look at the task, but does not carry the
discussion itself.

Why: a message between agents is lost and is not in the task's history, so nobody can later see what was discussed
or why the work changed.

### i-9457 Flume hands a task to whoever does its next step

When a task moves to a step that someone else does, forwards or back, flume brings them in. The agent that ended the
step does not have to tell anyone. How far flume goes depends on two things the user can switch on, each by itself:

- **Managing agents and notifications both on**: flume notifies the agent when the right one is already running, and
  otherwise starts one, with the task already assigned to it.
- **Only managing agents on**: flume starts an agent. When the right one is still running, flume cannot reach it, so the
  human is shown that it has a task waiting (i-5981).
- **Only notifications on**: flume notifies the right agent when it is running. When none is, flume gets an agent ready
  and the human starts it (i-5981).
- **Both off**: flume gets an agent ready and the human starts it (i-5981).

Why: work should not stall because an agent forgot to message another.

### i-0618 A step says who does it

A step names the role that does it, and can name the model to use. The role can be the human: such a step, for example
trying the change on their phone, waits for the human, who ends it as any other step. (The human looking over what a
step produced is not a step of its own: i-c49f.) A step that names no role is done by the
default role.

Why: the steps of one workflow need different agents, and some need the human.

### i-2a28 An agent can hand a task to the human partway through a step

An agent can hand the task to the human at any point in any workflow, saying what it needs. The task stays at its step,
and when the human gives it back the work goes on from there.

Why: an agent cannot always finish a step alone, and no workflow can foresee when.

### i-c8a1 Flume decides whether a step gets a fresh agent (to be worked out)

Flume decides whether a step is done by an agent started fresh or by one that carries on with what it already knows. A
fresh agent is the default. An agent is reused when a task goes back and forth between two agents, as in a review.
A workflow can say otherwise, for one step or for all of them: in a light workflow one agent goes through every step,
and flume gives it the next step as soon as it finishes one.

Why: almost every step is done better by an agent with nothing else in its context. The exceptions are work sent back to
the agent that did it, and small tasks that need little context or specialization, where a new agent for every step is a
burden.

### i-c49f The human chooses, for each task, which steps they review

The human can add their review to any step, or remove it, for a particular task, without changing the workflow. When the agent has
finished such a step, the task goes to the human, and the step is complete only when they say so; if they do not, the
same step goes on with what they said. A workflow can say which steps are reviewed unless the task says otherwise. Only
the human can take their review off a step.

Why: how closely the human wants to look depends on the task, not on its kind. A review by the human is something added
to a step, not work of its own, so it should not need another step or another workflow.

### i-dd12 A workflow can have optional steps, switched on for each task

A workflow can mark a step as optional, such as a security review, and each task says whether it is done.

Why: one workflow should serve all of the human's normal features. A workflow for every combination of options would
mean hundreds of them.

### i-5981 Where flume may not start agents, it gets them ready and tells the human

When a task needs an agent that flume may not start, flume gets the agent ready, with its role, model, instructions and
the task assigned to it. The human can see at any time, in one place, which agents are waiting to be started and
exactly what to type for each, and which running agents have a task waiting for them.

Why: at work flume may not start agents. The human does it by hand, and today a coordinator agent has to prepare each
one, ask the human and follow the work through messages.

### i-3ef3 Flume checks that a document follows its template

When an agent or the human finishes a step, flume itself, not an agent, checks each document the step wrote against its
template, whoever did the step.
Every section of the template must be there and have something in it; a section that is not needed stays, and says why
it is not needed. More sections are allowed. A document that does not pass does not finish the step: whoever
finished it is told what is missing. The workflow says whether the check is made (i-77c8); the ones flume ships do.

Why: a section that was left out looks the same as one that was forgotten. A check in code is made every time, the same
way, and does not depend on an agent remembering or judging it.

---

## Provenance

### i-2c86

- The human, 2026-11-25 (to the advisor): "flume ships several workflows, but the user can fully override any part
  of the workflow system and replace it with their own. That means that flume cannot make strong assumptions about
  the workflow itself."
- Same day, on the built-in phases: "The solution as-built is not incorrect, it is just too rigid."
- Rejected: phases fixed in flume (removed by fl-94yx).

### i-891f

- The human, 2026-11-25 (to the advisor): "openspec has a standard workflow driven by its artifacts which declare
  their instructions, templates, and dependencies, but all of which can be replaced by a different "scheme"".
- The human, 2026-12-30 (to the advisor): "our workflow steps may or may not produce an artifact".
- 2026-11-25: "in the future, valid phases will be configured per workflow" and "The workflow-as-config would list
  the required parts and templates".

### i-91b1

- The human, 2026-12-30 (to the advisor): "the workflow is not a linear sequence, some steps can go in parallel. OpenSpec
  specifically allows this and we should too so the design of the yaml flow needs to be different. Add an intent first:
  A workflow may contain branches and parallel sections. Each step in the workflow specifies which immediate prior step
  must be completed for it to execute." With OpenSpec's flow as the example: proposal; design and specs, each depending
  on proposal; tasks, on design and specs; apply, on tasks.
- Same day, on the advisor's draft: "a task can only be in one state at a time, with one agent, but the human or previous
  agent can choose which step is next for a branch. If not specified, flume advances. This means when a step is marked
  "completed" since a branch is possible, that command should allow an option to choose which step to do next."
- The why is the advisor's wording, for the human to confirm.
- Rejected: a task at several steps at once, with an agent on each (the advisor's reading of the first request); steps as an ordered list, each depending on the one before it (the advisor's draft).

### i-77c8

- The human, 2026-11-25 (to the advisor): "forward gate will definitely be re-introduced, through configuration".

### i-0818

- The human, 2026-11-19 (to the advisor, dictated; fl-h8ty): "By default, there's a default workflow for all
  tickets, but if there's an override for a specific kind, we would use that workflow."
- The human, 2026-11-25 (to the advisor): "There is one default "scheme" (our workflow) for a workspace + project
  and then each ticket can choose a different workflow. In flume also I would allow a map from kind to workflow".

### i-1b83

- The human, 2026-11-25 (to the advisor): "even in destination state, a user of flume can create adhoc task parts."

### i-bab1

- The human, 2026-12-30 (to the advisor): "the workflow steps can also move backwards. An agent, a code review step, can
  trigger another step to go back to write the code or revise the code, and those two steps can operate in a loop."
- Same day: "initially, we would just leave it open: any previous state it can be sent back to."
- Rejected for now: a workflow limiting which steps a task may be sent back to.

### i-2d0b

- The human, 2026-12-30 (to the advisor): "I don't want Flume to have to enumerate all the possible states, and I'm not
  sure I want to leave that to the workflow authors either." And: "there's one official state, official outcome, that
  says this step passed and we're moving on in the workflow, and then a different outcome that says this step is not
  moving on in the workflow. Instead, it's moving somewhere else." And: "I want to avoid accepted and rejected, I
  think, because that's about reviews, and it gets kind of confusing." And, choosing two outcomes: "Let's go with A for
  now".
- Same day: "I don't want the agent to have to know what step is next."
- Same day, making this an intent of its own: "B805 covers two different intents. It covers both how a step ends and
  the intent in the title".
- Rejected: outcomes named by each workflow; accepted and rejected as outcomes.

### i-b805

- The human, 2026-12-30 (to the advisor): "when an agent has completed a workflow step, it should always add a comment
  explaining what was done and the step that it's finished, giving a timestamp to that and a short description. In
  some cases, a workflow like for planning might write a plan, so the agent should not reproduce the plan in the
  comment, but it should indicate the plan has been written and is moving on to implementation, or something along
  those lines."
- Same day: "When the agent marks a step complete, rejected, returned for review, or whatever, that should require a
  comment." and "If we do that, then the comment is always required and always added automatically."
- Same day, on the next step, first: "I'm actually not sure on that last comment: if the agent comment should indicate
  what it's moving on to next. That maybe is something that does not need to be written there, unless the agent is
  specifically sending it back to an earlier step." Then: "I'd like Flume itself to insert text into the comment
  explaining that it was accepted or sent back, and the step that was next. I don't want the agent to have to know what
  step is next. That's the main reason I don't want the agent to enter that, but I'd like Flume to have it in the
  comment, maybe at the top. I know that information is also captured in the log file, but I want to be able to see it
  in one place, in the comment."
- Rejected: the agent writing which step is next; a separate comment the agent has to remember to add; requiring it only
  where the workflow asks.

### i-dbb9

- The human, 2026-12-30 (to the advisor): "when two agents are communicating about a task, or when an agent is
  communicating with the user about a task, they should do that through comments and not through messaging, so that
  there's a trail of the discussion that's happened."
- Same message: "Instead of the review agent sending the results of the review back in a flume, like an agent
  message, they should go either on a comment or on a document that's part of the task. Either way, perhaps reviews
  may be their own document type, and that's perfectly acceptable. What we want to avoid is having agents send
  messages to each other that are then lost and not tracked in the task history."
- Rejected: review results sent as a message between agents.
- That a message may still point someone to the task is the advisor's addition, for the human to confirm.

### i-9457

- The human, 2026-12-30 (to the advisor): "If the task is sent back to a previous step and that needs to invoke another
  agent, that should do one of two things: It should start that agent. If it's running and ready, you know how we
  determine which agent it goes to is TBD for this, but if the agent's ready and running, the system should send a
  notification to the agent that the task has been sent to it. This is the same for going forwards or backwards. I want
  to limit our dependence on agents remembering to message each other. The system, as long as notifications are working
  and enabled, should handle this."
- Rejected: relying on the agent that ends a step to message the next one.
- Same day, on the first draft: "we're going to have to work on this somehow and on what the correct behavior is if
  agent management is on or off." And: "We need to break down what happens in each of those situations with the intent."
  And: "If agent management is on, I think it's pretty direct. It starts an agent and sends it the task." And: "I think
  Flume should also assign the task to the agent before it is started".
- The four cases, beyond managing agents being on, are the advisor's proposal.
- Same day, on a running agent that flume cannot notify: "yes I think there is something needed here and I'm not exactly
  sure the resolution. In practice, yes, I'll leave that agent running and I want to return the task to the running
  again. I can easily type a message to the agent and that is what I'd do".
- Rejected: starting another agent while the right one is still running.

### i-0618

- The human, 2026-12-30 (to the advisor): "The step needs a role, and not one of those roles can be human or something
  along those lines to indicate it comes to me. With no role, we should have a default role that gets picked up."
  (Dictated; read as "and one of those roles can be human".) And: "The model needs to go in the workflow as well."
- Same message: "The workflow that requires human intervention: yes, that's correct, so we can have a step called "human
  design review requires a human"."

### i-2a28

- The human, 2026-12-30 (to the advisor), agreeing to the advisor's proposal: "An agent needs to be partway through a
  step. I agree. The agent could choose to end this step and assign it to me if they want to, but at any rate, the task
  should remember which step it came from and where to go back to."

### i-c8a1

- The human, 2026-12-30 (to the advisor): "I think we should have an intent here that's like a TBD intent, but Flume
  itself will determine how fresh an agent needs to be." And: "for now, we can just set some project-wide or
  workspace-wide settings. That should eventually come from the work flow. I don't know. Maybe we put in a workflow now
  with a default. That would probably be fine. Say, a code-writing agent should always be started fresh." And: "Frankly,
  almost every agent I would want to start fresh. The only times I really want to reuse an agent are when we're sending
  things back and forth between two agents."
- Same day, on light workflows: "is there a way to have a light workflow where we go through all these steps with the same
  agent? That's something I do a lot. I don't want to have the burden of always starting a new agent for every step if
  I'm doing a very light workflow that doesn't need that much context or specialization."

### i-c49f

- The human, 2026-12-30 (to the advisor): "individually for each task and for each step, I want to decide whether it
  needs a human review or not. That should be something we can toggle on and off on each task." And: "I feel like a human
  review is something we add to a step, and it's not a separate step."
- Changes what was agreed earlier the same day, a step of its own for a human design review.
- Same day, approving it: "clarify: the human can add or remove their review for a particular task". Only the human can
  take their review off: the advisor's addition, approved with the rest.

### i-dd12

- The human, 2026-12-30 (to the advisor): "security review is something that may or may not be needed on every task, so
  that's where I'm not sure about the workflows. I don't want to have a bunch of different workflows with all these
  options. There would be hundreds of them, but I could have a normal feature workflow and then a feature that has
  security implications. That would be fine, and then a bug fix workflow."
- Optional steps are the advisor's proposal, instead of a second feature workflow.

### i-5981

- The human, 2026-12-30 (to the advisor): "What I'm doing at work, because these are both off, is that I have a
  coordinator agent (that is what I'm calling it). That agent handles all the task staging, and it asks me to start the
  agents." And: "The way completion works without notifications is through messaging."
- Same message: "At any point where Flume would need to start a new agent but agent management is off, this should
  somehow, ideally, notify me." And: "A simple approach there would be a CLI command with Flume that tells me the human
  who's doing agent management, which agents need started, and they should already be pre-staged. We should always use
  that staging capability with Flume."

### i-3ef3

- The human, 2026-12-30 (to the advisor): "we want to ensure that the documents that are written have at least the same
  headings as the template. In the resulting document, if a section isn't needed, it needs to be included and then
  explained why it's not needed, and not simply removed." And: "I want this linting or checking step to not be an agent.
  It should be in code, just an enforced step by Flume. If the document doesn't pass the template (this linting check),
  then it's sent back to the agent."
- Same day, agreeing that each step is checked as it ends, that empty sections do not pass and that the workflow
  switches the check on: "It should be at the end of every step immediately, just like you have recorded it." And: "Empty
  sections don't pass, and it has to replace the template's text as well." And: "I agree with those three choices."
- Same day: "clarify: "an agent or human finishes a step" - the document is linted at the step transition regardless of who
  owned the step".
- Rejected: an agent making the check.

---

## Acceptance tests

Drafted by the advisor, for the human's review. Several per intent, each with a name; their IDs wait for fl-b3zk.

**i-2c86**
- *Own workflow*: a project with a workflow of its own, with steps flume does not ship, has its tasks go through those steps.
- *Changed part*: a project changes one part of a shipped workflow; its agents get the changed part, and another
  project's agents get the shipped one.

**i-891f**
- *Current step*: an agent asking what to do on a task gets the instructions of the task's current step, with the
  documents to write and their templates.
- *Step with no document*: a step that names no document can be finished without writing one.
- *Unknown step*: moving a task to a step its workflow does not have is refused, and the message lists the steps.

**i-91b1**
- *Chosen next*: when the proposal is complete, whoever completes it chooses specs; the task is at specs, and at no other
  step.
- *Not chosen*: the same with no choice made; the task is at design or specs, the same one every time.
- *Both get done*: after specs is complete, the task goes to design, and only then to tasks.
- *Not ready*: choosing a step whose prior steps are not all complete is refused, and the message lists the steps that can
  be chosen.
- *Waits for both*: a step that needs design and specs cannot start when only one is complete, and flume says which it
  waits for.
- *Bad workflow*: flume's check reports a step that needs one the workflow does not have, and steps that wait for each
  other in a circle.

**i-77c8**
- *Gate holds*: where the workflow asks for it, an agent moving on before a step's conditions are met is refused and
  told what is missing.
- *No gate*: the same move in a workflow that does not ask for it goes through.
- *Human override*: the human makes the refused move, and it goes through.

**i-0818**
- *Default*: a task of a kind with no workflow of its own gets the project's default.
- *By kind*: a task of a kind that has its own workflow gets that one.
- *By task*: a task that names another workflow follows it, whatever its kind.

**i-1b83**
- *Extra document*: a document the workflow does not name can be added to a task and read back, and stops nothing.

**i-bab1**
- *Sent back*: a review step sends a task back to the coding step; the task shows the coding step as current, and the
  agent gets that step's instructions.
- *Any earlier step*: a task can be sent back to each of the steps before the current one, not only the last.
- *Round again*: the task goes from coding to review and back more than once, and its history shows each time.

**i-2d0b**
- *Complete moves on*: an agent marks a step complete without naming another step; the task is at the next step of its
  workflow.
- *Only two outcomes*: any other outcome is refused, and the message names the two.

**i-b805**
- *Step comment*: after an agent ends a step, the task has one new comment with the time, the agent and the agent's
  description, with no other command run.
- *Written by flume*: the top of that comment names the step that ended, complete or sent back, and the step the task is
  at next, though the agent's text had none of these.
- *No comment, no end*: an agent ending a step with no description is refused, whatever the workflow, and the task stays
  at its step.
- *No repeated document*: a written check: comments on finished planning steps say the plan is written and do not copy it.

**i-dbb9**
- *Review on the task*: after a review sends a task back, the review's findings can be read on the task, in a comment
  or a review document, by someone who saw no messages.
- *Told where to write*: the instructions flume gives every agent say to discuss a task on the task, not in messages.

**i-9457**
- *Running agent told*: with both on, a step ends and the right agent for the next is running; it is notified of the
  task, and no agent sent a message.
- *Told when sent back*: the same, when the task is sent back to an earlier step.
- *Agent started*: with managing agents on and no right agent running, one is started, and the task is already assigned to
  it when it starts.
- *Only managing on*: an agent is started; when the right one is still running, none is, and the human is shown that it
  has a task waiting.
- *Only notifications on*: a running agent is notified; with none running, nothing is started and an agent is ready for
  the human to start.
- *Both off*: nothing is started or sent, and an agent is ready for the human to start.

**i-0618**
- *Role and model*: the agent started for a step has the role and the model the step names.
- *Human step*: a task that reaches a step whose role is the human waits for them, and goes on when they complete it.
- *Default role*: a step with no role is done by an agent of the default role.

**i-2a28**
- *Lent and back*: an agent hands the human a task partway through a step; the task shows the same step while it is with
  the human and after it is given back.
- *Agent gone*: the same, when the agent was shut down in between; the task is still at its step, with the question and
  the answer on it.

**i-c8a1**
- *Fresh by default*: the agent for a step whose workflow says nothing about it starts with no earlier session.
- *One agent throughout*: in a workflow that says one agent does every step, the agent that finishes a step is given the
  next one's instructions at once, and no agent is started.
- *Back and forth*: a review sends a task back to an agent that is still running; that same agent gets it.

**i-c49f**
- *Review switched on*: with the human's review on for one task's design, the agent finishes it and the task goes to the
  human; it moves on only when they say so.
- *Review switched off*: another task in the same workflow, with no review, moves on at once.
- *Not satisfied*: the human gives the design back with a comment; the task is still at design.
- *Only the human*: an agent that tries to take the human's review off a step is refused.

**i-dd12**
- *Switched on*: a task with the security review on goes through it.
- *Left out*: a task in the same workflow without it goes from the step before to the step after.

**i-5981**
- *Ready to start*: with managing agents off, a step ends and the next needs an agent; the human asks flume what to start
  and gets that agent, its task and what to type.
- *Picks up the task*: the human types that; the agent starts with its role and model and works on the task with nothing
  more said.
- *Already running*: with notifications off, a task sent back to a running agent is listed as waiting for that agent.

**i-3ef3**
- *Missing section*: an agent finishes a step whose document lacks a section of its template; it is refused, told which
  section, and the task stays at the step.
- *Whoever did it*: the human finishing a step gets the same check.
- *Not needed, and why*: the same document with that section saying why it is not needed passes.
- *Empty section*: a section with only its heading, or only the template's own hint, does not pass.
- *More sections*: a document with every section of the template and some of its own passes.
- *The project's template*: where a project changed the template, the document is checked against the changed one.

---

## Discussion (for reference, not authoritative)

### Open points, 2026-12-30

- Whether a project may add or remove one step, or only replace the list (i-2c86; the assumption is in Architecture).
- The human wants a more flexible definition of a workflow than the workflow.yaml drafted under Architecture, and to
  settle its intent first.
- The default role's name: the human has none in mind. Flume ships no roles; its coordinator pack has coordinator and
  worker.
- Whether managing agents and notifications are two settings or one ("maybe they're separate"); i-9457 is written for two.
- How full an agent's context may be for it to be reused.
- The example feature workflow, being talked through: proposal, design, plan, code, code review, land. Open in it: whether
  the same reviewer looks again after fixes; whether a task sent back goes through every later step again; whether a
  task goes to the human after some rounds of review.
- How the human is notified, beyond asking flume (i-5981): flume has no notifications to the human.
- i-9457 needs notifications, which are not built; what a notification is, is i-652f on fl-z6gj, not approved yet.
- Whether the human, too, must give a comment when marking a step. The advisor's draft asks it of agents only.
- Going back (i-bab1): whether anything limits how often two steps repeat.

### Approvals of the intent, 2026-12-30 (the human, to the advisor, verbatim)

- i-2c86, i-891f, i-77c8, i-0818, i-1b83: "I approve those currently written."
- i-bab1: "I approve BAB1." i-dbb9: "I approve DBB9 as well." i-2d0b and i-b805: "accept".
- i-3ef3: "Yeah, I agree with those three choices."
- "Approved: 0618, 2a28, c8a1, c49f - clarify: the human can add or remove their review for a particular task; dd12, 5981,
  3ef3 - clarify: "an agent or human finishes a step" - the document is linted at the step transition regardless of who
  owned the step, 891f - approved". Both clarifications are in the text.
- i-91b1 and i-9457: "Yes approve 91b1 and 9457 as written."

### The human's words

The human, 2026-12-30 (to the advisor), on a proposal to keep a workflow's steps and instructions in one Markdown file:

> Okay, we're going to separate intent from architecture here. This is a suggestion for the architecture or the
> compilation step. Let's talk about these things.
>
> I would like, in terms of the architecture here, a separate file for both the template and the instructions. Either
> that, or one file with both, but I really think it's just a lot easier to have a separate file for the template and
> the instructions. That way, I can copy someone's template really quick. I can copy their instructions really
> quickly, and also, because they're separate files, the Flume layers overlay would work just specifically for that
> step. It would be really obvious then: if there are no files in the folder for this workflow, then those steps are
> defaults.

Then, on the advisor's proposal that a project's step file replace the whole file by default (rejected):

> I don't know about this suggestion to make a project file replace the whole file by default. I want to stick with
> Flume layering unless and until it becomes a major problem. Yes, if you copy in the review from another project, it's
> going to say, "Hey, this isn't a proper layer. Decide which sections you want to keep or whatever," or add "replace"
> at the very top.

The human, 2026-11-25 (to advisor), verbatim:

> The end state is: flume ships several workflows, but the user can fully override any part of the workflow system and replace it with their own. That means that flume cannot make strong assumptions about the workflow itself. However, the shape and design of fully config-driven and overrideable workflows is large.
>
> Flume should behave similarly to openspec in this regard: openspec has a standard workflow driven by its artifacts which declare their instructions, templates, and dependencies, but all of which can be replaced by a different "scheme" There is one default "scheme" (our workflow) for a workspace + project and then each ticket can choose a different workflow. In flume also I would allow a map from kind to workflow so a project can configure one default workflow for all ticket kinds, then a specific workflow for specific ticket kinds.

Then, on removing the rigid phases (fl-94yx):

> The solution as-built is not incorrect, it is just too rigid. So, we will need to come back in a subsequent ticket and implement "workflow as config". As you're removing this rigid implementation, make that ticket and note how we should re-introduce workflow in the future. We should introduce it slowly, carefully, one step at a time.
>
> 1. agree to remove; in the future, valid phases will be configured per workflow;
> 2. forward gate will definitely be re-introduced, through configuration
> 3. per-phase instructions will be part of future solution
> 4. seems fine to remove
> 5. yes, this will be reintroduced later and would print the workflow as defined in config
> 6. I think even in destination state, a user of flume can create adhoc task parts. The workflow-as-config would list the required parts and templates
> 7. flume can retain plans as defined. I think this is something we will keep. whether plans can be further configured by users is TBD
> 8. agree to remove; future this will need to be generated by flume based on the config
>
> agree on (2) plan checklist; keep it for the part named plan
>
> I'm not sure exactly how to decide about (4) the guide and phases and plan relationship

(The numbers refer to the analysis on fl-94yx.)

The human, 2026-11-27 (agent spec review), verbatim: "I don't know what a stage is. I thought we
had workflow steps, workflow stages, workflow phases. Let's go ahead and take that out of the
guides for now, and please update the workflow as config ticket to indicate that. Guides will need
to be revisited later and explain what we took out here." (fl-up3r)
