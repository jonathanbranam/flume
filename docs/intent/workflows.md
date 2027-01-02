# Intent: workflows

A workflow is the steps a task goes through and what each asks for. Builds on i-6c44 (choosing a workflow is apart from writing one).

## i-2c86 The workflow belongs to the user

Flume ships several workflows. A workspace or a project can change any part of one, or replace it with its own.
Flume does not assume which steps a workflow has.

Why: the built-in phases worked but were too rigid. Projects and tasks differ, so one fixed way of working
cannot fit them all.

## i-891f A workflow declares its steps

A workflow says what its steps are and, for each step, the instructions the agent gets, the documents it must
write, if any, the template for each, and the steps it depends on. An agent is told what its current step asks for.

Why: flume can only guide an agent through a workflow, or check it, when the workflow says what its steps are.

## i-91b1 A workflow can branch

A workflow may contain branches and parallel sections. Each step in the workflow says which steps immediately before it
must be completed for it to start. A task is still at one step at a time, with one agent. Where more than one step could
come next, whoever completes a step, the human or an agent, can choose which; when they do not, flume chooses. The
others are done after it, before any step that needs them.

Why: some steps do not depend on each other, such as the design and the specs, which both need only the proposal, so
their order should be free. One step at a time keeps it clear where a task is and who has it.

## i-1b83 A task can hold documents its workflow does not ask for

An agent or the human can add any document to a task, beside the ones the workflow requires.

Why: a workflow cannot foresee everything a task will need to record.

## i-bab1 Work can go back to an earlier step

A step can send the task back to any earlier step, as when a code review asks for the code to be revised. The two
steps can repeat, one after the other, until the later one is satisfied.

Why: a review is only useful if what it finds is fixed and looked at again; work does not only move forward.

## i-2d0b A step ends as complete or sent back

A step ends in one of two ways, in every workflow: complete, and the task moves on; or sent back, and the task goes to
an earlier step. When a step is complete, flume works out what comes next; the agent does not need to know.

Why: two outcomes fit every step, so neither flume nor a workflow's author has to list more. Words such as accepted and
rejected are about reviews, and leave unclear whether the review or the work was rejected.

## i-b805 An agent says what it did when it finishes a step

An agent that ends a step says briefly what was done, in the same action; without that the step does not end. This
holds in every workflow: it is the one thing flume itself asks for (compare i-77c8). Flume keeps it as a dated comment
on the task, and itself puts at the top which step ended, whether it was complete or sent back, and the step the task
is at next. Where the step wrote a document, the agent says it is written and does not repeat it.

Why: whoever opens the task can follow how it moved from step to step in one place, the comments, without reading the
history or every document. Flume writes the part it knows, so the agent cannot get it wrong.

## i-dbb9 Discussion of a task is kept on the task

What agents say to each other, or to the human, about a task is written on the task: as a comment, or as one of the
task's documents, such as a review. A message may tell someone to look at the task, but does not carry the
discussion itself.

Why: a message between agents is lost and is not in the task's history, so nobody can later see what was discussed
or why the work changed.

## i-ff22 A workflow applies to a task, not to a project

A workflow is active only for a task that follows it, never for a whole project or workspace. It says nothing that applies
outside a particular task. A rule that does, such as when work needs a task at all, belongs to the workspace or the
project. The workflows flume ships keep to this too.

Why: the tasks of one project can follow different workflows, so a rule in one of them cannot speak for the project. And
whether work needs a task is decided before there is a task, or a workflow.

## i-4223 An agent gets a workflow with its task

An agent gets no workflow when it starts. When it takes a task, it gets the workflow of that task, and it can get it again
at any time while the task is open, as after a restart or when someone else assigned the task to it.

Why: which workflow holds is known only once there is a task. An agent given another one at its start would follow the wrong
rules, or have to work out which of the two holds.

## i-0818 A task's kind chooses its workflow, and a task can choose another

A project has one default workflow for every kind of task, and can name a different one for a kind. A single task
can use a different workflow from the one its kind gives.

The most specific choice wins: the workflow chosen for the task, then the one for its kind, then the default. The
workspace can name a default and a workflow for a kind too, and for each of these the project's choice comes before the
workspace's. So the workspace's workflow for a kind comes before a project's default.

