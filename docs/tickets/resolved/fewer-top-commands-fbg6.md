---
id: fl-fbg6
title: "Fewer top-level commands: help changelog, serve stop, help bug, prime --layers"
kind: feature
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-07T03:39:59Z
---

## The ask

Add the changelog as a help topic and trim the top-level commands, which the human finds too many: `flume stop` becomes `flume serve stop`, `flume bug` becomes `flume help bug`, `flume preview` becomes `flume prime --layers`. The old names are removed outright, with no aliases.

## Design

Before 1.0, removing commands is an incompatible change, so this bumps MINOR (0.5.0). The old names
are removed outright: no aliases, no hidden commands, no "moved to" messages. Specs, tests, help
text, docs and guides that name the old commands are updated with them (rule
specs-for-every-surface).

### `flume help changelog`

- A help topic that prints flume's `CHANGELOG.md` from flume's own install (found the way
  `docs/help/` is, relative to the code), as written.
- Listed in `flume help` with the other topics. No `--since`, no `--json`: agents search the text
  for a ticket ID or version.
- The file stays at the repo root; it is not copied into `docs/help/`.

### `flume serve stop`

- Asks the daemon to exit, exactly as `flume stop` does today (same output, same exit codes).
- `flume serve` with no subcommand still runs the daemon in the foreground, with its options.
- `flume stop` is removed.

### `flume help bug`

- Prints the bug-report template, exactly as `flume bug` does today (including the `daemon:` line
  when a daemon answers).
- Listed in `flume help` with the topics. `flume bug` is removed.

### `flume preview` is removed; its documents go to the commands that print them

| Today | After |
| --- | --- |
| `flume preview workflow`, `project`, `role <r>` | `flume prime --layers` (with prime's `--name`, `--project`, `--role`) |
| `flume preview first-prompt` | `flume prime --first-prompt [--layers]` |
| `flume preview guide <g>` | `flume guide <g> --layers` |
| `flume preview template <part>` | `flume task template <part> --layers` |

- `--layers` marks the files each section came from, as preview's `--layers` does today
  (`<!-- from: ... -->` before each heading).
- `--json` keeps preview's JSON (the merged document, each section with its sources) on each of
  these when given with `--layers`.
- Broken layers exit 1 with the layer errors on stderr, as preview does today.

### Assumptions (aide, 2026-12-07)

- The first prompt goes under `prime` as `--first-prompt` because prime is the command about what
  an agent is sent. Alternative: `flume agent first-prompt`. Change it if the human prefers.
- `prime --layers` marks prime's whole text rather than taking a document name, so workflow,
  project and role are not separate targets any more. Alternative: `flume prime --layers <doc>`.
  Chosen because it is simpler and shows what an agent actually gets.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 ~9:35 PM ET (to the aide, verbatim): "do you think we should have a
changelog command that returns the changelog for users? It's a nice-to-have feature." Then: "could
it be a subcommand under help? i'm not sure, but i don't like a huge amount of top-level commands;
i think we have a lot already; i'm not sure; one I see is "stop" seems like that should be 'flume
serve stop' or 'flume serve --stop'. thoughts?"

The aide proposed `flume help changelog`, `flume serve stop`, `flume help bug` and moving preview
under prime, leaving `status` and `statusline` at the top (agents run status constantly; Claude
Code's settings call statusline by name).

The human, 2026-12-06 ~9:45 PM ET (verbatim): "I like all of those suggestions. Yes. those three
and the preview rename; don't keep the old ones at all; flume is still early-release; the only
consumer is myself and I am not using it yet outside of the trial project."

Writing the design, the aide found that preview prints six separate documents (workflow, project,
first prompt, role, guide, template), not just prime's text. So "preview becomes prime --layers"
became the table above: each document moves to the command that already prints it.

npm packaging: `package.json` has no `files` list or `.npmignore`, so a publish would include
`CHANGELOG.md`; it is also `"private": true` today. If a `files` list is added later, it must name
`CHANGELOG.md` with `base/`, `workflows/`, `packs/` and `docs/help/`.
