---
id: fl-dbja
title: "flume agent stage: a coordinator pre-registers a new agent's project and first prompt"
kind: feature
created: 2026-12-09
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-6wzr]
related: []
resolved: 2026-12-09T21:01:10Z
---

## The ask

Let a coordinator stage a new agent before its first launch (its project and a first prompt), so the human's launch command is just `flume agent --name <name>`. Today an entry exists only after a real launch, and the human must paste `--project` and a multi-paragraph prompt by hand for every worker. From the human's mailed report (found in 0.18.0).

## Design

- `flume agent stage --name <name> [--project <p>] [--role <r>] (--file <path>|-  | "<prompt>")`: creates the agent's entry (as a launch would, with its project and role) without starting Claude, and stores the text as its **staged prompt**, kept apart from handover notes.
  - Run again: overwrites the staged prompt (and project/role if given). `--clear` removes the staged prompt.
  - Staging an agent that is live is refused.
- `flume agent --name <name>` with no prompt argument uses the staged prompt (before the handover note and the default prompt) and the staged project, then clears the staged prompt: used exactly once. A prompt given on the command line wins and leaves the staged one in place.
- `flume agent show` / `--json` say whether a staged prompt is waiting (and show it).
- Goes through the daemon where the agent registry is written, so a sandboxed coordinator can stage (P4; see the liveness ticket).
- `--help`, `flume help` agent text, spec scenarios and tests. Version: MINOR.

## Discussion (for reference, not authoritative)

The human's mail, 2026-12-09 12:56 PM ET, attachment `flume-stage-agent-prompt.md` (kept at `/home/jbranam/work/flume-work/.bridle/inbox/mail/srdgopaa17ph1s3hsr7du0tdrcta8s280qr286g1/flume-stage-agent-prompt.md`). Excerpts, verbatim:

"A coordinator should be able to stage everything a new agent needs *before* it exists, so the human's part shrinks to: `flume agent --name todo-api-worker` with no `--project` and no prompt -- both already pinned by the coordinator."

"lets the coordinator overwrite or clear that staged prompt before the human launches [...] is consumed exactly once"

"A coordinator pre-assigning a worker's first task is a different relationship (assigner -> assignee, not past-self -> future-self) and arguably deserves its own name (\"staged prompt\" or \"assignment\"), even if it reuses the same storage idea."

"We'd be happy with either a new `flume agent stage` subcommand as above, or an explicit statement that writing a handover note for a not-yet-existing agent is supported [...] The important part is: the coordinator should be able to fully prepare a worker's launch, and the human's command should be allowed to shrink to just the name."
