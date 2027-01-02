# Provenance: agents

Where each intent item in [agents](../intent/agents.md) came from. For reference only. The human's words verbatim.

## i-6163 A workspace's daemon acts only on its own agents

Task jvx5.

- The human, 2027-01-01 (to general-advisor), verbatim: "It looks like multiple flume serve daemons are trying to interact with the same agents that are in different workspaces. This should happen". Read as "should not happen": it was given as a concern.
- The human, 2027-01-01 (to general-advisor), verbatim, asked to approve the jvx5 and jyje proposals: "can we build and land this on flume? That would be my preference"
- The human, 2026-12-31 (on ascq, about the limit, list and prune), verbatim, in part: "when running list and prune from within a workspace, I expect only the workspaces list, generally."
- general-advisor's additions, not the human's words: a command for another workspace's agent is refused and names that workspace; an agent of unknown workspace is left alone.
- Rejected: one daemon for the whole computer. Each workspace has its own records and settings.

## i-bac7 The agent limit and the agent commands keep to the workspace

Task ascq.

- The human, 2026-12-31 (to general-advisor), asked whether the limit is per workspace or per computer, and whether list and prune
  keep to the workspace: "1. agent limit is per workspace; it's up to the user to manage this across the computer" and "2. I think
  we should separate the behavior. when running list and prune from within a workspace, I expect only the workspaces list,
  generally. I think it should be an option to list across all workspaces (the entire computer)".
- The human, 2027-01-01 (to general-advisor), asked to approve the proposal and this item: "Yes, I approve ASCQ."
- General-advisor's proposal: that prune has no such option, as a daemon cannot see the tasks agents hold in other
  workspaces. The human named the option for listing only.
- Rejected: one limit for the computer, as the count worked until then. It let one workspace's agents stop another's work.

## i-4fc6 A pane's label names the agent launched in it

Task 8ess.

- The human, 2026-12-31 (to general-advisor), verbatim: "We need a long-term fix to the issue with running tests and tmux pane labels; that behavior should not be allowed. Somehow flume should detect that it is running as a test or within another session or agent and refuse to update the tmux variables"
- What happened, 2026-12-31: a test labelled f53y-code's pane %41 as agent "a", and flume then would not start f53y-code there. Pane %45 got the same label later that day.
- general-advisor's additions, not the human's words: the pane is not recorded as the agent's either; a pane with another running agent keeps its label in every case; flume says when it leaves a label alone.
- Rejected: only clearing the variables in the tests. Anything else an agent runs could still change a label.

## i-8eb8 Flume types to an agent only between its turns, and never over the human's words

Task jyje.

- The human, 2027-01-01 (to general-advisor), verbatim: "They are saying, multiple times "it has text in its input line" but I feel like that is unlikely. It's possible, depending on exactly when that happened, but mostly I haven't typed much to these agents."
- The human, 2027-01-01 (to general-advisor), verbatim, asked to approve the jvx5 and jyje proposals: "can we build and land this on flume? That would be my preference"
- That flume waits for the turn to end and never types over a prompt or a half-written line is existing behaviour (design/specs/agent.md, Typing is guarded), here written as intent for the first time.
- Rejected: asking the human to switch Claude Code's hints off. The human did, and "Press up to edit queued messages" still shows; flume must work with Claude Code as it is set up.

Task 8psb.

- The item as it was, with its provenance: jyje.
- The human, 2027-01-01 (to general-advisor), approving the proposal that what flume types arrives as text in either mode,
  that their vim setting stays as it is, and that flume types nothing where it cannot make sure: "approve 8psb Yeah, I
  approve this proposal. It looks fine. I think we could probably find a solution here."
- The wording is general-advisor's.
- Rejected: refusing whenever the line may be in NORMAL mode. An agent left like that would get no notice and no restart until
  someone noticed.
- Rejected: turning vim mode off in the agents' sessions. The human uses it there.

## i-543e When a restart is requested, flume does not stop an agent it cannot restart

Task jbzp.

