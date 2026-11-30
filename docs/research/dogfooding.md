# Dogfooding flume on flume

Research for ticket fl-jz9b ([[docs/tickets/open/dogfooding-jz9b]]), 2026-11-30. A proposal, not
a decision. Nothing here is built or filed.

## Recommendation

1. **Move flume's tickets and workflow to flume first**, and keep bridle for messaging, mail and
   spec checks. It needs one new feature (handover notes) and some setup.
2. **Plug and play without a plugin system.** Parts share only plain files and the agent name.
   Which messaging an agent uses is workflow text, so swapping it needs no code.
3. **Put optional agent management in the `flume agent` process**, which is already the parent of
   `claude`. No daemon and no hooks. Off unless switched on.
4. **Do not rebuild messaging, mail or document review now.** Use bridle's, or nothing.

## 1. The gap

What flume has: tasks (open or resolved), parts, comments, history, plan checklists, a roadmap,
layered workflow, roles and guides, `flume agent` (interactive session in a pane, registry in
`~/.flume/agents`), a localhost daemon with an API. It ships two workflows (`none`, `light`) and
no roles.

**The web UI is specified ([[design/specs/ui]]) but not built**: there is no UI source, and the
daemon serves only the API.

| Area | Bridle gives today | Flume lacks | Needed to move? |
|---|---|---|---|
| Tickets | files plus states, priority, queue | ready/planned/held states, priority | No: roadmap order and `assign human` do |
| Workflow | rules, role prompts | flume's own text for them | **Yes** (writing, no code) |
| State on disk | `docs/tickets/`, `bridle/state` | a flume root for flume; the open tickets in it | **Yes** (setup, one-off move) |
| Handovers | context notice, `renew`, handover notes | all of it (fl-acpm i-7693 is only a draft) | **Yes** for notes; automatic can wait |
| Agents | headless workers a manager spawns, worktrees, logs, budget governor | all but launching | No: the human starts panes; Claude Code worktrees |
| Landing | `ticket land` (check gate, merge) | a gate | No: `light` says test, merge, close |
| Messaging | agents, projects, machines | all of it | No: see part 2 |
| Mail, schedules | `bridle mail`, `bridle schedule` | all of it | No: stays on bridle |
| Specs | `bridle spec` | spec tools | No: `scripts/spec-check.js` keeps calling bridle |
| UI | gateway: tasks, status, documents, review | all of it | No: files and CLI do |

**Smallest set:** a flume root, flume's workflow/role/guide text, handover notes, and the open
tickets moved. What is lost until later: unattended workers, the queue, the landing gate and the
usage guard. The usage guard is the one to miss: while bridle is not running these agents, nothing
holds them back near the account limit.

Setup notes:

- Run the daemon from a stable install (a separate clone updated by pull), not the checkout under
  change, so a broken branch does not take the tickets down.
- Move only open tickets. Resolved ones stay where they are as history. Keep the 4-character IDs;
  `task new` cannot choose an ID, so the move is a one-off script checked with `flume check`.
- Use one system for a ticket at a time. Do not mirror.

## 2. Parts

| Part | Runs alone | Needs / shares | Default | Reuse or build |
|---|---|---|---|---|
| Tasks and workflow (core) | yes | flume root; daemon | on | built |
| Agent launch and prime | yes (reduced without daemon) | agent name, `~/.flume/agents` | on | built |
| Handover notes | yes | agent name | on | build (small) |
| Agent management | yes, no daemon | agent registry; tmux for typing into an agent | **off** | build |
| Messaging | separate tool | agent name only | **off** | Claude Code's own, or bridle's |
| Mail gateway | with bridle messaging | bridle daemon, AWS | **off** | bridle's, unchanged |
| Web UI: tasks, roadmap | needs daemon | daemon API | on when daemon runs | build (spec exists) |
| Web UI: agents | needs UI and management | registry, request files | **off** | build |
| Web UI: reading documents | needs daemon | flume root | later | build if wanted |
| Web UI: comments and review | - | - | not built | drop; it never worked right in bridle |
| Web UI: system status | bridle gateway | bridle | - | keep bridle's gateway beside flume's UI |

**How they plug together**

- The shared contract is small: files in the flume root, the agent name (`AGENT_NAME`), and the
  registry. No part reads another's internal state.
- A part is a command group, plus one config switch if it acts on its own (management). No plugin
  loader (P1).
- An outside tool plugs in through text: a `messaging` guide in the workspace says which command
  to use. In the sandbox it names Claude Code's messaging; on personal machines it can name
  `bridle send`. This is P3 working as it is.

**Reuse from bridle** means running bridle beside flume, not sharing code: bridle is Rust, which
[[docs/design/stack]] ruled out. Bridle's gateway reads bridle's tickets, so it cannot show
flume's tasks.

Messaging choices:

- Claude Code's own: no setup, one machine. The project brief says agent messaging works at work.
- Bridle's, with each flume agent as an external principal (token, `bridle agent wake`):
  cross-project, cross-machine and mail, but needs a bridle daemon per project. The help suggests
  only `human`, `external:advisor[/<name>]` and bridle's own agents can wait this way, so this
  needs a trial before it is relied on.
- A flume message part: not now (YAGNI). If built, it must keep messages as plain files (P6).

## 3. Optional agent management

**Switch:** `agents: managed` in the workspace's `.flume/config.yaml`, absent by default. Absent:
`flume agent` behaves exactly as today.

