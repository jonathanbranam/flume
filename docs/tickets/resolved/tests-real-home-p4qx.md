---
id: fl-p4qx
title: Tests use the real home folder and change saved agents
kind: bug
created: 2026-12-31
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-7kng]
resolved: 2026-12-31T16:53:54Z
---

## The ask

Tests must not read or write the real home folder of whoever runs them.

Found while verifying fl-7kng: a full `npm run check` changed `last_seen` in the real `~/.flume/agents/scout.yaml`. The agent scout has no running session, so the run makes a dead agent look recently used, which can mislead `flume agent list` and `flume agent prune`. fl-7kng fixed this in test/task-cli.test.ts only.

Checked by running each test file that names scout with a HOME of its own holding a copy of that entry: test/daemon.test.ts, test/workflow.test.ts and test/task-folders.test.ts change it. The other files that name scout do not. Files that use other agent names were not checked. test/push.test.ts reads the real git config: two of its merge tests (s-5ea0, s-04e7) fail when HOME has no git identity.

## Design

- Set HOME once for the whole test run to a new temporary folder (a vitest setup or global setup file named in vitest.config.ts), with a git identity in it, and remove it afterwards. Every file then gets it without having to remember. Tests that set their own HOME keep it.
- Take out the separate HOME that fl-7kng gave test/task-cli.test.ts if it is no longer needed.
- Tests only: no change to src, no version bump, one changelog line under Internal.

---

## Intent

None. Tests only; nothing lasting is decided.

---

## Acceptance tests

- With a copy of an agent entry named scout in a HOME used to run the full test suite, no file under that HOME's .flume changes.
- The full suite passes, also when that HOME has no git config.
