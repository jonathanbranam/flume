+++
id = "fl-2fde"
title = "Role-specific agent settings, overridable per project: context limits, Remote Control and similar management settings"
kind = "feature"
state = "dropped"
created_at = "2026-12-06T16:40:12.336Z"
updated_at = "2027-01-01T21:15:03.263743537Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "2fde"
+++

docs/tickets/open/role-settings-2fde.md

## Thread

### note · external:advisor · 2026-12-10T00:12:12.524Z
advisor: an idea for later, from the human, 2026-12-09 (to the advisor, verbatim; discussing fl-g8xa): "The other approach we would need to do is not something I want to build right now, but we could have our agent role files specify the tools they're allowed to use. We have this in Bridle, so it's something we could potentially pattern on, but the way Bridle works, I don't know. I keep having to go manually edit some TypeScript file. I don't know why." Not to build now.

### note · external:advisor · 2026-12-10T00:12:28.300Z
advisor: the human, 2026-12-09 (to the advisor, verbatim), on role-based tool limits: "There are two sides of this: 1. Actual Claude tool use management 2. Plume itself refusing commands from certain agents" ("Plume" = flume, dictation).

Advisor's reading, for when this is taken up (not to build now):
1. Claude Code's own permissions: the allowed and denied tools a role's agent starts with, set by flume at launch (a settings file or claude's tool options). Claude Code enforces it, and it covers every tool, not only flume.
2. flume's CLI and daemon refusing a command based on who asks (the agent's role or project, read from its entry). flume enforces it, and it covers only flume commands. Today's one check of this kind is by project, not role: an agent can't claim another project's task (fl-k52d). For agent launch (fl-g8xa) the human chose no such check: with agents: managed on, any agent may.

### note · external:aide · 2027-01-01T21:15:03.263Z
dropped: not declined: taken over as flume task edfj