**Shape:** the `flume agent` process stays up as supervisor of its own `claude` child (today it
blocks until the child exits). Commands and the UI talk to it by writing request files under
`~/.flume/agents/`; it writes its state back there. This gives a machine-wide view with no new
service, and it only ever signals a child it started.

| Need | How |
|---|---|
| Start | the human runs `flume agent` in a pane, as now; `flume agent up` recreates tmux panes for the registry (after a reboot) |
| Stop | ask for a handover note, wait for the turn to end, end the child |
| Stop all / resume all | `flume agent stop --all` and `resume --all`. A stopped supervisor stays parked in its pane, so resume is a request file; no tokens while parked |
| Context tracking | read token counts from the session's transcript file; flume passes `--session-id` to know which |
| Handover at the limit | flume command output tells the agent; if it is idle, type the request into its pane. After the note, end the child and start fresh with the note as first prompt (i-7df3) |
| Idle shutdown | opt in per agent (`idle: 2h` on its entry): no human input and no message for that long, then the same clean stop |
| Handover note | `flume agent handover` writes it; the next launch consumes it (i-7693) |

**Check by spike before building** (none of this is verified):

- Does the transcript give a reliable context figure, and survive `/clear` and compaction? The
  format is Claude Code's own and may change.
- Is typing into a pane safe when the human is mid-line or a permission prompt is open? It must
  never answer a prompt.
- `claude --help` (2.1.332) lists background sessions (`--bg`, `claude agents`, `stop`,
  `respawn --all`). If those cover start, stop and resume, flume should wrap them instead of
  supervising, which would also drop the tmux need.
- A statusline command could report context instead of the transcript, but would replace the
  human's own statusline.

Without tmux, management still stops and resumes; only prompting an idle agent is lost (P4
fallback).

**UI, after the CLI:** an agents page listing the registry, with stop all and resume all, which
write the same request files. For Tailscale: today the daemon listens on 127.0.0.1 only, refuses
other Host names (r-ac1d, r-5e1b) and has no login. It needs an opt-in allowed host (with
`tailscale serve` in front) and a decision on who may press the buttons.

**Cheap waiting:** a parked supervisor costs nothing. Waking a parked agent when a message
arrives depends on the messaging part and is left out.

## 4. Principles and intent: what needs the human's word (P8)

No principle needs to change. P4 holds because management is off by default. P1 is the pressure:
management is the largest new part.

| Where | Change |
|---|---|
| [[docs/flume]], "Agents" bullet | add: optionally, flume also stops, resumes and hands over the agents it tracks |
| fl-acpm i-bf0d | "the human starts": may flume restart an agent on its own (handover, resume all)? May agents start agents? And flume would add `--session-id`, beyond "only identity and instructions" |
| fl-acpm i-ad05, i-8e1c | "tracks only" stays about whom it tracks; the record now also holds run state and context use |
| fl-acpm i-7693 | add automatic handover and idle shutdown as causes of a note |
| fl-acpm, new item | management is optional and off by default; idle shutdown is opt in per agent |
| fl-acpm i-b975 | unchanged: flume never starts the daemon |
| fl-srst | nothing; it is how intent is recorded |

[[docs/flume]]'s "single computer" line can stand: cross-machine messaging and mail stay in bridle,
and viewing the UI over Tailscale is the same person and the same checkout.

## 5. Build order and tickets to file

Titles and asks only; not filed. 1 to 3 are the dogfooding minimum.

1. **Handover notes**: record a note for an agent; its next launch with no prompt gets it, once.
2. **Flume's own workflow text**: write flume's workflow, roles (advisor, manager, worker) and
   guides (messaging, handover, landing) from the bridle rules it still needs.
3. **Move flume to its own tasks**: set up the flume root and a stable daemon install, move the
   open tickets keeping their IDs, retire `bridle ticket` for this repo.
4. **Spike: agent management on Claude Code**: answer the four checks in part 3 and choose
   supervisor or background sessions.
5. **Agent management switch, stop and resume**: the opt-in setting, stop and resume for one and
   for all, `agent up`.
6. **Context tracking and automatic handover**: show each agent's context use; hand over at a
   configurable limit.
7. **Idle shutdown**: opt in per agent, configurable time, clean stop with a note.
8. **Web UI: board, task and roadmap**: build the existing UI spec.
9. **Web UI: agents page**: list agents; stop all, resume all.
10. **UI over Tailscale**: opt-in allowed host and the access decision.

Later, only on a real need: priority or more task states, a landing gate, a usage guard, document
reading in the UI, a flume message part.

Run 1 to 3, work that way for a while, then start 4: the trial will show what is actually missed.

## Assumptions and tradeoffs

| Assumed | Instead of | Why; what would change it |
|---|---|---|
| Dogfooding means tickets and workflow, not replacing all of bridle | full parity first | the ask is the smallest set; if unattended workers are essential, 5 and 6 move before 3 |
| The human starts agents | a manager agent spawning workers | not in the ask's list; the human's word on i-bf0d |
| Supervise in `flume agent` | a daemon or new service | no daemon dependency, owns its child; background sessions may beat it |
| Run state and notes live in `~/.flume`, not git | files in the flume root | P6 covers tasks and history; change if notes should be history |
| Messaging stays outside flume | rebuild | YAGNI; change if the sandbox's messaging proves too weak |

**Limits of this research:** no bridle source or design docs were found in the workspace, so
statements about bridle rest on its CLI help and `bridle docs`. Nothing about Claude Code beyond
its `--help` was tried. No web research.
