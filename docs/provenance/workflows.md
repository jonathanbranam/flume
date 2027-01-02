# Provenance: workflows

Where each intent item in [workflows](../intent/workflows.md) came from. For reference only. All from fl-4k35.

## i-2c86

- The human, 2026-11-25 (to the advisor): "flume ships several workflows, but the user can fully override any part
  of the workflow system and replace it with their own. That means that flume cannot make strong assumptions about
  the workflow itself."
- Same day, on the built-in phases: "The solution as-built is not incorrect, it is just too rigid."
- Rejected: phases fixed in flume (removed by fl-94yx).

## i-891f

- The human, 2026-11-25 (to the advisor): "openspec has a standard workflow driven by its artifacts which declare
  their instructions, templates, and dependencies, but all of which can be replaced by a different "scheme"".
- The human, 2026-12-30 (to the advisor): "our workflow steps may or may not produce an artifact".
- 2026-11-25: "in the future, valid phases will be configured per workflow" and "The workflow-as-config would list
  the required parts and templates".

## i-91b1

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

## i-1b83

- The human, 2026-11-25 (to the advisor): "even in destination state, a user of flume can create adhoc task parts."

## i-bab1

- The human, 2026-12-30 (to the advisor): "the workflow steps can also move backwards. An agent, a code review step, can
  trigger another step to go back to write the code or revise the code, and those two steps can operate in a loop."
- Same day: "initially, we would just leave it open: any previous state it can be sent back to."
- Rejected for now: a workflow limiting which steps a task may be sent back to.

## i-2d0b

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

## i-b805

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

## i-dbb9

- The human, 2026-12-30 (to the advisor): "when two agents are communicating about a task, or when an agent is
  communicating with the user about a task, they should do that through comments and not through messaging, so that
  there's a trail of the discussion that's happened."
- Same message: "Instead of the review agent sending the results of the review back in a flume, like an agent
  message, they should go either on a comment or on a document that's part of the task. Either way, perhaps reviews
  may be their own document type, and that's perfectly acceptable. What we want to avoid is having agents send
  messages to each other that are then lost and not tracked in the task history."
- Rejected: review results sent as a message between agents.
- That a message may still point someone to the task is the advisor's addition, for the human to confirm.

## i-ff22 A workflow applies to a task, not to a project

- The human, 2026-12-31 (to kinds-advisor), on where the rules go that an agent needs before it has a task:

  > A - these rules are outside a workflow and are workspace-wide or project-wide rules. They should not be associated with a
  > specific workflow.
  >
  > The light or none workflows need to follow the new conventions. The new intent and rule is that a workflow is not active
  > project-wide but only on a per-task basis. So, it is not appropriate for a workflow to have specifications that would
  > apply outside of a particular task.

- The why is the advisor's wording, approved by the human the same day ("I reviewed the intent for f53y and approve").
- Rejected: such rules as a short part of a workflow, given at startup.

## i-4223 An agent gets a workflow with its task

- The human, 2026-12-31 (to kinds-advisor): "An agent does not need to be told a workflow at startup since workflows vary by
  task and kind."
- That it can get the workflow again while the task is open is the advisor's addition, in the proposal the human approved the
  same day ("yes approved f53y"). The why is the advisor's wording, approved
  with the item ("I reviewed the intent for f53y and approve").
- Rejected: giving the default workflow at startup, and another one only when a task follows another (the advisor's first
  proposal, on h8ty).

## i-0818 A task's kind chooses its workflow, and a task can choose another

- The human, 2026-11-19 (to the advisor, dictated; fl-h8ty): "By default, there's a default workflow for all
  tickets, but if there's an override for a specific kind, we would use that workflow."
- The human, 2026-11-25 (to the advisor): "There is one default "scheme" (our workflow) for a workspace + project
  and then each ticket can choose a different workflow. In flume also I would allow a map from kind to workflow".
