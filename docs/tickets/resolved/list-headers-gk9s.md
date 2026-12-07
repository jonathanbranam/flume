---
id: fl-gk9s
title: List commands print a header row and aligned columns; --no-header; CLI intent and provenance
kind: feature
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-zc33, fl-cpcu]
resolved: 2026-12-07T23:03:06Z
---

## The ask

Every flume command that prints a list prints a header row and aligned columns by default, like `docker ps`, with `--no-header` to drop the header; `--json` stays the way to parse. Today lists are bare tab-separated rows, and an agent said "I don't know what these columns are". Record the decision in a new CLI intent with its provenance, and in the rule cli-json-output.

## Design

### Lists

- Every command that prints a list of records (at least `task list`, `agent list`, `project
  list`, `pack list`, `pack install <source>` with no path, `guide` with no name, `workflow
  install --list`, `roadmap show` if tabular; the worker lists them all from the CLI) prints:
  - a header row naming each column in capitals (e.g. `ID  KIND  PROJECT  STATE  ASSIGNEE
    TITLE`);
  - the rows with columns aligned by spaces, the last column (usually the title) unpadded.
- `--no-header` prints the rows alone, still aligned.
- `--json` is unchanged: one JSON document, no header.
- An empty list prints the header alone (exit 0); with `--no-header`, nothing.
- Specs and tests updated for every list command; this replaces "tab separated" in the specs
  (e.g. r-1a8b) and help text. Before 1.0 this is an incompatible change: MINOR bump.

### Rule and conventions

Add to `.bridle/rules/cli-json-output.md` and the CLI output section of `docs/conventions.md`:
"A list prints a header row and aligned columns by default; `--no-header` drops the header.
Parse `--json`, not the text." Add the human's words below to the rule's Why.

### Intent: docs/intent/cli.md (new) and docs/provenance/cli.md (new)

Same format as docs/intent/workspaces.md. Text of the first item, confirmed by the human 2026-12-07 ("Thank you. Yes, I approve that."; P8):

> **CLI output is for a human; --json is for machines.** A command's default output is meant to be
> read: a list has a header row naming its columns and aligned columns, so a person or an agent
> can read it without knowing the command. Scripts and agents that filter use `--json` (with
> `jq`); `--no-header` gives bare rows for quick counting and cutting.
>
> Why: the human reads flume's output, and agents read it as text too; an agent could not tell
> what bare columns meant. Parsing belongs to JSON (P5, self-describing).

Provenance for that item: the human's words below, verbatim, with the agent's words as relayed by
the human, and the human's 2026-11-17 words that started rule cli-json-output (in the rule's Why).
The worker writes only this item; more CLI intent waits for the human.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim): "i'm still not sure on the \"no header row\" really. I feel like JSON is for the agent/computer and the list is for a human... IDK. I think of `docker ps` or just `ps` or `docker images` and they all have header rows. Sure, those are annoying to parse and filter sometimes, so having a --no-header option is great, but... IDK. also one of my agents said \"I don't know what these columns are\" from the output of the commands."

The aide agreed and proposed a header row and aligned columns by default, `--no-header`, and
`--json` for parsing, for every list command, written into the rule cli-json-output, as a
separate ticket from fl-zc33; it asked: every list command and the rule, or only task list?

The human, 2026-12-07 (verbatim): "yes, and please make sure the intent is updated and we record
my words and the agents as provenance for this decision"

The agent's words reached the aide only through the human's message above; no agent session or
ticket is known for them.

The human, 2026-12-07 (verbatim), on the draft intent item shown to them: "Thank you. Yes, I approve that."
