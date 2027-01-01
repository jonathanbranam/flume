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
