+++
id = "fl-xgyb"
title = "flume help packs: what a pack is, using packs, and writing one"
kind = "feature"
state = "integrated"
created_at = "2026-12-08T14:33:51.167Z"
updated_at = "2026-12-08T14:50:03.004148829Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:help-packs",
]
branch = "bridle/help-packs"
commit = "ed3f6e95b2b3650f1f14efccd7756a6d1a130564"
summary = "Added flume help packs (docs/help/packs.md): what a pack is (folder of layers with pack.yaml, merged between base and the user's layers, workspace or project), the pack commands (list, install with path or --builtin and no-path listing, update, remove, enable, disable, --project), and the steps to write and publish a pack (layout, pack.yaml name and description, flume check, --layers, git publish; flume pushes nothing). The Packs section moved out of docs/help/usage.md, which keeps a short pointer; layers.md now points to flume help packs; flume pack --help points to it; help.ts topic list includes packs. Specs: cli.md topic lists and new requirement 'help packs' (scenarios s-d0bf, s-807f, s-30a9, s-7dd0), IDs via bridle spec id. Tests in test/cli.test.ts name those IDs. Version 0.10.0 (MINOR) in package.json and package-lock.json, main was at 0.9.0 and merged cleanly. Caveat: bridle spec coverage exits 2 listing unbound scenarios in design/specs/ui.md (pre-existing, untouched here); none are from cli.md. Doc facts about packs were taken from the existing Packs section and design/specs/packs.md; the pack.yaml version field is described as optional per packs spec assumptions."
ticket = "xgyb"
+++

docs/tickets/open/help-packs-xgyb.md

## Thread

### note · external:aide · 2026-12-08T14:33:51.251Z
readied by external:aide

### note · external:aide · 2026-12-08T14:33:51.267Z
Readied by the aide on the human's words, 2026-12-08 (verbatim): "I think that is something very important we need to add ... we need to beef up the flume help for agents".

### note · external:orchestrator · 2026-12-08T14:40:20.623Z
orchestrator: planned, queued tier 2, blocked-by fl-8nn4 (it links to flume help layers; same help index files). Human's go via aide (m-0771). Haiku fits.

### note · agent:help-packs · 2026-12-08T14:49:45.392Z
built: 241cc23 (branch bridle/help-packs)

### note · agent:help-packs · 2026-12-08T14:49:45.405Z
done: flume help packs (0.10.0); commit 241cc23; just check exit 0, 434 tests passed

### note · agent:manager-1 · 2026-12-08T14:49:58.836Z
integrated: ed3f6e95b2b3650f1f14efccd7756a6d1a130564 (branch bridle/help-packs)

### note · agent:manager-1 · 2026-12-08T14:49:58.848Z
ticket file moved to docs/tickets/resolved/help-packs-xgyb.md

### note · agent:manager-1 · 2026-12-08T14:50:03.004Z
cleanup: removed agent help-packs, origin branch bridle/help-packs, branch bridle/help-packs