Why: a research task, a docs update, a bug fix and a new feature do not need the same steps.

## i-6538 Once a task starts, its workflow changes only with the human's approval

A task starts when it is first claimed or assigned. Until then the human or an agent can choose its workflow, and when
nobody has, flume works it out at the start, from the kind the task has then. From the start on, the task keeps its
workflow, also when its kind or the configuration changes, unless the human approves another. The human can make that
change, or an agent can make it on their behalf, by recording the human's consent in a comment on the task. Without that
record flume refuses an agent.

Why: what a task is becomes clear while it is being written, so the choice should be free at first. Later, an agent that
could change the workflow by itself could get out of a step it asks for (P2). But a rule that only the human can carry out
holds up the work: what matters is their approval, and that it is on record, not who makes the change.

## i-fce7 An agent the human has answered can return the task for them

A task that waits on the human goes back to its owner once they have answered, whether they return it themselves or tell
an agent. Any agent they answered can return it for them, not only its owner, by recording their words on the task. The
task shows the words, and which agent recorded them. Without the words flume refuses the agent. What flume tells agents
says so too: the human is never asked to run a command only to hand a task back.

Why: the human answers in the conversation they are in, with whichever agent asked. What matters is their answer, and that
it is on record, not who types the command. A task that waits for the typing alone stands still for no reason.

## i-5f01 A request to the human says exactly what to look at

When an agent asks the human for something, the request names the one document it is about and the part of it to look at, and
leads the human straight there. It can cover several things in that document, and gets one answer; what concerns another
document is another request. Only a question that stands by itself names no document, and the agent has to say that it does.
Flume refuses a request that does neither. When the text changes while the request waits, the request shows that.
The recorded answer says what it was about.

Why: many agents ask the human at once. Finding the task, the file and the part that is meant took the human longer than the
answer. And an approval counts only for the text that the human saw.

## i-1453 The human's approval counts for every agent once it is on the task

The human gives an answer about a task once, to any agent. That agent records on the task what they were asked and their own words.
From then on the answer counts for every agent, and nobody asks the human the same again. What only the human may decide about a
task, an agent can then carry out for them. Without the human's words flume refuses it, and it says how to record them.

The record shows which agent wrote it. It covers only what was asked: when the words do not answer the question, or what was
approved has changed since, the human is asked again.

Why: what matters is the human's decision, and that it is on record, not which agent heard it or who types the command. A human
who has to find the one agent that waits, and say it again there, does the agents' work for them.

## i-3abe Whoever sends a task back holds it until it is passed on

An agent that sends back a task held by someone else holds it from then on, and can pass it on to whoever does the step,
without force. A task that the human holds stays with the human. When the human sends a task back, it stays with the one who
held it, as the human can pass it on at any time.
A question to the human that is still open on the task stays open: sending back does not answer it.

Why: the agent whose step was sent back is often finished or gone, and the one who sent the task back is there and knows
what it needs next. If a normal move needed force, force would no longer stand out where it matters.

## i-9791 A plan keeps what was written in it, and its opening text reaches whoever works from it

A plan can open with free text, such as what the work must not violate. Whoever works through the plan is given that text with
each group of items. Comments in a plan are notes for its readers and are not given out with the items. Marking an item done
or skipped changes that item and nothing else: the opening text and the comments stay as they were written.

Among the groups and items a plan is strict: a line there that flume does not understand is refused, never passed over.

Why: an agent is given one group at a time, so what holds for the whole plan would otherwise never reach it. Text that
disappears when an item is marked is lost without anyone noticing. And a mistyped item that passed for text would be skipped
unseen.

## i-87c8 An answer says whether it approves, and counts the same wherever it was given

The human answers a request in the web UI, where they read it, or by telling an agent. Both leave the same record on the task
and have the same effect. When a request asks for approval, the answer is one of three: approved; approved with comments,
which the agent takes into account without asking again; or comments only, which is not an approval, and after which the agent
asks again. The record says which, and flume never takes comments only for an approval. An answer given in the web UI counts
only for the text the human was shown: when that has changed, flume does not take the answer and says so. The agent that asked
is told of the answer when flume can reach it; when it cannot, the human is shown that.

Why: the human answers wherever they are at the moment. Work must not go on from a comment that was mistaken for a yes, nor
stand still because nobody told the agent.
