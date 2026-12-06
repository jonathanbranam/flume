+++
id = "fl-z6bp"
title = "Packs: install, update and remove commands (git, local folder, built-in)"
kind = "feature"
state = "built"
created_at = "2026-12-06T18:10:03.050Z"
updated_at = "2026-12-06T18:25:24.687612141Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:pack-install",
]
branch = "bridle/pack-install"
commit = "03c9fc5"
summary = "Added flume pack install/update/remove (src/cli/pack-install.ts, wired in src/cli/pack.ts). Sources: git URL or bare repo (cloned with shell git, --ref branch or tag, full commit recorded) or local folder (copied, absolute path recorded). No path lists packs at any depth, not inside a pack. Confirm/--force per the design; no TTY and no --force refuses with exit 1; other-source name and unlisted folder refused. Built-in packs: packs/ at the checkout root (empty README for now; fl-srjf adds the first). Spec extended in design/specs/packs.md (11 scenarios), tests in test/pack-install.test.ts, usage.md updated, version 0.2.0. Caveat: FLUME_BUILTIN_PACKS env var is an undocumented test seam."
ticket = "z6bp"
+++

docs/tickets/open/pack-install-update-z6bp.md

## Thread

### note · external:orchestrator · 2026-12-06T18:10:12.488Z
readied by external:orchestrator

### note · agent:pack-install · 2026-12-06T18:25:22.673Z
built: 03c9fc5 (branch bridle/pack-install)

### note · agent:pack-install · 2026-12-06T18:25:22.686Z
done: pack install/update/remove, spec, tests, usage.md, version 0.2.0; 03c9fc5; just check exit 0, 366 tests passed

### note · agent:pack-install · 2026-12-06T18:25:24.687Z
Assumptions: no TTY on stdin and confirmation needed without --force: refuse, exit 1, say use --force. A bare git repo on disk is a git source; any other local folder is copied as is (absolute path recorded, no ref/commit). Built-in packs live in packs/ at the checkout root (FLUME_BUILTIN_PACKS env overrides it, test seam only). Reinstalling identical content commits nothing.
