---
id: fl-a7xr
title: "Help: tasks and workspace topics, usage and --help additions, short and for reference"
kind: docs
created: 2026-12-09
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-fm4p, fl-27br]
resolved: 2026-12-09T12:32:51Z
---

## The ask

Build the help additions proposed on the help-audit ticket (fl-fm4p): new `flume help tasks` and
`flume help workspace` topics, additions to `flume help usage` and to some commands' `--help`, and
the fixes for stale lines. Keep each topic short. Treat the help as reference that an agent looks
up, not text every agent reads. Wherever the docs show how to launch agents, recommend launching
them from the workspace folder.

## Design

The four items, the gaps and the stale lines are the advisor's proposal on fl-fm4p's thread
(`bridle ticket show fl-fm4p`), with these limits:

### Help is reference, kept short

- Write the help for an agent that looks something up while orienting or digging into how flume
  works. Prime, usage and other topics must not tell agents to read every topic. They point to the
  topic that holds the answer.
- Keep each topic short enough to read in one go. Long output gets cut, and agents stop reading.
  When a topic grows, split it into a new topic instead of making it longer.
- Assumption (assume-and-record): no topic is over about 150 lines or 8 KB. `usage` is 183 lines
  (10.4 KB) today and `layers` is 220 lines, so `usage` must shrink. Move "A task's life" to
  `help tasks` and leave a pointer behind. Put the daemon, roles and agents material in `tasks`,
  `workspace` or a new topic if `usage` would grow past the limit. `layers` is not in this ticket's
  scope beyond not growing it. Change the limit if the human gives another one.
- `flume help` (the topic list) gives each topic a one-line summary, as it does today, so an agent
  can pick the right topic without reading the rest.

### Launch from the workspace folder: recommended, not required

- Everywhere the docs show or discuss launching an agent (`help setup`, `help usage`, the new
  `help workspace`, `flume agent --help`, README and docs/), first say that agents are expected to
  be launched from the workspace folder.
- Present it as the best practice, not a requirement: launched there, Claude can see the whole
  workspace. Where you launch is up to the user.

### One running example, with real names

Every example in the help, README and docs/ uses the same made-up todo app, laid out the way
flume recommends. Don't use "my-project", "my-workspace", "tasks", foo or bar:

```
todo-work/          the workspace folder (not a git repo; launch agents here)
  todo-flume/       the tasks repo
  todo-api/         a project repo
  todo-client/      a project repo
```

- A one-repo example uses `todo-api` on its own, with its tasks under `flume/` in that repo.
- These are example names, not rules. The docs don't tell users what to name their folders, but
  each example shows the recommended layout.
- Specs and tests keep their own values. This covers what people and agents read.

### Not in this ticket

- `flume help <topic> --outline` and `flume help grep` (see the Discussion). The human said to
  think about them, not build them.
- Which name the intent uses for the repository and which for the folder inside it is still open
  with the human. The help follows the code: the "flume root" is the folder inside the repository,
  and the repository is the "tasks repo". This ticket does not edit `docs/intent/workspaces.md`
  (P8).
- One ticket, not split (assume-and-record: the human approved the work without choosing; split it
  if the worker or manager finds it too big).

## Discussion (for reference, not authoritative)

The human, 2026-12-09 (to the advisor, verbatim): "Okay, the docs are probably fine, but I do want
to check. We don't want the help for an individual item to get too long because the agents will
stop reading them. We also shouldn't assume an agent will read all of that.

I think, yes, adding more usage and help docs is very useful, but we need to treat it as reference,
not something we assume every agent will read, because it's way too much to read. Agents will only
end up reading that when they're orienting to Flume or trying to understand how it works in more
detail. Also, if a single help is too long, it'll get cut.

I approve work on DAG. I approve that work with those caveats."

(advisor: "DAG" is read as dictation for "that", the help-audit proposal.)

On outline and grep (not to build): "Something else to consider is: should we add, I'm thinking, a
`--outline` parameter to the CLI for a help topic that would list the headers in the document and
let an agent see more about what's in it without reading the whole document? Either that, or we
have an earlier idea on Flume grab, but maybe Flume help grep would be useful here too. Don't
necessarily build that. Don't go building that, but just think about it. Think about those
suggestions." ("Flume grab" = the `flume grep` idea on the context-repos ticket, fl-27br.)

On launching (question 4): "Yeah, I'm fine with 4. I do think that it's totally up to the
individual user, but the recommendation should be to launch from the workspace. We should have that
anytime we show somebody launching it or there's a discussion about how to launch these. We should
indicate, first and foremost, that we expect them to be launched from the workspace folder. We
shouldn't say this is required, but this is a best practice so that, if you want Claude to be able
to see the entire workspace"

On example names, the human, 2026-12-09 (to the advisor, verbatim): "We don't need to tell the
users what to name their folder, but if we're building an example or showing example code, I think
any examples should follow our design, our recommended names. I think we should use a real project
name. I don't know, Fubar is a bit overused. Let's just come up with a name. I'm trying to think of
a good name, but a real name, not the vague names "workspace" and "project" or something. Maybe
"to do" right, so they'd have "to do-work" and then "to do-Flume", and then we'd have "front
end" and "back end" as folders, or "to do server", "to do client", something. I don't know.
Of course, a lot of people would for "to do API" and then "to do client", maybe. That'll just
give people a sense of what we're talking about." (advisor: read as todo-work, todo-flume, todo-api,
todo-client; now in Design.)

The human tabled the outline and help grep ideas, 2026-12-09: "Let's table the idea for the outline
or the grep for now."
