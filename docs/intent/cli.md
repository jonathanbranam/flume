# Intent: CLI

## i-fe74 CLI output is for a human; --json is for machines

A command's default output is meant to be read: a list has a header row naming its columns and aligned columns, so a person or an agent can read it without knowing the command. Scripts and agents that filter use `--json` (with `jq`); `--no-header` gives bare rows for quick counting and cutting.

Why: the human reads flume's output, and agents read it as text too; an agent could not tell what bare columns meant. Parsing belongs to JSON (P5, self-describing).
