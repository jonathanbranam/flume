# Intent: CLI

## i-fe74 CLI output is for a human; --json is for machines

A command's default output is meant to be read: a list has a header row naming its columns and aligned columns, so a person or an agent can read it without knowing the command. Scripts and agents that filter use `--json` (with `jq`); `--no-header` gives bare rows for quick counting and cutting.

Why: the human reads flume's output, and agents read it as text too; an agent could not tell what bare columns meant. Parsing belongs to JSON (P5, self-describing).

## i-c3a7 Flume knows the project you are in

**Flume knows the project you are in.** Run inside a project's folder, every command works on
that project: its overlays, guides, templates and tasks. `--project` names another project from
anywhere in the workspace, and `--all-projects` shows every project where that makes sense.

Why: the human and agents work inside a project's folder, and other projects' text is noise
there; one rule for every command means nothing has to be remembered per command.

## i-733d Few top-level commands

Flume keeps its top-level commands few. A new command goes under the existing command it relates to; a new top-level command is added only when it fits under none.

Why: a long list of commands is hard to take in, for the human and for agents (P1); a command grouped with what it relates to is found where you would look for it.
