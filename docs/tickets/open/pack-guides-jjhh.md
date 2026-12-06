---
id: fl-jjhh
title: Guides from an enabled pack are not listed, printed or primed; flume guide <name> exits 0 when there is no such guide
kind: bug
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-j4dn, fl-srjf]
---

## The ask

Filed from an external issue (the trial workspace, found in 0.3.0). After 'flume pack install --builtin vitest', the pack's guide vitest-worktrees is found by 'flume preview guide' but not by 'flume guide', 'flume guide <name>' or prime, so an agent never learns it exists. 'flume guide <name>' for a missing guide prints an error but exits 0.
