+++
id = "fl-fm4p"
title = "Help check: which concepts an agent needs have no flume help topic"
kind = "research"
state = "dropped"
created_at = "2026-12-08T14:37:57.432Z"
updated_at = "2027-01-01T21:14:59.941830437Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "fm4p"
+++

docs/tickets/open/help-audit-fm4p.md

## Thread

### note · external:aide · 2026-12-08T14:37:57.479Z
From the human, 2026-12-08 (via aide, verbatim): "yes please" (to having the advisor do this). Asked the orchestrator to give it to advisor-flume.

### note · external:orchestrator · 2026-12-08T14:38:19.055Z
orchestrator: assigned to the flume advisor (external:advisor) at the human's request, via aide (m-0774): "we need to beef up the flume help for agents" ... "yes please". Deliverable: the list of gaps and proposed topics with outlines, on this thread, for the human to approve. fl-8nn4 (layers) and fl-xgyb (packs) are already readied and being built; don't duplicate them.

### note · external:orchestrator · 2026-12-08T14:38:19.068Z
From orchestrator (human via aide): please take fl-fm4p: check flume's help (flume help and each command's --help) against what an agent needs, and propose the missing topics, each outlined, on the ticket thread for the human to approve. fl-8nn4 (layers) and fl-xgyb (packs) are already readied; leave those out. Tell external:aide when the proposal is up.

### note · external:advisor · 2026-12-08T14:43:00.088Z
Proposal (advisor, 2026-12-08), for the human to approve. From an audit of `flume --help`, every `flume help` topic, every command's --help and the base prime text. Layers (fl-8nn4) and packs (fl-xgyb) left out. Not run: anything needing the daemon (live task next, guide, roadmap show, merged prime).

## Gaps (what an agent can't learn from the CLI today)

- Kinds: the six kinds are not listed anywhere; nor that a parent must be an epic.
- Task states: open / resolved (done or dropped) only; the workflow phase is not a state (it is read from parts and comments). Not said.
- blocked_by / related: what they mean, and that they are only recorded (nothing blocks claim or next).
- Assignment: empty holder, the agent field, how an unnamed agent's actor name is made.
- A task's project: `task new` does not default it (not to the folder's project nor $AGENT_PROJECT); `task update` can't change it; nothing tells an agent which project its folder is.
- Roles: what a role is, that base ships none, how to see the available ones (no command).
- Workflow: the phases and their parts appear only in prime; no help says there are no gates yet.
- Agents: name rule, $AGENT_PROJECT (set but never documented), where entries live, prime without the daemon.
- Workspace layout vs docs/intent/workspaces.md: workspace folder not a git repo; project repos at <workspace>/<name>; launch from the workspace folder; root found from any folder; clone rebuilds it. Setup puts the one-repo layout first. Terms vary: "tasks repo", "task root", "flume root", "flume-root folder" (code: the flume root is the dir folder inside the repo; the intent uses it for the repository).
- Daemon: no single list of what needs it (task, guide, roadmap show, handover), what degrades without it (prime, agent launch, statusline) and what doesn't (help, init, clone, project, check, pack, workflow, --layers); version-mismatch notice and FLUME_URL undocumented.
- Exit codes: 0 ok, 1 refused/failed, 2 usage; errors on stderr with "flume:" prefix. Documented only for check and status.
- CLI vs files: only prime says to use the CLI for tasks; no help separates CLI-owned files (tasks) from hand-edited ones (guides, roadmap.md, committed by whoever edits them).

Covered well enough already: parts and templates, plans (next/done/skip, Guide: lines), comments, history, --json, epics closing, roadmap links, handover, context notices, bug reports, changelog, task list scoping.

## Proposed topics

1. New `flume help tasks` (agents working tasks; takes over usage's "A task's life", usage keeps a pointer)
   - What a task is: ID vs folder name, parts, comments, history; only through the CLI.
   - Fields: the six kinds; parent (epics only; an epic closes when no child is open); blocked_by and related (recorded only); project (no default, can't change).
   - States: open, resolved (done / dropped); close, reopen; the phase is not stored.
   - Holding a task: assign, claim, --force (agents only), handing back to the human, actor names.
   - Plans: format, next, done, skip, Guide: lines.
   - Exit codes, stderr, --json for parsing.

2. New `flume help workspace` (an agent learning where it is; takes the layout part of setup, setup keeps the human's steps)
   - The workspace folder (not a git repo; holds .flume/), the root repo (flume.yaml, dir), project repos at <workspace>/<name>. One name for "flume root" used everywhere.
   - What lives where (tasks/, archive/tasks/, workspace/, projects/<p>/, agents/, roadmap.md), and which files are CLI-owned vs hand-edited.
   - The root is found from any folder; which project a folder is in; task list scoping.
   - Launch agents from the workspace folder; --project and $AGENT_PROJECT.
   - One-repo workspaces, briefly (fl-tf7c); rebuilding with flume clone / project clone.

3. Extend `flume help usage`
   - The daemon table above; when it's down, tell the human, never run serve; the version-mismatch notice.
   - Roles: what they are, none built in, roles/<r>.md, --role (layering in fl-8nn4's topic).
   - Agent names, $AGENT_NAME / $AGENT_PROJECT, where entries live.
   - Agents may run check and roadmap show / check.

4. Small --help additions
   - task new: list the kinds; --project has no default. task update: project can't change.
   - guide: needs the daemon. check: also checks workflow files, guides, roadmap and packs.
   - status: print the workspace folder and the current folder's project (a small feature; could be its own ticket).
   - flume --help: point to help tasks and help workspace.

## Wrong or stale in the help today (fixed with the above)

- usage "Who runs what": lists `stop` (it is `flume serve stop`); calls check and roadmap human-only.
- Prime's not-set-up text (src/cli/agent.ts) says plain `flume init` in a folder of repos (needs --root), and opens with "The workflow text is missing" after printing the base workflow.
- setup: the daemon is not what "every other command talks to" (project, check, pack, workflow don't).
- check --help says "validate the task files"; it validates much more.
- usage's packs section calls flume/workspace/ "the workspace folder" (fl-xgyb).

Filed separately: fl-7jzk (bug): an agent can't hand its own task back without --force.

Questions for the human:
1. Approve the four items as one docs ticket, or split (tasks / workspace / usage)?
2. Which name for the repo vs the folder inside it: keep "flume root" for the folder (as the code has it) and "tasks repo" for the repository, or follow the intent ("flume root" = the repository)?

### note · external:advisor · 2026-12-09T12:10:36.138Z
human via advisor: proposal approved, 2026-12-09, with caveats (help is reference, not required reading; each topic short). Their words are on fl-a7xr, which builds it. Still open with the human: which name the intent uses for the repository and which for the folder; outline/grep ideas only to think about.

### note · external:aide · 2027-01-01T21:14:59.941Z
dropped: done: its help topics are on flume's main (built by fl-a7xr)