- The human, 2026-12-31 (to general-advisor), verbatim, approving the proposal: "Approve 8ess, jbzp, e2ej; I am not sure about dxsa exactly."
- What happened, 2026-12-31: `flume agent restart` ended f53y-code's session, then would not use its pane because of a wrong label. The command had already answered "restart scheduled".
- The rule is general-advisor's, from the approved proposal. Its title and its limit to a restart are the human's.
- The human, 2027-01-01 (to general-advisor), verbatim, approving the intent:

  > Intent Approved  with one minor change on 543e can you update the title of the intent to indicate that this applies to a restart request only? Something like: "When a restart is requested, Flume does not stop an agent. It can't restart." I think that seems fair.
  >
  > If I'm calling `agent done` or in any other way, just shutting down an agent, I shouldn't be blocked from shutting down an agent because it can't be restarted. This only applies when we've specifically asked for a restart.

- Rejected: the first title, "Flume does not end a session it cannot start again", as it reads as if a shutdown could be refused too.

## i-c851 An agent comes back where it was when it keeps its place, and new windows are the last resort

Task jbzp.

- The human, 2026-12-31 (to general-advisor), verbatim, approving the proposal: "Approve 8ess, jbzp, e2ej; I am not sure about dxsa exactly."
- The human, 2026-12-31 (to general-advisor), verbatim: "for this restart / start issue, I see I got a new window in tmux. This is really annoying. I don't want lots of new windows. The dispatcher should have been able to fix it and the fix should not have forced a new window. A new pane is maybe acceptable but still not what we really wanted here either."
- The human, 2026-12-11 (fl-g8xa), verbatim, in part: "I really don't want my agents in different tmux windows."
- Changes an earlier rule: fl-jhcr (2026-12) had start and restart never open a window on their own; with the pane gone or busy they stopped with an explanation. Now flume finds another pane itself, and opens a window only when the agents' windows are full, as fl-g8xa already does for an agent that was never launched.
- Rejected: stopping and offering `--new-window`, which is how the unwanted window came about.

Changed on task ypqk, title too.

- The human, 2027-01-01 (to general-advisor), asked to approve the updated proposal with the three new items and the change
  to i-c851, verbatim: "Yes, I approve the updates to YPQK with the intent items." General-advisor's proposals and readings named
  below were part of what they approved.
- The human, 2027-01-01 (to general-advisor), changing it: "we need to update the intent that talks about a new window and where
  agents come back to, because for these agents that the dispatcher or that Flume is managing, they really don't have to come
  back to the same pane." And: "Preferably, we keep things in the same window as much as possible, up to 6, so 6 in each
  window, and then new windows. If there's a window that has agents that have already ended, then the new agent should just
  come up in that window in an empty pane."
- General-advisor's reading: this holds for a flexible agent of an epic too, so a full epic opens no new window while another
  window that holds agents has an empty pane or room. On jbzp it does.

## i-2d82 An agent that failed to come back or to end is visible

Task jbzp.

- The human, 2026-12-31 (to general-advisor), verbatim, approving the proposal: "Approve 8ess, jbzp, e2ej; I am not sure about dxsa exactly."
- What happened, 2026-12-31: the reason f53y-code did not come back went only to the output of `flume serve`.
- The rule is general-advisor's, from the approved proposal, not the human's words.
- Rejected for now: a message to whoever asked. Flume has no notifications yet; 25q3 can add it.

Task k8yw.

- The human, 2027-01-01 (to general-advisor), approving the proposal of k8yw, verbatim: "I approve: rxtd, k8yw, eb3w, r236". The
  question said that `flume agent list` shows that an agent could not be ended and why, and that the item is widened.
- The human, 2027-01-01 (to general-advisor), shown the full text of the item and asked to approve it, verbatim: "yes approve
  i-2d82".
- What happened: jbzp-design found, 2027-01-01, that a stop that fails is told only to the output of `flume serve`.
- The words are general-advisor's.
- Rejected: that `flume agent stop` waits for the result. ypqk adds that to done, where the next command needs the place.
- Rejected for now: a message to whoever asked. Flume has no notifications yet; 25q3 can add it.

