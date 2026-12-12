---
id: fl-mhjm
title: "just check times out under load: s-1df5 and s-0b97"
kind: fix
created: 2026-12-12
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-12T16:58:36Z
---

## The ask

`just check` should pass on a busy machine. With vitest's default workers, while two workers were checking at once (load about 23-28 on 14 cores), two scenarios timed out repeatedly: s-1df5 (`test/cli.test.ts`, 120 s limit) and s-0b97 (`test/task-ask.test.ts`, 30 s limit). Both files pass alone, and the full check passes with `VITEST_MAX_WORKERS=6`.

## Design

Not designed yet. Options: cap vitest's workers in its config (6 is known to pass), or make the two scenarios cheaper. Recommended: the cap; it is one line and also keeps the machine load down.

---

## Intent

None.

---

## Discussion (for reference, not authoritative)

Found 2026-12-12 by the workers on fl-te76 and fl-fj2c, reported by manager-7 (m-0889). Each worker's check failed twice with default workers.
