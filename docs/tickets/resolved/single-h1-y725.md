---
id: fl-y725
title: Every Markdown file flume writes starts with a single H1
kind: fix
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-c7qa]
resolved: 2026-12-08T15:16:54Z
---

## The ask

Markdown files flume writes don't follow standard Markdown: a new task's body.md starts with '## The ask', and comments.md starts with '###' entries, so neither has an H1. Every Markdown file flume creates should have exactly one H1, at the top (after any front matter), and flume check should report task files that don't.

## Design

- **body.md**: a new task's body starts with `# <title>`, a blank line, then the given text or
  `## The ask`. When the given text already starts with an H1, flume keeps it as written.
- **comments.md**: created with `# Comments` and a blank line before the first comment; each
  comment is a `## <time>, <author>` entry (was `###`, which would skip H2). flume reads both forms,
  so existing comments.md files still parse.
- **No skipped heading levels**: in every file flume writes, a heading is at most one level
  deeper than the one before it (H1, H2, H3; never H1 then H3).
- **Every other Markdown file flume creates** (parts from templates, handover notes, plan files,
  roadmap, files `flume init` or `workflow install` write, built-in packs): one H1 at the top.
  The templates already have one; the worker lists and fixes the rest.
- **Retitling** (`task update ... title`): when body.md's H1 is the old title, flume changes it to
  the new one; otherwise it leaves the body alone.
- **flume check** reports a task's body.md or comments.md with no H1, more than one, or a
  skipped heading level, as a problem (existing tasks: one line each; `flume check` stays the place to find them). No
  automatic rewrite of existing files.
- Spec (design/specs/task-files.md, r for body.md and comments.md) and tests. Before 1.0 a change
  to the file format: MINOR bump.

### Not in this ticket

Bridle's ticket files in this repo (`docs/tickets/`) start with `## The ask` too; that format
belongs to bridle (a request to bridle, if the human wants it).

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "another thing to fix: ticket markdown files (all
markdown files) should follow standard markdown rules; one of which is that a markdown file
should have a single H1 at the top"

The human, 2026-12-08 (verbatim): "the rule also is that headings should not be skipped, so H1 H2 H3 not H1 H3"