## i-6748 Agents that only wait never hold up other work

Task ypqk.

- The human, 2027-01-01 (to general-advisor), asked to approve the updated proposal with the three new items and the change
  to i-c851, verbatim: "Yes, I approve the updates to YPQK with the intent items." General-advisor's proposals and readings named
  below were part of what they approved.
- The human, 2027-01-01 (to general-advisor): "This has to be solvable within Flume without the human interacting. We need to
  write a new task and new intents about this, and Flume should never be stuck in this situation." And: "My feeling is that
  those coding agents are blocking reviews. That just means the coding agent should write itself a handover note and be shut
  down".
- The human, 2026-12-11 (fl-g8xa), on what the limit counts: "the cap is on total agents, not running agents and sometimes
  they sit idle waiting for me". The item changes this for agents that are not running.
- General-advisor's proposals: that an agent waiting for an answer gives up its place only when other work needs it, and that
  an agent not running holds no place.
- Rejected: a higher limit as the fix. The human raised it on 2027-01-01 "to get around this", and asked for a fix all the same.
- Rejected: keeping the coder until its review is complete, as the dispatcher's instructions said until then.

## i-3424 An agent is started either to keep its place or to be flexible

Task ypqk.

- The human, 2027-01-01 (to general-advisor), asked to approve the updated proposal with the three new items and the change
  to i-c851, verbatim: "Yes, I approve the updates to YPQK with the intent items." General-advisor's proposals and readings named
  below were part of what they approved.
- The human, 2027-01-01 (to general-advisor): "I think we need to make a distinction here between these worker-type agents that
  Flume is managing and the advisors and dispatchers that I particularly interact with. Maybe that's a flag or something about
  the agent when it started: that it's flexible, doesn't really matter which pane it comes back up in, and that would be set
  then for all of these launched agents."
- General-advisor's proposals: that the same distinction decides who can be ended to make room, and that an agent nobody said
  this of keeps its place.

## i-10b9 An agent that was shut down can go on where it stopped

Task ypqk.

- The human, 2027-01-01 (to general-advisor), asked to approve the updated proposal with the three new items and the change
  to i-c851, verbatim: "Yes, I approve the updates to YPQK with the intent items." General-advisor's proposals and readings named
  below were part of what they approved.
- The human, 2027-01-01 (to general-advisor): "The way around this is to use handover notes and restarts, and for the
  dispatcher to coordinate this." And: "When the reviewer is done, if it needs to go back and forth, they could write a
  handover note. If it's fully done, then it can just be shut down."
- General-advisor's proposal: that the note is kept as long as the task is open.

## i-1764 Ending an agent cuts off neither its turn nor the human's words

