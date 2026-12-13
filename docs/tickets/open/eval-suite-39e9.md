---
id: fl-39e9
title: "Evaluation suite: on-demand runs of real agents in a throwaway flume workspace"
kind: research
created: 2026-12-09
created_by: external:advisor/evalutions
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-tf7c]
---

## The ask

Design an on-demand evaluation suite for flume: a run that builds a real, throwaway flume setup,
starts real Claude Code agents in it, has them do some work, and records what they did. Bring the
design to the human before any build ticket.

It is not part of `npm run check`, CI or any landing: the human starts it by hand, because it
takes a long time and costs real agent time.

What a run does (the human's outline):

- Make a fresh temporary folder.
- Set up a flume workspace in it, with a few local-only git repos (no remotes, no network).
- Start a few agents with flume and give them something to do.
- Observe what the agents do, and keep the record.

Following Chad Fowler's regenerative software guidance, these are flume's acceptance tests (our word
for his evaluations, docs/design/regenerative.md). They are optional and runnable at any time. Some
run with Claude, some without. The first four, with Claude:

1. Single project, fresh: create a new single-project setup, run `flume serve`, prompt Claude to make
   some change using flume, and observe the issues. Drive the Claude session through its JSON stream
   (as bridle does), not an interactive terminal.
2. Workspace, fresh: the same for a new workspace setup.
3. Single project, fixed: start from a fixed, working single project and have Claude do some tasks.
4. Workspace, fixed: the same from a fixed, working workspace.

## Discussion (for reference, not authoritative)

The human, 2026-12-09, verbatim: "I'm looking for an evaluation setup where it just doesn't need
to run in every landing or anything, but we have an evaluation suite that we can run. It does set
up some Flume projects and runs through prompting agents in some cases. I'd like it to observe what
the agents do."

"I don't know how to build this thing, frankly, exactly, but what I'd like it to do is create a
fresh, temporary folder somewhere, set up a Flume workspace, give it some Git repos (just local
only), and then run a few agents and have them do something."

"I don't want this to run all the time. It would have to be on demand only because it would take a
lot of time and resources. I'd like us to start at least discussing, with a ticket, what that
would look like and how we can build it."

The human, 2026-12-13 (to advisor evalutions, verbatim): "I want to describe, and document
evaluations following chad fowler regenerative software guidance; we may call these "acceptance
tests" here; I want them to be optional but runnable at any time. Some are with-claude some
without."

"With Claude single project acceptance test

1. Create a new single proejct setup and run flume serve then prompt claude to make some change and
use flume and observe issues; use the JSON stream claude abailities similar to bridle for
interacting with claude session
2. Same for workspace setup
3-4. Also have a version that starts from a fixed working project and workspace and also does some
tasks"

Advisor's note, 2026-12-13: docs/design/regenerative.md already uses "acceptance test" for the
outside-seen checks every ticket carries, which become scenarios in design/specs/ with tests run by
`npm run check`. These runs are the same idea at a larger scale but are run by hand, not on every
check. The design should say how the two relate (one term with two kinds, or a separate name for
these runs). Open: what the "without Claude" runs are (assumed: scripted runs of the same setups
that drive the flume CLI and daemon directly, with no agent).

## Questions for the design (advisor's starting list, not decided)

- What is a scenario? One file per scenario holding the setup (repos, layout: workspace or single
  project, config), the agents and their prompts, and what to check afterwards. Plain files, so
  P6 holds.
- How do agents run headless? `flume agent` launches interactive `claude`; an eval likely needs a
  non-interactive mode (for example `claude -p` with a turn or cost cap) or tmux panes it drives.
  Which one, and does that need a change to `flume agent`?
- What is observed? Candidates: the flume task files and their git history, the daemon's events,
  each agent's transcript, the CLI calls agents made (and their errors), the final state of each
  repo.
- What does "pass" mean? Hard checks on end state (task resolved, commit present, no CLI errors)
  versus a report a human or a judge model reads. Agents are not deterministic, so likely a
  report plus a few hard checks, not a pass/fail gate.
- Isolation: the temp workspace must not touch the human's real workspaces, daemons, tmux
  sessions or `~/.claude` settings. Its own daemon port, its own tmux socket.
- Cost and limits: caps on turns, time and spend per run; a way to run one scenario.
- Where results go: a run folder kept after the run (not in the repo), with a summary.
- First scenarios: one workspace and one single-project setup (ties to fl-tf7c), each with one
  agent that finds a task, claims it, does it and resolves it.
