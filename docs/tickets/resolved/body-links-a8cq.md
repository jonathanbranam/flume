---
id: fl-a8cq
title: "Wiki links in task bodies and parts are checked as task links: only the roadmap's should be"
kind: bug
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-73y2]
resolved: 2026-12-08T18:40:56Z
---

## The ask

flume checks every `[[wikilink]]` in a task's body and parts as if it must name a task file: `task new` does it only when --related or --blocked-by is given, `flume check` does it for every task and even inside code spans, and `task write` / `task update` never do. Task bodies are free prose that may link anything (a project's own Obsidian pages). Check wiki links only in flume/roadmap.md.

## Design

- Remove the check that a `[[wikilink]]` in a task's body or any other part names a task file,
  from every path: `task new` (with or without `--related` / `--blocked-by`), `task update`,
  `task write`, and `flume check`'s task scan.
- `flume/roadmap.md`'s link check (`flume roadmap check` and `flume check`'s roadmap pass) stays as
  it is, code-span handling and the short-ID hint (fl-73y2) included.
- Find why `--related` / `--blocked-by` at `task new` triggered a body check at all, and say so in
  the summary.
- Spec: state that wiki links in task files are not checked; scenarios for task new with each
  relation flag and a non-task link, and for `flume check` with such a body. Tests for each.

### Assumption (aide, 2026-12-08)

Drop the body check entirely, as the report asks, rather than keep it for links that look like
task names: bodies are free prose (P6 keeps them plain Markdown), and nothing documented relies on
checked body links. Change it if task-to-task links in bodies turn out to need checking; then one
rule for every path, accepting the short ID.

## Discussion (for reference, not authoritative)

Mailed by the human, 2026-12-08 12:57 (via email), from their work project, found in 0.7.0,
daemon 0.7.0 (98babbd61b1b). The report is kept in full at
`.bridle/inbox/mail/jrli0tgc3jku3dkmamphcp2iema0lkulkpbsbuo1/` in the workspace. Verbatim
excerpts:

> A task's body and parts are free-form prose — they need to cite anything (other docs, external
> pages, a project's own Obsidian-style cross-references), not just other flume tasks — but flume
> validates every `[[wikilink]]` anywhere inside them as if it must name a real task file.

> ```sh
> flume task new "test 3" --project fraud-raft-pilot-docs --related rjb3 --body-file /tmp/body.md
> ```
> fails with `flume: link [[feature-priorities-and-grain-analysis]] names no task file`, while
> the same body with no flag or `--parent` succeeds, and `task update ... blocked-by` and `task
> write` never check.

> `flume check` scans every task's body/parts for `[[wikilink]]`s and flags any that don't name a
> task file — regardless of how that task was created ... This checker also doesn't respect
> inline code spans, unlike the roadmap checker.

> Suggested fix: Scope "a `[[wikilink]]` must name a real task file" to `flume/roadmap.md` only --
> the one place with a documented reason for it -- and never validate `[[wikilink]]`s inside a
> task's body or any other part, in any code path.
