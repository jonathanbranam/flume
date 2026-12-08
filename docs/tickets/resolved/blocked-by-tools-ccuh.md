---
id: fl-ccuh
title: "blocked-by: list what a task blocks, warn on close, say it is not enforced"
kind: feature
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-a8cq]
resolved: 2026-12-08T18:48:27Z
---

## The ask

blocked-by is a real field but hard to use: nothing lists what a task blocks without --json | jq, closing a blocker leaves its dependents' blocked_by stale with no warning, and nothing says flume doesn't enforce it. Agents wrote dependencies as prose instead. Make the field the obvious tool.

## Design

- `task list --blocked-by <id>`: open tasks that list `<id>` in blocked_by (like `--parent`);
  combines with the other filters; `--json` too.
- `task close <id>`: when open tasks list it in blocked_by, print on stderr "N open tasks list
  <id> as blocked-by: <ids>". `--unblock` removes `<id>` from their blocked_by in the same step.
- `task list` and `task show` mark a blocked_by entry whose task is resolved (e.g.
  `blocked-by: rjb3 (resolved)`), so a stale block is visible.
- Help: `task update --help` and `flume help usage`'s relations section say blocked-by and related
  are plain records: flume does not stop anyone claiming a blocked task, and does not clear
  blocked-by when the blocker resolves (unless `close --unblock`). Enforcing it is a workflow's
  choice (P3), not this ticket.
- `task new --blocked-by` and `--related` already exist (the report thought not); their body-link
  failure is fl-a8cq. The help shows them in an example.
- Spec scenarios and tests for each. MINOR bump.

## Discussion (for reference, not authoritative)

Mailed by the human, 2026-12-08 (via email, subject "Another issue about task fields specifically
blocked-by"), found in 0.12.0. Full report kept at
`.bridle/inbox/mail/g1jcn3sv62mhueckknir1jgncm21lgvovk49l901/` in the workspace. Excerpts: "Several
tasks in `fraud-raft-pilot-docs` were filed with `(blocked-by)` written inline in the body text
... When rjb3 was later resolved, the five dependent tasks still read as blocked to the agent
assigned them, and there was no `flume` command to answer 'what does rjb3 block'". Asks: `task
list --blocked-by <id>`; "`task close <id>` should surface downstream blocks ... offer a flag (e.g.
`--unblock`)"; "Document that `blocked-by` is unenforced"; and `task new --blocked-by` (exists).
"None of these are about making `blocked-by` an enforced gate."