- The human, 2026-12-30 (to the advisor), approving the first paragraph and the why: "I approve those currently written."
- The human, 2026-12-31 (to kinds-advisor), on which choice wins:

  > yes, A - the most specific assignment wins. So, this is correct. Order should be:
  >
  > 1. If agent/human assigns a workflow, use that one
  > 2. Look for a workflow by kind, use it (normal layer rules apply, a project setting overrides workspace)
  > 3. If no assigned workflow, and no workflow specified for this kind, use the default workflow (again, following layering order).

- Rejected: a project's default coming before the workspace's workflow for a kind, as every project with its own default
  would have to repeat the workspace's choices.

## i-6538 Once a task starts, its workflow changes only with the human's approval

- The human, 2026-12-31 (to kinds-advisor), on the suggestion "the human or an agent until the task has started; after
  that, only the human": "yes, human or agent can choose early in the process."
- Same day, on when the workflow is worked out: "Start the ticket - no assigned workflow, so use the criteria to find the
  proper workflow", and, for a kind changed before the start: "Start the ticket - flume resolves the workflow for kind
  feature". The four examples these are from are on my4k.
- Same day, "yes" to approving the proposal, "including that a task under way keeps its workflow when its kind changes".
- That a task keeps its workflow when the configuration changes is how flume works already (r-fbea). That the start is the
  first claim or assignment is the advisor's reading, shown to the human in the proposal they approved.
- Same day, on the advisor's draft "only the human can change it": "I am concerned about rules like this b/c in bridle they
  have held up work. By "a human" this means "only with human approval" so, if I tell an agent to change the task workflow,
  the agent can do it on my behalf by recording my consent in a comment and making the change."
- The advisor's wording, approved by the human the same day ("yes, approved."): that flume refuses an agent that records no consent, and the first two
  sentences of the why.
- Rejected: only the human being able to make the change, as it holds up work.
- Not decided here: a draft phase, which may change what starts a task (my4k).

## i-fce7 An agent the human has answered can return the task for them

- The human, 2027-01-01 (to flume-dispatcher), on being told to return three tasks from a terminal of their own: "this
  should never be necessary. I should be able to instruct an agent to do this. Let's get that filed as a bug."
- The human, 2027-01-01 (to general-advisor), asked to approve the proposal, with any agent they answered able to return
  the task: "yes approve h7d9 proposal".
- That flume refuses an agent that records no words follows i-6538 Once a task starts, its workflow changes only with the
  human's approval, which the human approved on h8ty, 2026-12-31. The wording here is general-advisor's.
- Rejected: only the task's owner being able to return it, as the human may answer another agent.
- Rejected: agents taking the task over with --force, as today. It changes the owner when another agent does it, and nothing
  asks for the human's words.

## i-5f01 A request to the human says exactly what to look at

- The human, 2027-01-01 (to ui-advisor): "I have to go from the Claude chat, open the ticket, find the right file, look at it, figure out which part I need to review, and then come back and respond to it."
- The human, 2027-01-01 (to ui-advisor), asked whether to answer each item of a request or the whole request once: "one answer for a request that is about the same file or document. E.g. 'approve intents A and B for task 1234' separately 'approve or respond to design questions 1-2 on task 1234'".
- The human, 2027-01-01 (to ui-advisor), asked to approve the proposal: "Yes, the main thing is to show the relevant text/section as much as possible and link to the full text in the UI for me. There should be several buttons: 'approve', 'approve with these comments', and then a button for 'submit comments' that is not an approval."
- From the approved proposal, written by ui-advisor: flume refuses a request that names no document unless the agent says that the question stands by itself; a request shows that its text changed.
- The human, 2027-01-01 (to ui-advisor), shown the full text of the item and asked to approve it: "yes approve 5f01".
- Rejected: an answer for each item of a request. Flume would have to keep track of requests that are partly approved.

## i-1453 The human's approval counts for every agent once it is on the task

- The human, 2026-12-31 (to kinds-advisor): "if I tell an agent to change the task workflow, the agent can do it on my behalf by
  recording my consent in a comment and making the change."
