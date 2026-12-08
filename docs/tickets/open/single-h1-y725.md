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
---

## The ask

Markdown files flume writes don't follow standard Markdown: a new task's body.md starts with '## The ask', and comments.md starts with '###' entries, so neither has an H1. Every Markdown file flume creates should have exactly one H1, at the top (after any front matter), and flume check should report task files that don't.