- Asked to approve the proposal "including that rule for workers", where a worker started for a single step is ended when flume cannot see the whole input line, although words typed there would be lost, and an agent they talk with never is: "yes"
- 2026-12-30 (to bridle's aide, as copied on d4uh): "I've had this happen multiple times where I actually had a message written, a several-line-long message, and the agent just restarted before I could hit Enter. When that happens, I can lose my entire message. I can't get it back sometimes."
- 2027-01-01 (to general-advisor), on workers: "I think we need to make a distinction here between these worker-type agents that Flume is managing and the advisors and dispatchers that I particularly interact with."
- Tried 2027-01-01 with Claude Code 2.1.358: when its process is told to end, a turn is cut off at once, and words in the input line are not there when the session is resumed.
- Rejected: ending every agent when the line cannot be seen, and ending none.

## i-1460 Flume can end an agent whatever its pane looks like

- 2027-01-01 (to general-advisor): "it's time to stop. Find a better solution instead of typing in the agent pane wherever possible."
- What happened, 2027-01-01: with tmux open on the human's phone, panes were 26x6, and flume could neither end b9tp-land nor restart ypqk-code.
- Rejected: loosening the check before typing. Words of the human may go on below the edge of the pane.

## i-801f Flume tells an agent what concerns its work, and that is not messaging

Task 4e5c. Unless it says otherwise, the human's words below were said to notifications-advisor on 2027-01-01, dictated, and are verbatim; the wording of the item is notifications-advisor's.

- "I want to have more notifications. The reason to do this now is that I think we need to add more notifications. Let's get the system built properly so we can notify agents when things happen. I'd like to minimize the coordination that the dispatcher has to do constantly, so this is one of the steps on that path."
- On the list of what an agent is told, as proposed: "That list is good"
- "I think that one thing is that the messaging system using Claude Code messaging seems to be a better general solution for reaching a live agent. I don't want to replace that. I think I want to stick with that for agent-to-agent messaging. This is particularly about Flume-to-agent messaging or Flume-to-agent notifications, which is what I'm interested in solving here."
- 2026-12-14 (to bridle's advisor, fl-z6gj): "I'm trying to separate the terms "notification" from "messaging" in this intent and design because agent-to-agent messaging may be handled in a different way."
- Rejected: a messaging system of flume's own, as bridle has.

## i-ee3f A notification is kept until the agent has read it

Task 4e5c. Unless it says otherwise, the human's words below were said to notifications-advisor on 2027-01-01, dictated, and are verbatim; the wording of the item is notifications-advisor's.

- "we need notifications to be delivered with some guarantees, so we like to be able to tell if an agent has read the notification, if they've seen it at all, and to be able to mark it as read."
- On what counts as read: "Right, the notification should count as read when the agent consumes the text."
- On agents that are not running, about bridle: "it's able to store messages for agents that aren't running (and notifications), and then deliver all of them when the agent comes back. I'm not sure how much we need that, but it's something to consider." notifications-advisor proposed to keep them, and the human approved the proposal that says so: "yes"
- That one about a session that is over is dropped is notifications-advisor's, from the same approved proposal.
- Rejected: a second command with which the agent confirms. It is one more step to forget.

## i-a34d Anyone can see whether an agent has read a notification

Task 4e5c. Unless it says otherwise, the human's words below were said to notifications-advisor on 2027-01-01, dictated, and are verbatim; the wording of the item is notifications-advisor's.

- "That's very important for other agents to know that the notification arrived, or for myself."
- That flume shows the human one that stays unread is notifications-advisor's, from the approved proposal.

## i-2c94 Flume wakes an agent only when there is news

Task 4e5c. Unless it says otherwise, the human's words below were said to notifications-advisor on 2027-01-01, dictated, and are verbatim; the wording of the item is notifications-advisor's.

- "The only problem with it that I have is it wakes every agent after 1 hour and 55 minutes or so, because that's how long Claude lets a process run. It consumes lots of tokens for agents that are not doing anything. For example, when I'm asleep and the agents aren't really doing anything, especially when they aren't doing anything at all, they keep getting this heartbeat. It reads a bunch of uncached tokens again, reads the entire session up again in Claude, and it's all uncached, so it uses a lot. It consumes a lot of my usage. That's what we want to avoid particularly, and there may be other ways to avoid that."
- Rejected: a wait that is started again at a set time, as in bridle.

## i-ea3d Notifying an agent needs neither its pane nor agent management

Task 4e5c. Unless it says otherwise, the human's words below were said to notifications-advisor on 2027-01-01, dictated, and are verbatim; the wording of the item is notifications-advisor's.

- (to general-advisor) "it's time to stop. Find a better solution instead of typing in the agent pane wherever possible."
- "I do like your proposal here of using the Claude Code mechanism. I think you called it inbox to tell the agent something's waiting and then fetch it from Flume. I think we should, as part of this, also build the Flume waiter, which I expect will be how we do this at work."
- "I do think the waiter approach is probably what I'll use for my work because I know it'll be allowed in the sandbox there."
- 2026-12-14 (to bridle's advisor, fl-upf5): "I want to avoid typing into the pane in Tmux at my work. That's not a solution I'm very comfortable with" (the rest of the sentence is about their work and stands only on the task)
- What happened, 2027-01-01: with tmux open on the human's phone, panes were 26x6 and flume could reach no agent in them (x8xw).
- Rejected: Claude Code hooks, which the sandbox at work does not allow (P4), and channels, a preview that a company has to enable.