- The human, 2027-01-01 (to flume-dispatcher, as it passed them on): "this is not the way I want this to work, right? We need to
  amend or update our rules and decisions. It's just a bunch of busy work for me to go find that pain and tell the right agents
  everything."
- The human, 2027-01-01 (to general-advisor), asked whether their answer quoted on a task by any agent they told counts for the
  agent that is waiting, including for landings on main: "Yes, I approve RM5V."
- General-advisor's proposal: that the record covers only what was asked, and the human is asked again when it has changed.
- Rejected: that the agent the human answers does the approved act itself. An advisor would then have to land a branch.
- Accepted with it: an agent could misquote the human. The question, the words and the agent's name are on the task.
- The human, 2027-01-01 (to general-advisor), asked to approve i-1453 on rm5v and one item on another task, verbatim: "Yes, I approve
  both of those intents, and please commit the edited files to Flume Yard."

## i-3abe Whoever sends a task back holds it until it is passed on

- The human, 2026-12-31 (to general-advisor), approving the proposal: "Approve 8ess, jbzp, e2ej; I am not sure about dxsa
  exactly." The proposal says that the agent that sent the task back holds it from then on.
- General-advisor's proposals, named in the question and approved with it: that the task stays with its holder when the human sends it back, and
  that an open question to the human stays open.
- The sentence "A task that the human holds stays with the human.": the human, 2027-01-01 (to general-advisor), verbatim: "ok,
  approve B". The choice was who has a task that the human holds, not lent, after an agent sends it back: A, the agent, without
  force; or B, the human, with this sentence added. General-advisor recommended B: an agent should not take a task from the human
  as a side effect.
- Rejected: A, which the first design had.
- Rejected: waiting for 25q3, where flume brings in the next agent by itself. This is small, and 25q3 waits for other parts.
- Seen on f53y, 2026-12-31: sent back by flume-dispatcher, still held by f53y-code, and the design worker was refused.
- The human, 2027-01-01 (to general-advisor), asked to approve i-3abe on e2ej and one item on another task, verbatim: "Yes, I approve
  both of those intents, and please commit the edited files to Flume Yard."

## i-9791 A plan keeps what was written in it, and its opening text reaches whoever works from it

- The human, 2026-12-31 (to general-advisor), offered (A) only changing the template, (B) free text before the first group, with
  text and comments kept, or (C) free text anywhere: "B sounds find, but what about comments?" And: "Would extra text ever be
  sent to the implementer? Or just recorded in the file?"
- The same day, asked to approve it with `flume task next` printing the free text but not the comments: "yes approve dxsa as
  specfieid".
- Rejected: (A), as other workflows' templates would meet the same refusal. (C), as a mistyped item could pass for text and
  be skipped unseen.
- Seen on three plans in a row (f53y, h8ty, jvx5): each had to put the governing intent
  items into item 1.1, as the template was refused.
- The human, 2027-01-01 (to general-advisor), asked to approve i-9791, verbatim: "Yes, approve intent 9791."

## i-87c8 An answer says whether it approves, and counts the same wherever it was given

Task ze2a.

- The human, 2027-01-01 (to ui-advisor): "Everything needs to be tracked through flume and tracked in such a way that if I approve it with an agent, if I approve it through the UI, both get updated, and there's nothing left."
- The human, 2027-01-01 (to ui-advisor), when approving 64pz: "There should be several buttons: 'approve', 'approve with these comments', and then a button for 'submit comments' that is not an approval."
- The human, 2027-01-01 (to ui-advisor), asked to approve the proposal: "yes".
- From the approved proposal, written by ui-advisor: what each of the three means for the agent; an answer is not taken when the text changed; the agent is told, or the human is shown that it was not.
- The human, 2027-01-01 (to ui-advisor), shown the full text of the item and asked to approve it: "Yes approved intents".
- Rejected: telling the agent only once 25q3 is built. An answer in the UI would then leave the agent waiting.
