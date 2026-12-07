---
id: fl-73y2
title: Roadmap links need the task's full file name, and nothing says so
kind: bug
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-s52x]
resolved: 2026-12-07T20:04:12Z
---

## The ask

`flume roadmap check` refuses `[[g8fq|text]]` with "names no task file": a roadmap link must be the task's file name (`[[<slug>-g8fq]]`), while every other command takes the short ID, and `flume help usage` calls it `[[task-id|text]]`. A script writing a roadmap from `flume task new`'s output has no way to know or to get the name. Make the error say what to write, the help say it plainly, and give scripts the name.

## Design

- **The link form stays the file name** (`[[slug-id]]` or `[[slug-id|label]]`), as the roadmap spec
  says: Obsidian and GitHub resolve a wiki link by file name, so `[[g8fq]]` would be a dead link
  there (P6, plain files are the record).
- **A helpful error**: when a link names no task file but its text is a task's short ID (or ends
  with one), `roadmap check` (and `check`) says so and prints the link to write, e.g.
  `flume/roadmap.md: line 3: link [[g8fq]] names no task file; write [[runner-submit-...-g8fq]]
  (the task's file name), keeping the label`.
- **Help**: `flume help usage` says the roadmap link is the task's file name, not its short ID,
  with an example and how to get it.
- **Scripts get the name**: `flume task new --json` prints `{id, name, path}` (`name` is the file
  name a wiki link uses), per rule cli-json-output; the default output stays the ID alone.
- Spec scenarios for the error and for `task new --json`; tests for both.

### Assumption (aide, 2026-12-07)

Not taken: accepting short IDs in roadmap links (the report's option a). It is more forgiving,
but the link then works only in flume, not in Obsidian or on GitHub. Change it if the human
prefers forgiving links.

## Discussion (for reference, not authoritative)

Mailed by the human, 2026-12-07 (via email, subject "bug report on wikilinks in roadmap
attached"), from their RAFT project, found in 0.5.2, daemon 0.5.5 (7e93250bc90f). Verbatim
excerpts:

> ```sh
> # task g8fq exists (flume task show g8fq works fine)
> printf '# Roadmap\n\n- [[g8fq|test]]\n' > flume/roadmap.md
> flume roadmap check
> ```
> Actual: `flume/roadmap.md: line 3: link [[g8fq]] names no task file`
>
> A roadmap wikilink has to name the task's actual folder slug instead — e.g.
> `[[runner-submit-refuses-a-real-submit-when-run-affec-g8fq|test]]` (from `flume task show g8fq
> --json`'s `path` field, last segment). ... nothing in `flume help usage` or `flume help bug`'s
> own template distinguishes "task ID" (the short form, used by every `flume task ...`
> subcommand) from "task folder slug" (the long form, apparently required here).
>
> This cost real time in a migration script: a generated roadmap using the short IDs from `flume
> task new`'s own output silently failed `flume roadmap check` with no indication of what format
> was actually expected.
>
> Suggested fix: Either: (a) have `flume roadmap check`/`show` resolve a short task ID too ..., or
> (b) if the long folder-slug form is intentional (e.g. so the roadmap reads nicely without
> needing `flume` to resolve it), document that explicitly in `flume help usage`'s roadmap section
> and in `flume task new`'s own output -- e.g. print both the short ID and the full slug when a
> task is created.
