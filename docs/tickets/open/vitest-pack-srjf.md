---
id: fl-srjf
title: "First guide pack: Vitest with Claude worktrees (exclude .claude/ from test discovery; Node 25+ localStorage fix)"
kind: feature
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-j4dn]
related: [fl-j4dn]
---

## The ask

A trial project asks flume to ship setup guides for common stacks as installable packs, starting with a Vitest pack. Its first guide is "Vitest with Claude worktrees". Agents' worktrees live under `.claude/worktrees/` inside the project, so Vitest on main also runs every worktree's copy of the tests, and React tests there fail with duplicate-React hook errors. The guide also covers Node 25+ hiding jsdom's `localStorage`. This ticket supplies the first pack's content; the pack mechanism itself is fl-j4dn (held). Filed from an external issue (the trial workspace).
