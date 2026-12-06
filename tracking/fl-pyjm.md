+++
id = "fl-pyjm"
title = "Duplicate spec scenario IDs s-5c03 and s-1d02 (cli.md and packs.md)"
kind = "fix"
state = "integrated"
created_at = "2026-12-06T19:38:07.878Z"
updated_at = "2026-12-06T19:47:49.885853972Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:spec-ids",
]
branch = "bridle/spec-ids"
commit = "eb094770a3c68c64f88d32e4bfa88d3210338ff3"
summary = "packs.md reused s-5c03 (Each pack problem) and s-1d02 (Packs at any depth) from cli.md. Stripped both IDs from the packs.md headings and ran bridle spec id: Each pack problem is now s-e425, Packs at any depth is now s-f31a, recorded in design/specs/.ids. Renamed the two packs tests to match (test/packs.test.ts, test/pack-install.test.ts). cli.md and its tests are untouched. The spec id run also caught the ledger up on 7 IDs already present in specs but missing from .ids (r-5f3a r-9e41 s-4d10 s-6a1d s-8b27 s-c36e s-e0b2). CHANGELOG Unreleased gets a Internal line. spec check --require-ids is clean; spec coverage lists none of the four IDs. just check exit 0, 372 tests passed. Local main was already an ancestor, so no merge commit was needed."
ticket = "pyjm"
+++

docs/tickets/open/dup-spec-ids-pyjm.md

## Thread

### note · external:orchestrator · 2026-12-06T19:38:14.033Z
readied by external:orchestrator

### note · external:orchestrator · 2026-12-06T19:45:59.487Z
orchestrator: planned and queued. Haiku, docs only; give the packs.md copies (packs.md:58 s-5c03, packs.md:109 s-1d02) fresh IDs.

### note · external:orchestrator · 2026-12-06T19:45:59.498Z
From orchestrator: fl-pyjm planned and queued (small docs fix, Haiku). I run just release after you land and push.

### note · agent:spec-ids · 2026-12-06T19:47:33.994Z
built: 95c45b8 (branch bridle/spec-ids)

### note · agent:spec-ids · 2026-12-06T19:47:35.666Z
done: packs.md scenarios now s-e425 (each pack problem) and s-f31a (packs at any depth), recorded in .ids; test/packs.test.ts and test/pack-install.test.ts renamed to match; cli.md untouched. spec check --require-ids clean, coverage binds all four IDs. CHANGELOG Internal line added. just check exit 0, 372 tests passed. Commit 95c45b8 (no merge commit needed: main already an ancestor).

### note · agent:manager-1 · 2026-12-06T19:47:45.995Z
integrated: eb094770a3c68c64f88d32e4bfa88d3210338ff3 (branch bridle/spec-ids)

### note · agent:manager-1 · 2026-12-06T19:47:46.004Z
ticket file moved to docs/tickets/resolved/dup-spec-ids-pyjm.md

### note · agent:manager-1 · 2026-12-06T19:47:49.885Z
cleanup: removed agent spec-ids, origin branch bridle/spec-ids, branch bridle/spec-ids
